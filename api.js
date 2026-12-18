import { supabase } from './config.js';

const { url, publishableKey } = supabase;
export const connected = Boolean(url && publishableKey);
const storageKey = 'volt-auth-' + url;
let session = readSession();
let refreshing;

function readSession() {
  if (!connected) return null;
  try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; }
}

function storeSession(data) {
  session = data?.access_token ? {
    access_token: data.access_token, refresh_token: data.refresh_token,
    expires_at: Number(data.expires_at) || Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
    user: data.user,
  } : null;
  try {
    if (session) localStorage.setItem(storageKey, JSON.stringify(session));
    else localStorage.removeItem(storageKey);
  } catch {}
}

async function request(path, { method = 'GET', body, token } = {}) {
  if (!connected) throw new Error('Сначала подключи проект Supabase.');
  let response;
  try {
    response = await fetch(url.replace(/\/$/, '') + path, {
      method,
      headers: {
        apikey: publishableKey,
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch { throw new Error('Не удалось связаться с магазином. Попробуй ещё раз.'); }
  const data = await response.text();
  const result = data ? JSON.parse(data) : null;
  if (!response.ok) {
    const code = result?.error_code || result?.code;
    const message = result?.message || result?.msg || result?.error_description;
    const error = new Error(
      code === 'invalid_credentials' || /invalid login credentials/i.test(message || '')
        ? 'Почта или пароль не подошли.'
        : response.status === 429 ? 'Слишком много попыток. Попробуй позже.'
          : message || 'Запрос не выполнен.',
    );
    error.status = response.status;
    throw error;
  }
  return result;
}

async function accessToken(required = false) {
  if (session && session.expires_at < Date.now() / 1000 + 60) {
    if (!refreshing) {
      const current = session;
      refreshing = request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: current.refresh_token },
      }).then(next => {
        if (session === current) storeSession(next);
      }).catch(error => {
        if (![400, 401, 403].includes(error.status)) throw error;
        if (session === current) storeSession(null);
      }).finally(() => { refreshing = null; });
    }
    await refreshing;
  }
  if (required && !session) throw new Error('Сессия истекла. Войди снова.');
  return session?.access_token;
}

export async function restoreUser() {
  await accessToken();
  return session?.user || null;
}

export async function authenticate(email, password, name) {
  let path = '/auth/v1/token?grant_type=password';
  const body = { email, password };
  if (name !== undefined) {
    const settings = await request('/auth/v1/settings');
    if (settings.disable_signup || settings.mailer_autoconfirm !== true) {
      throw new Error('Для регистрации без писем администратору нужно включить запись новых пользователей и отключить Confirm email в Supabase.');
    }
    path = '/auth/v1/signup';
    body.data = { display_name: name };
  }
  const data = await request(path, { method: 'POST', body });
  if (!data?.access_token || !data.user) throw new Error('Не удалось войти. Проверь настройки Supabase или попробуй снова.');
  storeSession(data);
  return data.user;
}

export async function signOut() {
  try {
    const token = await accessToken();
    if (token) await request('/auth/v1/logout?scope=local', { method: 'POST', token });
  } finally { storeSession(null); }
}

export async function rpc(name, body = {}) {
  return request('/rest/v1/rpc/' + name, { method: 'POST', body, token: await accessToken(true) });
}

export async function rows(table, params, required = false) {
  const token = await accessToken(required);
  return request('/rest/v1/' + table + '?' + new URLSearchParams(params), { token });
}

export async function saveProduct(product, editing) {
  const token = await accessToken(true);
  if (!editing) {
    return request('/rest/v1/volt_products', { method: 'POST', token, body: product });
  }
  const { id, ...body } = product;
  return request('/rest/v1/volt_products?' + new URLSearchParams({ id: 'eq.' + id }), { method: 'PATCH', token, body });
}