import { categories, products as samples } from './catalog.js';
import * as api from './api.js';
import { createAccount } from './account.js';

const icons = {
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/>',
  bag: '<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>',
  'arrow-right': '<path d="M4.5 12h14m-5-5 5 5-5 5"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  phone: '<rect x="6.7" y="2.8" width="10.6" height="18.4" rx="2.3"/><path d="M11 17.5h2"/>',
  laptop: '<path d="M5 17V6.4a1.4 1.4 0 0 1 1.4-1.4h11.2A1.4 1.4 0 0 1 19 6.4V17m-16 0h18v1.5A1.5 1.5 0 0 1 19.5 20h-15A1.5 1.5 0 0 1 3 18.5V17z"/>',
  headphones: '<path d="M4 13v-2a8 8 0 1 1 16 0v2"/><rect x="4" y="11.5" width="4.5" height="7.5" rx="2"/><rect x="15.5" y="11.5" width="4.5" height="7.5" rx="2"/>',
  watch: '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="m9 6 .8-4h4.4l.8 4m-6 12 .8 4h4.4l.8-4m-3-9v3l2 1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};
const icon = (name, size = 20) =>
  '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const plural = new Intl.PluralRules('ru-RU');
const goods = count => count + ' ' + ({ one: 'товар', few: 'товара', many: 'товаров', other: 'товара' }[plural.select(count)]);
const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
let products = samples;
let byId = new Map(products.map(product => [product.id, product]));
const byCategory = new Map(categories.map(category => [category.id, category]));
const catalog = document.querySelector('#catalog');
const heading = document.querySelector('#catalog-title');
const results = document.querySelector('[data-results]');
const grid = document.querySelector('[data-products]');
const nav = document.querySelector('[data-nav]');
const search = document.querySelector('[data-search]');
const sort = document.querySelector('[data-sort]');
const detail = document.querySelector('[data-detail]');
const drawer = document.querySelector('[data-cart]');
const cartOpen = document.querySelector('[data-open-cart]');
const toast = document.querySelector('[data-toast]');
const cartKey = 'volt-demo-cart-v1';
let filter = 'all';
let query = '';
let cart = loadCart();
let cartView = 'items';
let toastTimer;
let catalogReady = !api.connected;
let placedOrder = null;

function loadCart() {
  try {
    return new Map(JSON.parse(localStorage.getItem(cartKey) || '[]').filter(([id, quantity]) =>
      typeof id === 'string' && Number.isInteger(quantity) && quantity > 0 && quantity <= 99,
    ));
  } catch {
    return new Map();
  }
}

function updateBadge() {
  const count = [...cart.values()].reduce((total, units) => total + units, 0);
  document.querySelector('[data-count]').textContent = count;
  cartOpen.setAttribute('aria-label', 'Корзина, ' + goods(count));
}

function saveCart() {
  try { localStorage.setItem(cartKey, JSON.stringify([...cart])); } catch {}
  updateBadge();
}

function notice(message) {
  toast.innerHTML = icon('check', 18) + '<span>' + escape(message) + '</span>';
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

function adjust(id, difference) {
  try { sessionStorage.removeItem('volt-checkout'); } catch {}
  if (!byId.has(id)) return;
  const amount = (cart.get(id) || 0) + difference;
  if (difference > 0 && amount > Math.min(99, byId.get(id).stock ?? 99)) {
    notice('Больше единиц этого товара сейчас нет.');
    return false;
  }
  if (amount <= 0) cart.delete(id);
  else cart.set(id, amount);
  saveCart();
  return true;
}

function navItem(id, label) {
  return '<button type="button" class="nav-link" data-filter="' + id + '" aria-pressed="false">' + label + '</button>';
}

function buildNavigation() {
  nav.innerHTML = [navItem('all', 'Каталог'), ...categories.map(({ id, label }) => navItem(id, label)), navItem('sale', 'Скидки')].join('');
  document.querySelector('[data-tiles]').innerHTML = categories.map(category =>
    '<button type="button" class="category-tile" data-filter="' + category.id + '" aria-pressed="false">' +
    '<span class="category-icon ' + category.color + '">' + icon(category.icon, 24) + '</span><span>' + category.label +
    '</span><span class="tile-arrow">' + icon('arrow-right', 17) + '</span></button>',
  ).join('');
}

function discount(product) {
  return product.oldPrice ? '−' + Math.round((1 - product.price / product.oldPrice) * 100) + '%' : '';
}

function price(product) {
  return '<span class="current-price">' + money.format(product.price) + '</span>' +
    (product.oldPrice ? '<del>' + money.format(product.oldPrice) + '</del>' : '');
}

function picture(product, attributes = '') {
  const source = /^https:\/\/[^\s]+$/i.test(product.image) ? product.image
    : /^[a-z0-9-]+(?:\.webp)?$/i.test(product.image) ? 'assets/' + product.image.replace(/\.webp$/i, '') + '.webp' : '';
  return source ? '<img src="' + escape(source) + '" alt="' + escape(product.name) + '" width="480" height="480" ' + attributes + '>' :
    '<span class="empty-icon">' + icon(byCategory.get(product.category).icon, 26) + '</span>';
}

function card(product) {
  return '<article class="product-card"><button class="product-image ' + product.color + '" type="button" data-product="' +
    product.id + '" aria-label="Подробнее: ' + escape(product.name) + '">' +
    (product.oldPrice ? '<span class="discount">' + discount(product) + '</span>' : '') + picture(product, 'loading="lazy"') + '</button>' +
    '<div class="product-body"><div class="product-category">' + byCategory.get(product.category).label + '</div>' +
    '<h3><button class="text-button" type="button" data-product="' + product.id + '">' + escape(product.name) + '</button></h3>' +
    '<p class="product-details">' + escape(product.details) + (product.stock === 0 ? ' · Нет в наличии' : '') + '</p><div class="product-bottom"><div class="price">' + price(product) + '</div>' +
    '<button type="button" class="add" data-add="' + product.id + '" aria-label="В корзину: ' + escape(product.name) + '">' + icon('plus', 22) +
    '</button></div></div></article>';
}

function renderCatalog() {
  const term = query.toLocaleLowerCase('ru');
  const filtered = products.filter(product => {
    const category = byCategory.get(product.category);
    const matchesCategory = filter === 'all' || filter === product.category || (filter === 'sale' && product.oldPrice);
    return matchesCategory && (!term || [product.name, product.details, category.label].join(' ').toLocaleLowerCase('ru').includes(term));
  });
  const comparator = {
    'price-low': (a, b) => a.price - b.price,
    'price-high': (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name, 'ru'),
  }[sort.value];
  if (comparator) filtered.sort(comparator);
  heading.textContent = query ? 'Результаты поиска' : filter === 'sale' ? 'Товары со скидкой' : byCategory.get(filter)?.label || 'Каталог';
  results.textContent = query ? '«' + query + '» · ' + goods(filtered.length) : goods(filtered.length);
  grid.innerHTML = filtered.length ? filtered.map(card).join('') :
    '<div class="empty-state"><span class="empty-icon">' + icon('search', 24) +
    '</span><h3>Товары не найдены</h3><p>Попробуй другой запрос или открой весь каталог.</p>' +
    '<button class="button secondary" type="button" data-filter="all">Сбросить фильтры</button></div>';
  for (const button of document.querySelectorAll('button[data-filter][aria-pressed]')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter && !query));
  }
}

function showCatalog() {
  if (document.querySelector('#main').hidden) location.hash = '#catalog';
  requestAnimationFrame(() => catalog.scrollIntoView({ block: 'start' }));
}

function selectFilter(value) {
  filter = value;
  query = '';
  search.reset();
  renderCatalog();
  showCatalog();
}

function dialogTitle(title) {
  return '<header class="dialog-head"><h2>' + title + '</h2><button class="icon-button" type="button" data-close aria-label="Закрыть">' +
    icon('close', 21) + '</button></header>';
}

function showProduct(id) {
  const product = byId.get(id);
  if (!product) { notice('Товар сейчас недоступен.'); return; }
  detail.innerHTML = dialogTitle('О товаре') +
    '<div class="detail-body"><div class="detail-image ' + product.color + '">' + picture(product) + '</div>' +
    '<div class="detail-copy"><div class="product-category">' + byCategory.get(product.category).label + '</div><h3>' +
    escape(product.name) + '</h3><p class="product-details">' + escape(product.details) + '</p><p>' + escape(product.description) + '</p>' +
    '<ul>' + product.specs.map(spec => '<li>' + escape(spec) + '</li>').join('') + '</ul><div class="detail-buy"><div class="price">' +
    price(product) + '</div><button class="button primary" type="button" data-add="' + id + '">' + icon('bag', 18) + ' В корзину</button></div></div></div>';
  detail.showModal();
}

function cartItem(product, amount) {
  return '<li class="cart-row"><div class="cart-thumb ' + product.color + '">' + picture(product) + '</div>' +
    '<div class="cart-copy"><h3>' + escape(product.name) + '</h3><p>' + money.format(product.price) + ' за шт.</p>' +
    '<div class="stepper"><button type="button" data-adjust="' + product.id + '" data-delta="-1" aria-label="Убрать одну единицу: ' +
    escape(product.name) + '">' + icon('minus', 15) + '</button><output aria-label="Количество">' + amount +
    '</output><button type="button" data-adjust="' + product.id + '" data-delta="1" aria-label="Добавить одну единицу: ' +
    escape(product.name) + '"' + (amount === 99 ? ' disabled' : '') + '>' + icon('plus', 15) + '</button></div></div>' +
    '<strong>' + money.format(product.price * amount) + '</strong></li>';
}

function showCart(restoreAdjust) {
  const availableCart = [...cart].filter(([id]) => byId.has(id));
  const total = availableCart.reduce((sum, [id, quantity]) => sum + byId.get(id).price * quantity, 0);
  if (cartView === 'success') {
    drawer.innerHTML = dialogTitle(placedOrder ? 'Заказ принят' : 'Демо-заказ') + '<div class="cart-state"><span class="empty-icon">' + icon('check', 27) +
      '</span><h3>Корзина оформлена</h3><p>' + (placedOrder ? 'Заказ ' + escape(placedOrder.slice(0, 8).toUpperCase()) + ' появился в личном кабинете.' : 'Это демонстрация. Заказ и оплата не создаются.') + '</p><button class="button primary" type="button" data-close>Вернуться в магазин</button></div>';
  } else if (cartView === 'checkout' && availableCart.length) {
    drawer.innerHTML = dialogTitle('Оформление') +
      '<div class="cart-state"><p>' + (api.connected ? 'Проверь состав корзины и сумму заказа.' : 'Это демонстрационное оформление.') + '</p></div><div class="cart-footer"><p class="form-error" role="status" hidden></p><div class="total"><span>Итого</span><strong>' +
      money.format(total) + '</strong></div><button class="button primary" type="button" data-confirm>' +
      (api.connected ? 'Подтвердить заказ' : 'Подтвердить демо-заказ') + '</button>' +
      '<button class="button secondary" type="button" data-back>Вернуться в корзину</button></div>';
  } else if (!availableCart.length) {
    drawer.innerHTML = dialogTitle('Корзина') + '<div class="cart-state"><span class="empty-icon">' + icon('bag', 26) +
      '</span><h3>Корзина пуста</h3><p>Добавь товары из каталога.</p><button class="button secondary" type="button" data-close>К покупкам</button></div>';
  } else {
    drawer.innerHTML = dialogTitle('Корзина') + '<ul class="cart-list">' + availableCart.map(([id, amount]) => cartItem(byId.get(id), amount)).join('') + '</ul>' +
      '<div class="cart-footer"><div class="total"><span>Итого</span><strong>' + money.format(total) +
      '</strong></div><button class="button primary" type="button" data-checkout>Оформить заказ</button></div>';
  }
  if (!drawer.open) drawer.showModal();
  else if (restoreAdjust) {
    const { adjust: id, delta } = restoreAdjust;
    const match = drawer.querySelector('button[data-adjust="' + id + '"][data-delta="' + delta + '"]:enabled');
    (match || drawer.querySelector('[data-close]')).focus();
  } else {
    drawer.querySelector('[data-confirm], [data-close]')?.focus();
  }
}

async function loadProducts() {
  if (!api.connected) return;
  const items = [];
  for (let offset = 0; ; offset += 100) {
    const page = await api.rows('volt_products', { select: '*', active: 'eq.true', order: 'sort_order.asc,id.asc', limit: 100, offset });
    items.push(...page);
    if (page.length < 100) break;
  }
  catalogReady = true;
  products = items.map(product => ({ ...product, oldPrice: product.old_price }));
  byId = new Map(products.map(product => [product.id, product]));
  renderCatalog();
  for (const id of cart.keys()) if (!byId.has(id)) cart.delete(id);
  saveCart();
}

async function placeOrder(button) {
  const hint = drawer.querySelector('[role=status]');
  button.disabled = true;
  hint.hidden = true;
  try {
    if (api.connected) {
      if (!catalogReady) await loadProducts();
      const p_items = [...cart].filter(([id]) => byId.has(id)).map(([product_id, quantity]) => ({ product_id, quantity }));
      const fingerprint = JSON.stringify([account.currentUser()?.id, p_items]);
      let request;
      try { request = JSON.parse(sessionStorage.getItem('volt-checkout')); } catch {}
      if (request?.fingerprint !== fingerprint) {
        request = { fingerprint, id: crypto.randomUUID() };
        try { sessionStorage.setItem('volt-checkout', JSON.stringify(request)); } catch {}
      }
      placedOrder = await api.rpc('volt_place_order', { p_request_id: request.id, p_items });
      try { sessionStorage.removeItem('volt-checkout'); } catch {}
    }
    cart.clear();
    saveCart();
    cartView = 'success';
    showCart();
    loadProducts().catch(() => {});
  } catch (error) {
    hint.textContent = error.message;
    hint.hidden = false;
  } finally { button.disabled = false; }
}

const account = createAccount({ escape, money, icon, notice, onProductsChange: loadProducts });

search.onsubmit = event => {
  event.preventDefault();
  filter = 'all';
  query = new FormData(search).get('query').trim().slice(0, 100);
  renderCatalog();
  showCatalog();
};
search.elements.query.addEventListener('search', () => {
  if (!search.elements.query.value) selectFilter('all');
});
sort.onchange = renderCatalog;
cartOpen.onclick = () => { placedOrder = null; cartView = 'items'; showCart(); };

document.addEventListener('click', event => {
  const target = event.target.closest('button, a[data-filter]');
  if (!target) return;
  const { dataset } = target;
  if (dataset.filter) {
    event.preventDefault();
    selectFilter(dataset.filter);
  } else if (dataset.product) showProduct(dataset.product);
  else if (dataset.add) {
    if (adjust(dataset.add, 1)) {
      notice(byId.get(dataset.add).name + ' в корзине');
      if (detail.open) detail.close();
    }
  } else if ('close' in dataset) target.closest('dialog')?.close();
  else if (dataset.adjust) {
    adjust(dataset.adjust, Number(dataset.delta));
    showCart(dataset);
  } else if ('checkout' in dataset) {
    if (api.connected && !account.currentUser()) {
      drawer.close();
      account.loginFor('#catalog', () => { cartView = 'checkout'; showCart(); });
    } else { cartView = 'checkout'; showCart(); }
  }
  else if ('back' in dataset) { cartView = 'items'; showCart(); }
  else if ('confirm' in dataset) {
    placeOrder(target);
  }
});
for (const dialog of [detail, drawer]) dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
});
for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);
buildNavigation();
updateBadge();
renderCatalog();

account.init();
loadProducts().catch(error => { results.textContent = 'Пример каталога · ' + error.message; });
