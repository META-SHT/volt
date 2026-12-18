import * as api from './api.js';
import { categories } from './catalog.js';

const labels = { pending: 'Новый', confirmed: 'Подтверждён', shipped: 'Отправлен', completed: 'Завершён', cancelled: 'Отменён' };
const transitions = { pending: ['confirmed', 'cancelled'], confirmed: ['shipped', 'cancelled'], shipped: ['completed'], completed: [], cancelled: [] };
const palette = ['frost', 'lavender', 'linen', 'rose'];
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
const authRoutes = ['#login', '#signup', '#account', '#admin'];

export function createAccount({ escape, money, icon, notice, onProductsChange }) {
  const panel = document.querySelector('[data-portal]');
  const store = document.querySelector('#main');
  const links = document.querySelector('[data-account-links]');
  let user;
  let admin = false;
  let initialized = false;
  let redirect = '';
  let afterLogin;
  let pageVersion = 0;
  let adminTab = 'products';
  let orderLimit = 25;
  const online = () => api.connected;
  const currentUser = () => user;
  const scope = () => location.hash;
  const heading = (title, extra = '') => '<div class="portal-heading"><h1>' + title + '</h1>' + extra + '</div>';

  function updateLinks() {
    links.innerHTML = (admin ? '<a href="#admin" class="account-link">Управление</a>' : '') +
      '<a href="' + (user ? '#account' : '#login') + '" class="account-link">' + icon('user', 19) + '<span>' +
      (user ? 'Аккаунт' : 'Войти') + '</span></a>';
  }

  async function loadRole() {
    admin = user ? Boolean(await api.rpc('volt_is_admin').catch(() => false)) : false;
    updateLinks();
  }

  async function init() {
    updateLinks();
    if (online()) {
      try { user = await api.restoreUser(); await loadRole(); }
      catch (error) { notice(error.message); }
    }
    initialized = true;
    window.addEventListener('hashchange', render);
    await render();
  }

  function go(hash) {
    if (scope() === hash) render();
    else location.hash = hash;
  }

  function loginFor(destination = '#account', callback) {
    redirect = destination;
    afterLogin = callback;
    go('#login');
  }

  function renderAuth(signup, version) {
    const title = signup ? 'Создать аккаунт' : 'Войти в аккаунт';
    panel.innerHTML = '<div class="portal-card auth-card">' + heading(title) +
      (signup ? '<p class="portal-copy">Почта будет логином. Подтверждение по письму не требуется.</p>' : '') +
      '<form class="portal-form">' +
      (signup ? '<label>Имя<input name="name" autocomplete="nickname" minlength="2" maxlength="60" required></label>' : '') +
      '<label>Электронная почта<input type="email" name="email" autocomplete="email" required></label>' +
      '<label>Пароль<input type="password" name="password" autocomplete="' + (signup ? 'new-password" minlength="6' : 'current-password') +
      '" required></label><p class="form-error" role="status" hidden></p><button class="button primary" type="submit">' +
      (signup ? 'Зарегистрироваться' : 'Войти') + '</button></form><p class="auth-switch">' +
      (signup ? '<a href="#login">Уже есть аккаунт? Войти</a>' : '<a href="#signup">Создать аккаунт</a>') + '</p></div>';
    const form = panel.querySelector('form');
    form.onsubmit = async event => {
      event.preventDefault();
      const values = new FormData(form);
      const button = form.querySelector('button');
      const message = form.querySelector('[role=status]');
      button.disabled = true;
      message.hidden = true;
      try {
        const name = signup ? values.get('name').trim() : undefined;
        if (signup && name.length < 2) throw new Error('Введи имя длиной хотя бы два символа.');
        user = await api.authenticate(values.get('email').trim(), values.get('password'), name);
        await loadRole();
        const target = redirect || '#account';
        const callback = afterLogin;
        redirect = '';
        afterLogin = undefined;
        if (version === pageVersion) go(target);
        callback?.();
      } catch (error) {
        message.textContent = error.message;
        message.hidden = false;
      } finally { button.disabled = false; }
    };
  }

  function orderCard(order, management) {
    const choices = transitions[order.status] || [];
    const items = (order.volt_order_items || []).map(item =>
      '<li><span>' + escape(item.title) + ' × ' + Number(item.quantity) + '</span><strong>' +
      money.format(item.unit_price * item.quantity) + '</strong></li>',
    ).join('');
    return '<article class="order-card"><div class="order-top"><div><h3>Заказ ' + escape(order.id.slice(0, 8).toUpperCase()) +
      '</h3><time datetime="' + escape(order.created_at) + '">' + date.format(new Date(order.created_at)) + '</time>' +
      (management ? '<p>' + escape(order.customer_email) + '</p>' : '') + '</div><span class="order-state ' + escape(order.status) + '">' +
      (labels[order.status] || escape(order.status)) + '</span></div><ul class="order-items">' + items + '</ul>' +
      '<div class="order-total"><strong>' + money.format(order.total) + '</strong>' +
      (management && choices.length ? '<form data-order-id="' + escape(order.id) + '" class="status-form"><label class="sr-only">Новый статус</label>' +
      '<select name="status" aria-label="Новый статус заказа">' + choices.map(status => '<option value="' + status + '">' + labels[status] + '</option>').join('') +
      '</select><button class="button secondary" type="submit">Сохранить</button></form>' : '') + '</div></article>';
  }

  async function renderOrders(version, management) {
    const orders = await api.rows('volt_orders', {
      select: 'id,created_at,status,total,customer_email,volt_order_items(title,quantity,unit_price)',
      order: 'created_at.desc,id.asc', limit: orderLimit + 1,
      ...(!management ? { user_id: 'eq.' + user.id } : {}),
    }, true);
    if (version !== pageVersion) return;
    const host = panel.querySelector('[data-portal-content]');
    host.innerHTML = orders.length
      ? '<div class="order-grid">' + orders.slice(0, orderLimit).map(order => orderCard(order, management)).join('') + '</div>' +
        (orders.length > orderLimit ? '<button class="button secondary portal-more" data-more-orders>Показать ещё</button>' : '')
      : '<div class="portal-card"><p>' + (management ? 'Заказов пока нет.' : 'У тебя пока нет заказов.') + '</p></div>';
    host.querySelector('[data-more-orders]')?.addEventListener('click', () => { orderLimit += 25; render(); });
    for (const form of host.querySelectorAll('[data-order-id]')) form.onsubmit = async event => {
      event.preventDefault();
      const status = new FormData(form).get('status');
      if (status === 'cancelled' && !confirm('Отменить заказ и вернуть товары на склад?')) return;
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await api.rpc('volt_set_order_status', { p_order_id: form.dataset.orderId, p_status: status });
        if (status === 'cancelled') await onProductsChange();
        notice('Статус изменён.');
        if (version === pageVersion) await render();
      } catch (error) { notice(error.message); }
      finally { button.disabled = false; }
    };
  }

  function productFields(product = {}) {
    const field = (name, label, attrs = '') => '<label>' + label + '<input name="' + name + '" value="' +
      escape(product[name] ?? '') + '" ' + attrs + '></label>';
    return '<form class="portal-form product-editor">' +
      field('id', 'Код товара', product.id ? 'readonly' : 'required pattern="[a-z0-9](?:[a-z0-9]|-){0,62}" placeholder="model-123"') +
      field('name', 'Название', 'maxlength="150" required') +
      '<label>Категория<select name="category">' + categories.map(category => '<option value="' + category.id + '"' +
      (product.category === category.id ? ' selected' : '') + '>' + category.label + '</option>').join('') + '</select></label>' +
      field('details', 'Краткие характеристики', 'maxlength="200"') + field('price', 'Цена, ₽', 'type="number" min="1" max="10000000" required') +
      field('old_price', 'Цена до скидки, ₽', 'type="number" min="2" max="10000000"') +
      field('stock', 'Остаток', 'type="number" min="0" max="1000000" required') + field('image', 'Файл из assets или HTTPS-адрес', 'maxlength="1500"') +
      '<label>Цвет карточки<select name="color">' + palette.map((color, index) => '<option value="' + color + '"' +
      (product.color === color ? ' selected' : '') + '>' + ['Ледяной', 'Лавандовый', 'Серый', 'Розовый'][index] + '</option>').join('') + '</select></label>' +
      '<label class="editor-wide">Описание<textarea name="description" rows="3" maxlength="4000">' + escape(product.description ?? '') + '</textarea></label>' +
      '<label class="editor-wide">Характеристики, по одной на строку<textarea name="specs" rows="3">' + escape((product.specs || []).join('\n')) +
      '</textarea></label><label class="check-label"><input type="checkbox" name="active"' + (product.active !== false ? ' checked' : '') +
      '> Видно в каталоге</label><p class="form-error editor-wide" role="status" hidden></p>' +
      '<div class="editor-actions"><button type="submit" class="button primary">Сохранить товар</button>' +
      '<button class="button secondary" type="button" data-cancel-edit>Отмена</button></div></form>';
  }

  function showEditor(host, product) {
    const wrapper = host.querySelector('[data-editor]');
    wrapper.hidden = false;
    wrapper.innerHTML = '<h2>' + (product ? 'Редактировать товар' : 'Добавить товар') + '</h2>' + productFields(product);
    wrapper.querySelector('[data-cancel-edit]').onclick = () => { wrapper.hidden = true; wrapper.replaceChildren(); };
    wrapper.scrollIntoView({ block: 'nearest' });
    wrapper.querySelector('input:not([readonly])').focus({ preventScroll: true });
    const form = wrapper.querySelector('form');
    form.onsubmit = async event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const button = form.querySelector('button');
      const message = form.querySelector('[role=status]');
      button.disabled = true;
      message.hidden = true;
      try {
        for (const field of ['id', 'name', 'details', 'description', 'image']) data[field] = data[field].trim();
        if (!data.name) throw new Error('Введи название товара.');
        if (data.image && !/^(?:[a-z0-9-]+(?:\.webp)?|https:\/\/[^\s]+)$/i.test(data.image)) {
          throw new Error('Укажи имя изображения из assets или ссылку HTTPS.');
        }
        data.price = Number(data.price);
        data.old_price = data.old_price ? Number(data.old_price) : null;
        data.stock = Number(data.stock);
        data.active = data.active === 'on';
        data.specs = data.specs.split('\n').map(line => line.trim()).filter(Boolean);
        if (data.specs.length > 20) throw new Error('Можно указать до 20 характеристик.');
        if (data.old_price && data.old_price <= data.price) throw new Error('Цена до скидки должна быть выше текущей.');
        await api.saveProduct(data, Boolean(product));
        await onProductsChange();
        notice('Товар сохранён.');
        render();
      } catch (error) { message.textContent = error.message; message.hidden = false; }
      finally { button.disabled = false; }
    };
  }

  async function renderAdminProducts(version) {
    const products = [];
    for (let offset = 0; ; offset += 100) {
      const page = await api.rows('volt_products', { select: '*', order: 'sort_order.asc,id.asc', limit: 100, offset }, true);
      products.push(...page);
      if (page.length < 100) break;
    }
    if (version !== pageVersion) return;
    const host = panel.querySelector('[data-portal-content]');
    host.innerHTML = '<button class="button primary portal-more" type="button" data-new-product>Добавить товар</button>' +
      '<section class="portal-card editor-card" data-editor hidden></section><div class="admin-products">' +
      products.map(product => '<article class="admin-row"><div><h3>' + escape(product.name) + '</h3><p>' + money.format(product.price) +
        ' · Остаток ' + product.stock + (product.active ? '' : ' · Скрыт') +
        '</p></div><button class="button secondary" type="button" data-edit="' + escape(product.id) + '">Изменить</button></article>').join('') + '</div>';
    host.querySelector('[data-new-product]').onclick = () => showEditor(host);
    const indexed = new Map(products.map(product => [product.id, product]));
    for (const button of host.querySelectorAll('[data-edit]')) {
      button.onclick = () => showEditor(host, indexed.get(button.dataset.edit));
    }
  }

  async function logOut() {
    try { await api.signOut(); }
    catch (error) { notice(error.message); }
    finally { user = null; admin = false; updateLinks(); go('#login'); }
  }

  async function render() {
    if (!initialized) return;
    const version = ++pageVersion;
    const path = scope();
    const inPortal = authRoutes.includes(path);
    store.hidden = inPortal;
    panel.hidden = !inPortal;
    if (!inPortal) return;
    window.scrollTo(0, 0);
    if (!online()) {
      panel.innerHTML = heading('Аккаунт') + '<div class="portal-card">Аккаунты станут доступны после подключения Supabase.</div>';
      return;
    }
    if (path === '#login' || path === '#signup') {
      if (user) go('#account');
      else renderAuth(path === '#signup', version);
      return;
    }
    if (!user) { loginFor(path); return; }
    if (path === '#admin' && !admin) {
      panel.innerHTML = heading('Доступ ограничен') + '<div class="portal-card">Управление магазином доступно администраторам.</div>';
      return;
    }
    const management = path === '#admin';
    panel.innerHTML = management
      ? heading('Управление магазином') + '<div class="portal-tabs"><button class="button secondary" data-admin-tab="products" aria-pressed="' +
        (adminTab === 'products') + '">Товары</button><button class="button secondary" data-admin-tab="orders" aria-pressed="' +
        (adminTab === 'orders') + '">Заказы</button></div>'
      : heading('Личный кабинет', '<button class="button secondary" data-logout>Выйти</button>') +
        '<p class="portal-copy">' + escape(user.email || '') + '</p><h2 class="portal-subtitle">История заказов</h2>';
    panel.insertAdjacentHTML('beforeend', '<div data-portal-content><p class="portal-copy">Загрузка…</p></div>');
    panel.querySelector('[data-logout]')?.addEventListener('click', logOut);
    for (const button of panel.querySelectorAll('[data-admin-tab]')) button.onclick = () => {
      adminTab = button.dataset.adminTab;
      render();
    };
    try {
      if (management && adminTab === 'products') await renderAdminProducts(version);
      else await renderOrders(version, management);
    } catch (error) {
      if (version !== pageVersion) return;
      const host = panel.querySelector('[data-portal-content]');
      host.innerHTML = '<div class="portal-card"><p>' + escape(error.message) + '</p><button class="button secondary portal-more">Повторить</button></div>';
      host.querySelector('button').onclick = render;
    }
  }

  return { init, currentUser, loginFor, go };
}