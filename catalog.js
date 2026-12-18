export const categories = [
  { id: 'phones', label: 'Смартфоны', icon: 'phone', color: 'blue' },
  { id: 'laptops', label: 'Ноутбуки', icon: 'laptop', color: 'violet' },
  { id: 'audio', label: 'Наушники', icon: 'headphones', color: 'mint' },
  { id: 'accessories', label: 'Аксессуары', icon: 'watch', color: 'peach' },
];

export const products = [
  {
    id: 'iphone-13', category: 'phones', name: 'Apple iPhone 13 Pro', details: '128 ГБ · Небесно-голубой',
    price: 64990, oldPrice: 71990, image: 'iphone', color: 'frost',
    description: 'Смартфон с дисплеем Super Retina XDR и тройной камерой.',
    specs: ['OLED 6,1″ · 120 Гц', 'Apple A15 Bionic', 'Накопитель 128 ГБ'],
  },
  {
    id: 'macbook-pro', category: 'laptops', name: 'Apple MacBook Pro 14″', details: 'M1 Pro · 16 ГБ / 512 ГБ',
    price: 139990, image: 'macbook', color: 'lavender',
    description: 'Ноутбук для монтажа, разработки и работы с графикой.',
    specs: ['Liquid Retina XDR 14,2″', 'Apple M1 Pro', '16 ГБ ОЗУ · SSD 512 ГБ'],
  },
  {
    id: 'airpods-max', category: 'audio', name: 'Apple AirPods Max', details: 'Беспроводные · Тёмная ночь',
    price: 52990, oldPrice: 58990, image: 'hero', color: 'linen',
    description: 'Полноразмерные наушники с активным шумоподавлением и режимом прозрачности.',
    specs: ['Активное шумоподавление', 'Пространственное аудио', 'До 20 часов работы'],
  },
  {
    id: 'apple-watch', category: 'accessories', name: 'Apple Watch Series 4', details: '40 мм · Золотистый',
    price: 15990, image: 'watch', color: 'rose',
    description: 'Смарт-часы с отслеживанием активности и уведомлениями с iPhone.',
    specs: ['Корпус 40 мм', 'GPS', 'Датчик пульса'],
  },
  {
    id: 'airpods', category: 'audio', name: 'Apple AirPods', details: 'Беспроводные · Белый',
    price: 11990, image: 'airpods', color: 'lavender',
    description: 'Компактные беспроводные наушники с зарядным футляром.',
    specs: ['Bluetooth', 'Встроенный микрофон', 'Зарядный футляр'],
  },
  {
    id: 'dell-xps', category: 'laptops', name: 'Dell XPS 13', details: 'Core i5 · 8 ГБ / 256 ГБ',
    price: 79990, oldPrice: 87990, image: 'dell', color: 'linen',
    description: 'Компактный ноутбук с тонкими рамками дисплея.',
    specs: ['Экран 13,4″', 'Intel Core i5', '8 ГБ ОЗУ · SSD 256 ГБ'],
  },
  {
    id: 'galaxy-s10', category: 'phones', name: 'Samsung Galaxy S10', details: '128 ГБ · Чёрный',
    price: 24990, image: 'samsung', color: 'frost',
    description: 'Смартфон с AMOLED-экраном и ультраширокоугольной камерой.',
    specs: ['Dynamic AMOLED 6,1″', 'Накопитель 128 ГБ', 'Беспроводная зарядка'],
  },
  {
    id: 'magsafe', category: 'accessories', name: 'Apple MagSafe Battery Pack', details: 'Внешний аккумулятор · Белый',
    price: 7990, oldPrice: 9490, image: 'charge', color: 'rose',
    description: 'Магнитный внешний аккумулятор для совместимых моделей iPhone.',
    specs: ['Магнитное крепление MagSafe', 'Беспроводная зарядка', 'Разъём Lightning'],
  },
];