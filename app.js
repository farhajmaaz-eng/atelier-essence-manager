/* Atilier Essence Manager
 * Implemented as a standalone local-first workspace.
 * Local-first business workspace. All financial and stock figures derive from
 * the records in localStorage — there are no separate hard-coded dashboard totals.
 */

const STORAGE_KEY = 'atilier-essence-manager.v1';
const APP_VERSION = 1;
const DAY = 86_400_000;

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const uid = (prefix = 'id') => `${prefix}-${crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)}`;
const todayISO = () => new Date().toISOString().slice(0, 10);
const dateAt = (daysAgo) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().slice(0, 10);
};
const num = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round = (value, decimals = 2) => Number(num(value).toFixed(decimals));
const escapeHTML = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');
const titleCase = (value = '') => value.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const icon = (name, className = '') => `<svg class="icon ${className}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const fmt = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const fmtDecimal = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 1 });
const currency = (value, compact = false) => {
  const amount = num(value);
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const body = compact && abs >= 1000
    ? new Intl.NumberFormat('en-PK', { notation: 'compact', maximumFractionDigits: 1 }).format(abs)
    : fmt.format(abs);
  return `${negative ? '(' : ''}Rs&nbsp;${body}${negative ? ')' : ''}`;
};
const moneyText = (value) => `Rs ${fmt.format(value)}`;
const percentage = (value, decimals = 0) => `${Number(num(value).toFixed(decimals))}%`;
const formatMl = (value) => `${fmtDecimal.format(Math.max(0, num(value)))} ml`;
const dateFormatter = new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short' });
const monthFormatter = new Intl.DateTimeFormat('en-PK', { month: 'short', year: 'numeric' });
const formatDate = (date) => date ? dateFormatter.format(new Date(`${date}T12:00:00`)) : '—';
const formatShortDate = (date) => date ? shortDateFormatter.format(new Date(`${date}T12:00:00`)) : '—';
const formatMonth = (date) => date ? monthFormatter.format(new Date(`${date}T12:00:00`)) : '—';
const isValidDate = (value) => Boolean(value) && !Number.isNaN(new Date(`${value}T12:00:00`).getTime());
const dateTimestamp = (value) => new Date(`${value || '1970-01-01'}T12:00:00`).getTime();

const DEFAULT_SETTINGS = {
  healthyThreshold: 40,
  lowThreshold: 20,
  theme: 'light',
};

function createSale({ id, perfumeId, date, decantSize, quantity, sellingPrice, bottleCost = 0, packagingCost = 0, shippingCost = 0, otherCosts = 0, customerRef = '', paymentStatus = 'Paid', notes = '' }, perfumes, costPerMlFn = costPerMl) {
  const perfume = perfumes.find((item) => item.id === perfumeId);
  const mlUsed = round(num(decantSize) * num(quantity));
  const perfumeCost = round(mlUsed * costPerMlFn(perfume));
  const revenue = round(num(sellingPrice) * num(quantity));
  const totalCost = round(perfumeCost + num(bottleCost) + num(packagingCost) + num(shippingCost) + num(otherCosts));
  return {
    id: id || uid('sale'),
    perfumeId,
    date,
    decantSize: num(decantSize),
    quantity: num(quantity),
    sellingPrice: num(sellingPrice),
    perfumeCost,
    bottleCost: num(bottleCost),
    packagingCost: num(packagingCost),
    shippingCost: num(shippingCost),
    otherCosts: num(otherCosts),
    totalCost,
    revenue,
    profit: round(revenue - totalCost),
    margin: revenue ? round(((revenue - totalCost) / revenue) * 100, 1) : 0,
    customerRef,
    paymentStatus,
    notes,
    createdAt: Date.now(),
  };
}

function createSeedData() {
  const suppliers = [
    { id: 'supplier-scent-circle', name: 'Scent Circle PK', contact: '+92 301 555 0188', platform: 'Instagram', categories: 'Middle Eastern, Gourmand', typicalPrice: 4800, minOrder: 1, shippingCost: 250, reliability: 5, quality: 5, notes: 'Fast dispatch. Original sealed bottles.', lastOrderDate: dateAt(18) },
    { id: 'supplier-oud-house', name: 'The Oud House', contact: 'orders@theoudhouse.pk', platform: 'Website', categories: 'Niche, Oud', typicalPrice: 9200, minOrder: 2, shippingCost: 350, reliability: 4, quality: 5, notes: 'Great niche selection; verify restocks ahead of Eid.', lastOrderDate: dateAt(46) },
    { id: 'supplier-fragrance-market', name: 'Fragrance Market', contact: '+92 333 778 4400', platform: 'WhatsApp', categories: 'Designer, Fresh', typicalPrice: 6100, minOrder: 1, shippingCost: 200, reliability: 4, quality: 4, notes: 'Useful for designer testers.', lastOrderDate: dateAt(77) },
  ];
  const perfumes = [
    { id: 'perfume-khamrah', name: 'Khamrah', brand: 'Lattafa', bottleSize: 100, purchasePrice: 3000, purchaseDate: dateAt(92), baseRemainingMl: 100, supplierId: 'supplier-scent-circle', notes: 'Warm cinnamon, dates and vanilla. Winter bestseller.', image: '', color: '#aa6a47', createdAt: Date.now() - 92 * DAY },
    { id: 'perfume-9pm', name: '9PM', brand: 'Afnan', bottleSize: 100, purchasePrice: 4550, purchaseDate: dateAt(86), baseRemainingMl: 100, supplierId: 'supplier-scent-circle', notes: 'Keep an extra unit around before wedding season.', image: '', color: '#36415f', createdAt: Date.now() - 86 * DAY },
    { id: 'perfume-badee', name: 'Bade’e Al Oud Amethyst', brand: 'Lattafa', bottleSize: 100, purchasePrice: 3650, purchaseDate: dateAt(67), baseRemainingMl: 86, supplierId: 'supplier-scent-circle', notes: 'A spicy rose profile. Started at 86ml after personal testing.', image: '', color: '#6b415e', createdAt: Date.now() - 67 * DAY },
    { id: 'perfume-kaaf', name: 'Kaaf', brand: 'Ahmed Al Maghribi', bottleSize: 100, purchasePrice: 5200, purchaseDate: dateAt(54), baseRemainingMl: 100, supplierId: 'supplier-fragrance-market', notes: 'Fresh daily signature. Strong repeat-customer item.', image: '', color: '#4c716f', createdAt: Date.now() - 54 * DAY },
    { id: 'perfume-hawas', name: 'Hawas Ice', brand: 'Rasasi', bottleSize: 100, purchasePrice: 9850, purchaseDate: dateAt(31), baseRemainingMl: 100, supplierId: 'supplier-oud-house', notes: 'Premium fresh release. Keep as a 2ml/5ml upsell.', image: '', color: '#305f86', createdAt: Date.now() - 31 * DAY },
    { id: 'perfume-sheikh', name: 'Sheikh Al Shuyukh Luxe', brand: 'Lattafa', bottleSize: 100, purchasePrice: 2850, purchaseDate: dateAt(21), baseRemainingMl: 54, supplierId: 'supplier-scent-circle', notes: 'Low inventory. Add to the next supplier order.', image: '', color: '#837044', createdAt: Date.now() - 21 * DAY },
  ];
  const purchases = [
    { id: 'purchase-khamrah', perfumeId: 'perfume-khamrah', date: dateAt(92), supplierId: 'supplier-scent-circle', bottleSize: 100, purchasePrice: 3000, quantity: 1, initialRemainingMl: 100, notes: 'Winter collection staple.', createdAt: Date.now() - 92 * DAY },
    { id: 'purchase-9pm-1', perfumeId: 'perfume-9pm', date: dateAt(86), supplierId: 'supplier-scent-circle', bottleSize: 100, purchasePrice: 4550, quantity: 1, initialRemainingMl: 100, notes: '', createdAt: Date.now() - 86 * DAY },
    { id: 'purchase-9pm-2', perfumeId: 'perfume-9pm', date: dateAt(9), supplierId: 'supplier-scent-circle', bottleSize: 100, purchasePrice: 4700, quantity: 2, initialRemainingMl: 100, notes: 'Restocked 2 bottles ahead of wedding season.', createdAt: Date.now() - 9 * DAY },
    { id: 'purchase-badee', perfumeId: 'perfume-badee', date: dateAt(67), supplierId: 'supplier-scent-circle', bottleSize: 100, purchasePrice: 3650, quantity: 1, initialRemainingMl: 86, notes: 'Started at 86ml after personal testing.', createdAt: Date.now() - 67 * DAY },
    { id: 'purchase-kaaf', perfumeId: 'perfume-kaaf', date: dateAt(54), supplierId: 'supplier-fragrance-market', bottleSize: 100, purchasePrice: 5200, quantity: 1, initialRemainingMl: 100, notes: '', createdAt: Date.now() - 54 * DAY },
    { id: 'purchase-hawas', perfumeId: 'perfume-hawas', date: dateAt(31), supplierId: 'supplier-oud-house', bottleSize: 100, purchasePrice: 9850, quantity: 1, initialRemainingMl: 100, notes: '', createdAt: Date.now() - 31 * DAY },
    { id: 'purchase-sheikh', perfumeId: 'perfume-sheikh', date: dateAt(21), supplierId: 'supplier-scent-circle', bottleSize: 100, purchasePrice: 2850, quantity: 1, initialRemainingMl: 54, notes: 'Started at 54ml.', createdAt: Date.now() - 21 * DAY },
  ];
  const seedCostPerMl = (perfume) => {
    const list = purchases.filter((p) => p.perfumeId === perfume.id);
    const ml = list.reduce((s, p) => s + num(p.bottleSize) * num(p.quantity), 0);
    const spent = list.reduce((s, p) => s + num(p.purchasePrice) * num(p.quantity), 0);
    if (ml > 0) return spent / ml;
    return num(perfume.bottleSize) > 0 ? num(perfume.purchasePrice) / num(perfume.bottleSize) : 0;
  };
  const sales = [
    createSale({ id: 'sale-01', perfumeId: 'perfume-khamrah', date: dateAt(2), decantSize: 5, quantity: 1, sellingPrice: 700, bottleCost: 95, packagingCost: 30, customerRef: 'ORD-4812 · Maha', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-02', perfumeId: 'perfume-9pm', date: dateAt(3), decantSize: 10, quantity: 1, sellingPrice: 1450, bottleCost: 135, packagingCost: 40, shippingCost: 180, customerRef: 'ORD-4806 · Ali', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-03', perfumeId: 'perfume-kaaf', date: dateAt(5), decantSize: 5, quantity: 2, sellingPrice: 760, bottleCost: 190, packagingCost: 45, customerRef: 'ORD-4794 · Hira', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-04', perfumeId: 'perfume-khamrah', date: dateAt(7), decantSize: 10, quantity: 1, sellingPrice: 1280, bottleCost: 135, packagingCost: 35, customerRef: 'ORD-4779 · Zain', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-05', perfumeId: 'perfume-badee', date: dateAt(9), decantSize: 5, quantity: 1, sellingPrice: 780, bottleCost: 95, packagingCost: 30, customerRef: 'ORD-4761 · Sana', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-06', perfumeId: 'perfume-hawas', date: dateAt(12), decantSize: 2, quantity: 2, sellingPrice: 680, bottleCost: 150, packagingCost: 30, customerRef: 'ORD-4740 · Talha', paymentStatus: 'Pending' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-07', perfumeId: 'perfume-sheikh', date: dateAt(14), decantSize: 10, quantity: 2, sellingPrice: 980, bottleCost: 270, packagingCost: 45, shippingCost: 150, customerRef: 'ORD-4723 · Amna', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-08', perfumeId: 'perfume-9pm', date: dateAt(17), decantSize: 5, quantity: 2, sellingPrice: 820, bottleCost: 190, packagingCost: 35, customerRef: 'ORD-4709 · Basit', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-09', perfumeId: 'perfume-khamrah', date: dateAt(20), decantSize: 5, quantity: 1, sellingPrice: 690, bottleCost: 95, packagingCost: 25, customerRef: 'ORD-4687 · Rida', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-10', perfumeId: 'perfume-kaaf', date: dateAt(24), decantSize: 10, quantity: 1, sellingPrice: 1380, bottleCost: 135, packagingCost: 40, customerRef: 'ORD-4662 · Laiba', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-11', perfumeId: 'perfume-badee', date: dateAt(29), decantSize: 10, quantity: 1, sellingPrice: 1410, bottleCost: 135, packagingCost: 40, shippingCost: 160, customerRef: 'ORD-4630 · Areeba', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-12', perfumeId: 'perfume-sheikh', date: dateAt(35), decantSize: 5, quantity: 1, sellingPrice: 610, bottleCost: 95, packagingCost: 25, customerRef: 'ORD-4581 · Umar', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-13', perfumeId: 'perfume-khamrah', date: dateAt(42), decantSize: 5, quantity: 1, sellingPrice: 680, bottleCost: 95, packagingCost: 25, customerRef: 'ORD-4512 · Anas', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-14', perfumeId: 'perfume-9pm', date: dateAt(49), decantSize: 10, quantity: 1, sellingPrice: 1440, bottleCost: 135, packagingCost: 35, shippingCost: 180, customerRef: 'ORD-4452 · Ibrahim', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-15', perfumeId: 'perfume-kaaf', date: dateAt(58), decantSize: 5, quantity: 1, sellingPrice: 760, bottleCost: 95, packagingCost: 35, customerRef: 'ORD-4387 · Amina', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
    createSale({ id: 'sale-16', perfumeId: 'perfume-khamrah', date: dateAt(73), decantSize: 10, quantity: 1, sellingPrice: 1260, bottleCost: 135, packagingCost: 35, customerRef: 'ORD-4260 · Sofia', paymentStatus: 'Paid' }, perfumes, seedCostPerMl),
  ];
  const expenses = [
    { id: 'expense-01', name: 'Amber glass decant bottles', category: 'Decant bottles', amount: 2850, date: dateAt(4), supplierId: 'supplier-scent-circle', notes: '50 x 5ml bottles', createdAt: Date.now() - 4 * DAY },
    { id: 'expense-02', name: 'Courier batch', category: 'Shipping', amount: 1480, date: dateAt(16), supplierId: '', notes: 'TCS dispatches', createdAt: Date.now() - 16 * DAY },
    { id: 'expense-03', name: 'Instagram promotion', category: 'Advertising', amount: 3500, date: dateAt(26), supplierId: '', notes: 'Wedding collection campaign', createdAt: Date.now() - 26 * DAY },
    { id: 'expense-04', name: 'Branded sample cards', category: 'Packaging', amount: 1260, date: dateAt(38), supplierId: '', notes: 'Printed cards', createdAt: Date.now() - 38 * DAY },
    { id: 'expense-05', name: 'Atomiser labels', category: 'Packaging', amount: 980, date: dateAt(61), supplierId: '', notes: 'Waterproof labels', createdAt: Date.now() - 61 * DAY },
  ];
  return {
    version: APP_VERSION, isDemo: true, perfumes, suppliers, sales, expenses, purchases,
    adjustments: [
      { id: 'adjustment-01', perfumeId: 'perfume-badee', date: dateAt(67), amount: -14, note: 'Opening stock reconciled after personal testing' },
      { id: 'adjustment-02', perfumeId: 'perfume-sheikh', date: dateAt(21), amount: -46, note: 'Opening stock reconciled with prior decants' },
    ],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function normalizeData(input) {
  const safe = input && typeof input === 'object' ? input : {};
  const perfumes = Array.isArray(safe.perfumes) ? safe.perfumes : [];
  const purchases = Array.isArray(safe.purchases) ? safe.purchases.map((p) => ({ ...p })) : [];
  const perfumeIdsWithPurchases = new Set(purchases.map((p) => p.perfumeId));
  perfumes.forEach((perfume) => {
    if (!perfume || typeof perfume !== 'object') return;
    if (perfume.adjustmentMl === undefined) perfume.adjustmentMl = 0;
    if (!perfumeIdsWithPurchases.has(perfume.id)) {
      purchases.push({
        id: `purchase-${perfume.id}`,
        perfumeId: perfume.id,
        date: perfume.purchaseDate || '',
        supplierId: perfume.supplierId || '',
        bottleSize: num(perfume.bottleSize) || 0,
        purchasePrice: num(perfume.purchasePrice) || 0,
        quantity: 1,
        initialRemainingMl: num(perfume.baseRemainingMl ?? perfume.bottleSize),
        notes: 'Migrated from single-bottle record',
        createdAt: num(perfume.createdAt) || Date.now(),
      });
    }
  });
  return {
    version: APP_VERSION,
    isDemo: Boolean(safe.isDemo),
    perfumes,
    suppliers: Array.isArray(safe.suppliers) ? safe.suppliers : [],
    sales: Array.isArray(safe.sales) ? safe.sales : [],
    expenses: Array.isArray(safe.expenses) ? safe.expenses : [],
    adjustments: Array.isArray(safe.adjustments) ? safe.adjustments : [],
    purchases,
    settings: { ...DEFAULT_SETTINGS, ...(safe.settings || {}) },
  };
}

function loadData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? normalizeData(JSON.parse(stored)) : createSeedData();
  } catch (error) {
    console.warn('Could not load Atilier data.', error);
    return createSeedData();
  }
}

let state = loadData();
let currentRoute = 'dashboard';
let selectedPerfumeId = null;
let ui = {
  dashboardRange: '30d', dashboardMetric: 'profit', analyticsRange: 'all',
  inventorySearch: '', inventoryStockFilter: 'all',
  salesSearch: '', salesPerfume: 'all', salesStatus: 'all', salesProfit: 'all', salesSort: 'date-desc', salesPage: 1,
  supplierSearch: '', expenseSearch: '', expenseCategory: 'all', purchaseSearch: '',
};

function saveData() {
  state.version = APP_VERSION;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function resetUi() {
  ui = {
    dashboardRange: '30d', dashboardMetric: 'profit', analyticsRange: 'all',
    inventorySearch: '', inventoryStockFilter: 'all',
    salesSearch: '', salesPerfume: 'all', salesStatus: 'all', salesProfit: 'all', salesSort: 'date-desc', salesPage: 1,
    supplierSearch: '', expenseSearch: '', expenseCategory: 'all', purchaseSearch: '',
  };
}

/* Purchases & batches: a perfume's stock is the sum of its purchase batches.
 * capacity  = total ml ever purchased across batches
 * initial   = total ml available at receipt (after spills/testing)
 * remaining = initial + manual adjustments - ml sold
 * cost/ml   = total invested / capacity (weighted average) */
function purchasesFor(perfumeId) { return (state.purchases || []).filter((p) => p.perfumeId === perfumeId); }
function getPurchase(id) { return (state.purchases || []).find((p) => p.id === id); }
function purchaseCapacityMl(purchase) { return round(num(purchase.bottleSize) * num(purchase.quantity)); }
function purchaseInitialMl(purchase) { return round(num(purchase.initialRemainingMl ?? purchase.bottleSize) * num(purchase.quantity)); }
function capacityMl(perfume) {
  if (!perfume) return 0;
  const purchases = purchasesFor(perfume.id);
  return purchases.length ? round(purchases.reduce((s, p) => s + purchaseCapacityMl(p), 0)) : num(perfume.bottleSize);
}
function initialStockMl(perfume) {
  if (!perfume) return 0;
  const purchases = purchasesFor(perfume.id);
  return purchases.length ? round(purchases.reduce((s, p) => s + purchaseInitialMl(p), 0)) : num(perfume.baseRemainingMl ?? perfume.bottleSize);
}
function totalStockSpent(perfumeId) { return round(purchasesFor(perfumeId).reduce((s, p) => s + num(p.purchasePrice) * num(p.quantity), 0)); }
function purchaseCount(perfume) { return purchasesFor(perfume.id).reduce((s, p) => s + num(p.quantity), 0); }
function costPerMl(perfume) {
  if (!perfume) return 0;
  const ml = capacityMl(perfume);
  if (ml <= 0) return 0;
  return totalStockSpent(perfume.id) / ml;
}
function saleMl(sale) { return round(num(sale.decantSize) * num(sale.quantity)); }
function salesForPerfume(perfumeId, excludeId = '') { return state.sales.filter((sale) => sale.perfumeId === perfumeId && sale.id !== excludeId); }
function totalSoldMl(perfumeId, excludeId = '') { return round(salesForPerfume(perfumeId, excludeId).reduce((total, sale) => total + saleMl(sale), 0)); }
function remainingMl(perfume, excludeSaleId = '') {
  if (!perfume) return 0;
  const stock = initialStockMl(perfume) + num(perfume.adjustmentMl);
  return round(Math.max(0, stock - totalSoldMl(perfume.id, excludeSaleId)));
}
function inventoryPercent(perfume, excludeSaleId = '') {
  const cap = capacityMl(perfume);
  if (!perfume || cap <= 0) return 0;
  return clamp((remainingMl(perfume, excludeSaleId) / cap) * 100, 0, 100);
}
function stockStatus(perfume) {
  const percent = inventoryPercent(perfume);
  const { healthyThreshold, lowThreshold } = state.settings;
  if (percent > num(healthyThreshold)) return { key: 'healthy', label: 'Healthy', description: 'Healthy inventory' };
  if (percent >= num(lowThreshold)) return { key: 'low', label: 'Running low', description: 'Running low' };
  return { key: 'critical', label: percent === 0 ? 'Empty' : 'Almost empty', description: percent === 0 ? 'Empty bottle' : 'Almost empty' };
}
function getPerfume(id) { return state.perfumes.find((item) => item.id === id); }
function getSupplier(id) { return state.suppliers.find((item) => item.id === id); }
function salesInRange(range = 'all') {
  const start = rangeStart(range);
  return state.sales.filter((sale) => !start || dateTimestamp(sale.date) >= start);
}
function expensesInRange(range = 'all') {
  const start = rangeStart(range);
  return state.expenses.filter((expense) => !start || dateTimestamp(expense.date) >= start);
}
function rangeStart(range) {
  if (range === 'all') return 0;
  const periodMap = { today: 1, '7d': 7, '30d': 30, '3m': 90, '6m': 180, '1y': 365 };
  const days = periodMap[range] || 0;
  if (!days) return 0;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start.getTime();
}
function analytics(range = 'all') {
  const sales = salesInRange(range);
  const expenses = expensesInRange(range);
  const revenue = round(sales.reduce((sum, sale) => sum + num(sale.revenue), 0));
  const cogs = round(sales.reduce((sum, sale) => sum + num(sale.totalCost), 0));
  const grossProfit = round(sales.reduce((sum, sale) => sum + num(sale.profit), 0));
  const expensesTotal = round(expenses.reduce((sum, expense) => sum + num(expense.amount), 0));
  const netProfit = round(grossProfit - expensesTotal);
  const inventoryValue = round(state.perfumes.reduce((sum, perfume) => sum + remainingMl(perfume) * costPerMl(perfume), 0));
  const units = sales.reduce((sum, sale) => sum + num(sale.quantity), 0);
  return {
    sales, expenses, revenue, cogs, grossProfit, expensesTotal, netProfit, inventoryValue,
    salesCount: sales.length, units,
    averageProfit: sales.length ? round(grossProfit / sales.length) : 0,
    averageOrderValue: sales.length ? round(revenue / sales.length) : 0,
    profitMargin: revenue ? round((grossProfit / revenue) * 100, 1) : 0,
  };
}
function perfumeStats(perfumeId, range = 'all') {
  const sales = salesInRange(range).filter((sale) => sale.perfumeId === perfumeId);
  const revenue = round(sales.reduce((sum, sale) => sum + num(sale.revenue), 0));
  const profit = round(sales.reduce((sum, sale) => sum + num(sale.profit), 0));
  const units = sales.reduce((sum, sale) => sum + num(sale.quantity), 0);
  const ml = round(sales.reduce((sum, sale) => sum + saleMl(sale), 0));
  return { sales, revenue, profit, units, ml, averageSalePrice: units ? round(revenue / units) : 0, margin: revenue ? round((profit / revenue) * 100, 1) : 0 };
}
function supplierStats(supplierId) {
  const supplier = getSupplier(supplierId);
  const purchases = state.purchases.filter((p) => p.supplierId === supplierId);
  const linkedPerfumes = state.perfumes.filter((perfume) => perfume.supplierId === supplierId);
  const productIds = new Set([...purchases.map((p) => p.perfumeId), ...linkedPerfumes.map((p) => p.id)]);
  const totalSpending = round(purchases.reduce((sum, p) => sum + num(p.purchasePrice) * num(p.quantity), 0));
  const averageRating = supplier ? round((num(supplier.reliability) + num(supplier.quality)) / 2, 1) : 0;
  return {
    perfumes: linkedPerfumes,
    totalOrders: purchases.length,
    totalSpending,
    averageOrderValue: purchases.length ? round(totalSpending / purchases.length) : 0,
    productCount: productIds.size,
    averageRating,
  };
}
function aggregateBestSellers(range = 'all') {
  return state.perfumes.map((perfume) => ({ perfume, ...perfumeStats(perfume.id, range) })).filter((item) => item.revenue || item.units);
}
function inventoryBand(perfume) {
  const percent = inventoryPercent(perfume);
  if (percent >= 100) return 'Full';
  if (percent >= 75) return 'Mostly full';
  if (percent >= 50) return 'Half full';
  if (percent >= 25) return 'Low';
  if (percent > 0) return 'Almost empty';
  return 'Empty';
}
function initials(name = '') { return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase() || 'AE'; }
const BOTTLE_PATH = 'M18.5 8 H29.5 V13.8 C29.5 15.9 30.3 17.3 31.7 19.3 L36.7 26.4 C38.8 29.3 39.9 32.1 39.9 35 V47.5 A7.5 7.5 0 0 1 32.4 55 H15.6 A7.5 7.5 0 0 1 8.1 47.5 V35 C8.1 32.1 9.2 29.3 11.3 26.4 L16.3 19.3 C17.7 17.3 18.5 15.9 18.5 13.8 Z';
function bottleVisual(perfume, large = false) {
  const cls = `bottle-visual ${large ? 'bottle-visual-large' : ''}`;
  if (!perfume) return `<div class="${cls}"></div>`;
  if (perfume.image) return `<div class="${cls}"><img src="${escapeHTML(perfume.image)}" alt="${escapeHTML(perfume.name)} bottle" loading="lazy" /></div>`;
  const percent = inventoryPercent(perfume);
  const level = clamp(percent / 100, 0, 1);
  const fillBottom = 56;
  const fillTop = 9;
  const surfaceY = fillBottom - level * (fillBottom - fillTop);
  const clipId = `bottle-clip-${perfume.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const fill = level > 0.005
    ? `<g clip-path="url(#${clipId})"><rect x="6" y="${surfaceY.toFixed(2)}" width="36" height="${(fillBottom - surfaceY + 1.5).toFixed(2)}" class="bottle-fill"/></g><line x1="9" y1="${surfaceY.toFixed(2)}" x2="39" y2="${surfaceY.toFixed(2)}" class="bottle-fill-line"/>`
    : '';
  return `<div class="${cls}"><svg viewBox="0 0 48 64" aria-hidden="true"><defs><clipPath id="${clipId}"><path d="${BOTTLE_PATH}"/></clipPath></defs><path class="bottle-glass" d="${BOTTLE_PATH}"/>${fill}<rect x="17" y="2" width="14" height="6" rx="2" class="bottle-fill"/><path d="M13.5 36 v11" stroke="var(--surface)" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/></svg></div>`;
}
function statusBadge(status) {
  const safe = String(status || 'Pending').toLowerCase();
  return `<span class="status-badge status-${safe.replace(/\s+/g, '-')}"><span></span>${escapeHTML(status || 'Pending')}</span>`;
}
function stockBadge(perfume) {
  const status = stockStatus(perfume);
  return `<span class="stock-badge stock-${status.key}"><i></i>${status.label}</span>`;
}
function emptyState({ iconName = 'box', title = 'Nothing here yet', copy = 'Create your first record to start tracking it.', action = '', actionLabel = '' }) {
  return `<div class="empty-state">${icon(iconName)}<h3>${escapeHTML(title)}</h3><p>${escapeHTML(copy)}</p>${action ? '<button class="button button-primary" data-action="' + action + '">' + icon('plus') + ' ' + escapeHTML(actionLabel) + '</button>' : ''}</div>`;
}
function toast(message, type = 'success') {
  const region = $('#toast-region');
  const toastElement = document.createElement('div');
  toastElement.className = `toast toast-${type}`;
  toastElement.innerHTML = `<span class="toast-icon">${icon(type === 'error' ? 'alert' : type === 'warning' ? 'info' : 'check')}</span><span>${escapeHTML(message)}</span><button class="toast-close" aria-label="Dismiss">${icon('x')}</button>`;
  region.append(toastElement);
  const dismiss = () => { toastElement.classList.add('is-leaving'); window.setTimeout(() => toastElement.remove(), 220); };
  $('.toast-close', toastElement).addEventListener('click', dismiss);
  window.setTimeout(dismiss, 4300);
}
function closeModal() {
  const root = $('#modal-root');
  root.innerHTML = '';
  root.classList.remove('is-open');
  document.body.classList.remove('modal-open');
}
function openModal(content, className = '') {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div><section class="modal ${className}" role="dialog" aria-modal="true">${content}</section>`;
  root.classList.add('is-open');
  document.body.classList.add('modal-open');
  const focusTarget = $('input:not([type="hidden"]), select, textarea, button', root);
  window.setTimeout(() => focusTarget?.focus(), 40);
}
function confirmAction({ title = 'Are you sure?', message = '', confirmLabel = 'Confirm', tone = 'danger', onConfirm }) {
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">Please confirm</p><h2>${escapeHTML(title)}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <div class="confirm-content"><div class="confirm-icon confirm-${tone}">${icon(tone === 'danger' ? 'alert' : 'info')}</div><p>${escapeHTML(message)}</p></div>
    <div class="modal-actions"><button class="button button-secondary" data-action="close-modal">Cancel</button><button class="button button-${tone === 'danger' ? 'danger' : 'primary'}" id="confirm-action">${escapeHTML(confirmLabel)}</button></div>
  `, 'modal-confirm');
  $('#confirm-action').addEventListener('click', () => { closeModal(); onConfirm(); });
}
function fieldError(id, message) {
  const field = document.getElementById(id);
  if (!field) return;
  field.classList.add('has-error');
  const existing = field.parentElement.querySelector('.field-error');
  if (existing) existing.remove();
  const error = document.createElement('span');
  error.className = 'field-error';
  error.textContent = message;
  field.parentElement.append(error);
}
function clearFieldErrors(form) {
  $$('[aria-invalid="true"], .has-error', form).forEach((element) => { element.removeAttribute('aria-invalid'); element.classList.remove('has-error'); });
  $$('.field-error', form).forEach((element) => element.remove());
  $('.form-error-banner', form)?.remove();
}
function showFormError(form, message) {
  $('.form-error-banner', form)?.remove();
  const banner = document.createElement('div');
  banner.className = 'form-error-banner';
  banner.innerHTML = `${icon('alert')}<span>${escapeHTML(message)}</span>`;
  form.prepend(banner);
}
function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const ROUTES = {
  dashboard: { title: `${greeting()}, welcome back`, subtitle: 'Here’s how your atelier is performing.', crumb: 'Dashboard' },
  inventory: { title: 'Perfume inventory', subtitle: 'Every millilitre, accounted for.', crumb: 'Inventory' },
  purchases: { title: 'Purchases & restocks', subtitle: 'Every bottle you’ve bought, tracked.', crumb: 'Purchases' },
  sales: { title: 'Sales ledger', subtitle: 'A clear view of every decant you’ve sold.', crumb: 'Sales' },
  analytics: { title: 'Business intelligence', subtitle: 'Turn every pour into a more informed decision.', crumb: 'Analytics' },
  suppliers: { title: 'Supplier relationships', subtitle: 'The partners behind your best bottles.', crumb: 'Suppliers' },
  expenses: { title: 'Operating expenses', subtitle: 'Keep the full cost of your craft in focus.', crumb: 'Expenses' },
  settings: { title: 'Atelier settings', subtitle: 'Set inventory thresholds and manage your data.', crumb: 'Settings' },
  perfumeDetail: { title: 'Perfume profile', subtitle: 'Inventory, movement and profitability in one place.', crumb: 'Inventory / Profile' },
};

function routeHeader() {
  const meta = ROUTES[currentRoute] || ROUTES.dashboard;
  const isDetail = currentRoute === 'perfumeDetail';
  return `<div class="page-title-wrap">${isDetail ? '<button class="back-link" data-action="back-inventory">' + icon('arrow-right', 'back-icon') + ' Inventory</button>' : '<span class="topbar-crumb">' + meta.crumb + '</span>'}<h1>${escapeHTML(meta.title)}</h1></div>`;
}

function setRoute(route, options = {}) {
  if (route === 'perfumeDetail') selectedPerfumeId = options.perfumeId;
  currentRoute = route;
  $('#sidebar').classList.remove('is-open');
  $('#mobile-scrim').classList.remove('is-visible');
  render();
  try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (error) { window.scrollTo(0, 0); }
}

function pageHeader({ eyebrow = '', title, copy = '', actions = '' }) {
  return `<section class="page-header"><div>${eyebrow ? '<p class="eyebrow">' + escapeHTML(eyebrow) + '</p>' : ''}<h2>${escapeHTML(title)}</h2>${copy ? '<p class="page-copy">' + escapeHTML(copy) + '</p>' : ''}</div>${actions ? '<div class="page-actions">' + actions + '</div>' : ''}</section>`;
}

function metricCard({ label, value, meta = '', iconName = 'chart', tooltip = '' }) {
  return `<article class="metric-card"><div class="metric-top"><span class="metric-label">${escapeHTML(label)} ${tooltip ? '<span class="info-dot" title="' + escapeHTML(tooltip) + '">' + icon('info') + '</span>' : ''}</span><span class="metric-icon">${icon(iconName)}</span></div><strong>${value}</strong>${meta ? '<span class="metric-meta">' + meta + '</span>' : ''}</article>`;
}

function rangeTabs(active, includeToday = true, action = 'set-dashboard-range') {
  const ranges = includeToday
    ? [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['3m', '3 months'], ['6m', '6 months'], ['1y', '1 year'], ['all', 'All time']]
    : [['30d', '30 days'], ['3m', '3 months'], ['6m', '6 months'], ['1y', '1 year'], ['all', 'All time']];
  return `<div class="range-tabs">${ranges.map(([value, label]) => `<button class="${active === value ? 'active' : ''}" data-action="${action}" data-range="${value}">${label}</button>`).join('')}</div>`;
}

function financialSeries(range, metric) {
  const start = rangeStart(range);
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const monthly = ['3m', '6m', '1y', 'all'].includes(range);
  let earliest = start ? new Date(start) : null;
  if (!earliest) {
    const dates = [...state.sales.map((sale) => dateTimestamp(sale.date)), ...state.expenses.map((expense) => dateTimestamp(expense.date))].filter(Boolean);
    earliest = dates.length ? new Date(Math.min(...dates)) : new Date(now.getTime() - 29 * DAY);
  }
  earliest.setHours(12, 0, 0, 0);
  const labels = [];
  if (monthly) {
    earliest = new Date(earliest.getFullYear(), earliest.getMonth(), 1, 12);
    const cursor = new Date(earliest);
    while (cursor <= now) {
      labels.push({ key: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`, label: new Intl.DateTimeFormat('en-PK', { month: 'short' }).format(cursor) });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    const cursor = new Date(earliest);
    while (cursor <= now) {
      labels.push({ key: cursor.toISOString().slice(0, 10), label: range === 'today' ? 'Today' : new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short' }).format(cursor) });
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  const series = new Map(labels.map((item) => [item.key, 0]));
  const keyFor = (date) => monthly ? String(date).slice(0, 7) : String(date).slice(0, 10);
  if (metric === 'expenses') {
    expensesInRange(range).forEach((expense) => series.set(keyFor(expense.date), round((series.get(keyFor(expense.date)) || 0) + num(expense.amount))));
  } else {
    salesInRange(range).forEach((sale) => {
      const value = metric === 'revenue' ? sale.revenue : sale.profit;
      series.set(keyFor(sale.date), round((series.get(keyFor(sale.date)) || 0) + num(value)));
    });
  }
  return labels.map((item) => ({ ...item, value: series.get(item.key) || 0 }));
}

function lineChart(range, metric, options = {}) {
  const data = financialSeries(range, metric);
  const width = 760;
  const height = options.compact ? 210 : 264;
  const pad = { top: 20, right: 14, bottom: 34, left: 52 };
  const values = data.map((item) => item.value);
  const max = Math.max(...values, 1);
  const min = Math.min(0, ...values);
  const span = Math.max(max - min, 1);
  const x = (index) => pad.left + (index / Math.max(data.length - 1, 1)) * (width - pad.left - pad.right);
  const y = (value) => pad.top + ((max - value) / span) * (height - pad.top - pad.bottom);
  const points = data.map((item, index) => [x(index), y(item.value)]);
  const line = points.map(([px, py], index) => `${index ? 'L' : 'M'} ${px.toFixed(2)} ${py.toFixed(2)}`).join(' ');
  const area = `${line} L ${x(data.length - 1).toFixed(2)} ${height - pad.bottom} L ${x(0).toFixed(2)} ${height - pad.bottom} Z`;
  const gridValues = [0, 0.5, 1].map((step) => min + span * step);
  const tone = 'mono';
  const labelStep = Math.max(1, Math.ceil(data.length / (options.compact ? 4 : 6)));
  if (!data.some((item) => item.value)) return `<div class="chart-empty"><div>${icon('chart')}</div><p>No ${metric} records in this period.</p></div>`;
  return `
    <div class="line-chart line-chart-${tone}">
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${titleCase(metric)} over time">
        <defs><linearGradient id="chart-fill-${tone}" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity=".22"/><stop offset="100%" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
        ${gridValues.map((value) => `<g><line x1="${pad.left}" x2="${width - pad.right}" y1="${y(value)}" y2="${y(value)}" class="chart-grid"/><text x="${pad.left - 9}" y="${y(value) + 4}" class="chart-axis" text-anchor="end">${currency(value, true).replace('&nbsp;', ' ')}</text></g>`).join('')}
        <path class="chart-area" d="${area}" fill="url(#chart-fill-${tone})"/><path class="chart-line" d="${line}"/>
        ${points.map(([px, py], index) => data[index].value ? `<circle class="chart-point" cx="${px}" cy="${py}" r="3.5"><title>${data[index].label}: ${moneyText(data[index].value)}</title></circle>` : '').join('')}
        ${data.map((item, index) => (index % labelStep === 0 || index === data.length - 1) ? `<text x="${x(index)}" y="${height - 10}" class="chart-axis" text-anchor="middle">${item.label}</text>` : '').join('')}
      </svg>
    </div>
  `;
}

function progressBar(perfume, slim = false) {
  const percent = inventoryPercent(perfume);
  const status = stockStatus(perfume);
  return `<div class="inventory-progress ${slim ? 'inventory-progress-slim' : ''}" title="${formatMl(remainingMl(perfume))} remaining"><div class="progress-track"><span class="progress-fill progress-${status.key}" style="width: ${Math.max(percent, percent ? 4 : 0)}%"></span></div>${slim ? '' : '<div class="progress-copy"><span>' + percentage(percent) + '</span><span>' + inventoryBand(perfume) + '</span></div>'}</div>`;
}

function render() {
  document.documentElement.dataset.theme = state.settings.theme || 'light';
  document.documentElement.style.colorScheme = state.settings.theme || 'light';
  document.body.dataset.theme = state.settings.theme || 'light';
  $('#page-heading').innerHTML = routeHeader();
  $$('.nav-item[data-route]').forEach((item) => item.classList.toggle('active', item.dataset.route === currentRoute || (currentRoute === 'perfumeDetail' && item.dataset.route === 'inventory')));
  const inventoryCount = state.perfumes.filter((perfume) => stockStatus(perfume).key !== 'healthy').length;
  $('#inventory-count').textContent = inventoryCount || '';
  $('#theme-toggle').innerHTML = icon(state.settings.theme === 'dark' ? 'sun' : 'moon');
  const page = $('#route-view');
  page.classList.remove('route-in');
  const renderers = { dashboard: renderDashboard, inventory: renderInventory, perfumeDetail: renderPerfumeDetail, purchases: renderPurchases, sales: renderSales, analytics: renderAnalytics, suppliers: renderSuppliers, expenses: renderExpenses, settings: renderSettings };
  page.innerHTML = (renderers[currentRoute] || renderDashboard)();
  requestAnimationFrame(() => page.classList.add('route-in'));
}
function renderDashboard() {
  const totals = analytics('all');
  const period = analytics(ui.dashboardRange);
  const recentSales = [...state.sales].sort((a, b) => dateTimestamp(b.date) - dateTimestamp(a.date)).slice(0, 5);
  const best = aggregateBestSellers('all');
  const bestRevenue = [...best].sort((a, b) => b.revenue - a.revenue).slice(0, 3);
  const bestProfit = [...best].sort((a, b) => b.profit - a.profit).slice(0, 3);
  const bestUnits = [...best].sort((a, b) => b.units - a.units).slice(0, 3);
  const lowStock = state.perfumes.filter((perfume) => stockStatus(perfume).key !== 'healthy');
  const actions = `<button class="button button-secondary" data-route="inventory">${icon('bottle')} Inventory</button><button class="button button-primary" data-action="open-sale-form">${icon('plus')} Record a sale</button>`;
  const metricTabs = [['revenue', 'Revenue'], ['profit', 'Profit'], ['expenses', 'Expenses']];
  const recentTable = recentSales.length ? `
    <div class="table-wrap compact-table"><table><thead><tr><th>Date</th><th>Perfume</th><th>Size</th><th>Qty</th><th>Revenue</th><th>Profit</th><th>Status</th></tr></thead><tbody>
      ${recentSales.map((sale) => {
        const perfume = getPerfume(sale.perfumeId);
        return `<tr class="click-row" data-action="open-sale-detail" data-sale-id="${sale.id}"><td>${formatShortDate(sale.date)}</td><td><div class="table-perfume">${bottleVisual(perfume)}<span><strong>${escapeHTML(perfume?.name || 'Deleted perfume')}</strong><small>${escapeHTML(perfume?.brand || '—')}</small></span></div></td><td>${sale.decantSize} ml</td><td>${sale.quantity}</td><td>${currency(sale.revenue)}</td><td class="${sale.profit >= 0 ? 'value-positive' : 'value-negative'}">${currency(sale.profit)}</td><td>${statusBadge(sale.paymentStatus)}</td></tr>`;
      }).join('')}
    </tbody></table></div>
  ` : emptyState({ iconName: 'receipt', title: 'No sales recorded', copy: 'Your latest decant sales will appear here.', action: 'open-sale-form', actionLabel: 'Record a sale' });
  return `
    ${pageHeader({ eyebrow: state.isDemo ? 'Demo atelier · data updates live' : 'Business overview', title: 'The scent of a healthy business.', copy: 'A clear daily read on sales, stock and what your pours are truly earning.', actions })}
    ${state.isDemo ? '<div class="demo-banner"><div>' + icon('sparkle') + '<span><strong>Demo data is active.</strong> Explore the complete workflow, then clear or reset it whenever you’re ready.</span></div><div><button data-route="settings">Manage data</button><button class="text-button" data-action="reset-demo">Reset demo</button></div></div>' : ''}
    <section class="metric-grid">
      ${metricCard({ label: 'Total revenue', value: currency(totals.revenue), meta: totals.salesCount ? totals.salesCount + ' recorded sales' : 'No sales yet', tone: 'blue', iconName: 'chart', tooltip: 'Selling price × quantity, before costs.' })}
      ${metricCard({ label: 'Total profit', value: currency(totals.netProfit), meta: '<span class="metric-dot ' + (totals.netProfit >= 0 ? 'positive' : 'negative') + '"></span>Net after operating expenses', tone: totals.netProfit >= 0 ? 'gold' : 'rose', iconName: 'sparkle', tooltip: 'Gross profit minus manually recorded expenses.' })}
      ${metricCard({ label: 'Total expenses', value: currency(totals.expensesTotal), meta: 'Operating costs only', tone: 'rose', iconName: 'wallet', tooltip: 'Manual expenses, separate from product costs.' })}
      ${metricCard({ label: 'Number of sales', value: fmt.format(totals.salesCount), meta: totals.units + ' decants fulfilled', tone: 'ink', iconName: 'receipt' })}
      ${metricCard({ label: 'Perfume bottles', value: fmt.format(state.perfumes.length), meta: lowStock.length ? lowStock.length + ' need attention' : 'All stock healthy', tone: 'ink', iconName: 'bottle' })}
      ${metricCard({ label: 'Inventory value', value: currency(totals.inventoryValue), meta: formatMl(state.perfumes.reduce((sum, perfume) => sum + remainingMl(perfume), 0)) + ' on hand', tone: 'violet', iconName: 'box', tooltip: 'Cost value of remaining perfume, not expected retail sales.' })}
      ${metricCard({ label: 'Avg. profit / sale', value: currency(totals.averageProfit), meta: totals.salesCount ? 'Gross profit per transaction' : 'Record a sale to calculate', tone: 'gold', iconName: 'chart' })}
      ${metricCard({ label: 'Overall margin', value: percentage(totals.profitMargin, 1), meta: totals.revenue ? currency(totals.grossProfit) + ' gross profit' : 'Based on revenue', tone: 'blue', iconName: 'sparkle', tooltip: 'Gross profit ÷ revenue.' })}
    </section>

    <section class="dashboard-main-grid">
      <article class="panel chart-panel">
        <div class="panel-heading chart-heading"><div><p class="eyebrow">Financial rhythm</p><h3>${titleCase(ui.dashboardMetric)} over time</h3><p>${currency(ui.dashboardMetric === 'revenue' ? period.revenue : ui.dashboardMetric === 'expenses' ? period.expensesTotal : period.grossProfit)} in the selected period</p></div><div class="segmented-control">${metricTabs.map(([value, label]) => `<button class="${ui.dashboardMetric === value ? 'active' : ''}" data-action="set-dashboard-metric" data-metric="${value}">${label}</button>`).join('')}</div></div>
        ${rangeTabs(ui.dashboardRange)}
        ${lineChart(ui.dashboardRange, ui.dashboardMetric)}
      </article>
      <article class="panel financial-panel">
        <div class="panel-heading"><div><p class="eyebrow">Profit clarity</p><h3>Where the money goes</h3></div><span class="tooltip-mark" title="A financial bridge from sales to net profit.">${icon('info')}</span></div>
        <div class="financial-bridge">
          <div><span>Revenue</span><strong>${currency(totals.revenue)}</strong></div>
          <div class="bridge-line"><i></i><span>− Product costs</span><strong>${currency(totals.cogs)}</strong></div>
          <div class="financial-result"><span>Gross profit</span><strong>${currency(totals.grossProfit)}</strong></div>
          <div class="bridge-line"><i></i><span>− Expenses</span><strong>${currency(totals.expensesTotal)}</strong></div>
          <div class="financial-result net"><span>Net profit</span><strong>${currency(totals.netProfit)}</strong></div>
        </div>
        <button class="panel-link" data-route="analytics">Explore analytics ${icon('arrow-right')}</button>
      </article>
    </section>

    <section class="dashboard-bottom-grid">
      <article class="panel sales-preview-panel"><div class="panel-heading"><div><p class="eyebrow">Latest pours</p><h3>Recent sales</h3></div><button class="panel-link" data-route="sales">View all sales ${icon('arrow-right')}</button></div>${recentTable}</article>
      <article class="panel stock-alert-panel">
        <div class="panel-heading"><div><p class="eyebrow">Bottle watch</p><h3>Inventory alerts</h3></div><button class="panel-link" data-route="inventory">See all ${icon('arrow-right')}</button></div>
        <div class="alert-legend"><span><i class="legend-healthy"></i>Healthy</span><span><i class="legend-low"></i>Running low</span><span><i class="legend-critical"></i>Almost empty</span></div>
        <div class="stock-alert-list">${lowStock.length ? lowStock.sort((a, b) => inventoryPercent(a) - inventoryPercent(b)).slice(0, 4).map((perfume) => `<button class="stock-alert-item" data-action="open-perfume" data-perfume-id="${perfume.id}">${bottleVisual(perfume)}<span class="stock-alert-copy"><strong>${escapeHTML(perfume.name)}</strong><small>${formatMl(remainingMl(perfume))} remaining</small></span><span class="stock-percent">${percentage(inventoryPercent(perfume))}</span>${progressBar(perfume, true)}</button>`).join('') : '<div class="healthy-empty">' + icon('check') + '<span>Every bottle is above your alert threshold.</span></div>'}</div>
      </article>
    </section>

    <section class="best-sellers-section"><div class="section-heading"><div><p class="eyebrow">Top-performing scents</p><h3>Best sellers</h3></div><p>Based on your complete sales ledger</p></div><div class="best-seller-grid">${bestSellerColumn('By revenue', 'Revenue generated', bestRevenue, 'revenue')}${bestSellerColumn('By profit', 'Gross profit generated', bestProfit, 'profit')}${bestSellerColumn('By units', 'Decants sold', bestUnits, 'units')}</div></section>
  `;
}

function bestSellerColumn(title, copy, items, key) {
  return `<article class="best-seller-card"><div class="best-seller-heading"><div><h4>${title}</h4><p>${copy}</p></div><span>${icon(key === 'units' ? 'receipt' : key === 'profit' ? 'sparkle' : 'chart')}</span></div><div class="best-seller-list">${items.length ? items.map((item, index) => `<button data-action="open-perfume" data-perfume-id="${item.perfume.id}"><b>0${index + 1}</b>${bottleVisual(item.perfume)}<span><strong>${escapeHTML(item.perfume.name)}</strong><small>${escapeHTML(item.perfume.brand)}</small></span><em>${key === 'units' ? item.units + ' units' : currency(item[key])}</em></button>`).join('') : '<p class="subtle-empty">Sales will surface your best sellers here.</p>'}</div></article>`;
}
function inventoryCard(perfume) {
  const supplier = getSupplier(perfume.supplierId);
  const percent = inventoryPercent(perfume);
  return `
    <article class="inventory-card" data-perfume-id="${perfume.id}">
      <button class="inventory-card-main" data-action="open-perfume" data-perfume-id="${perfume.id}">
        <div class="inventory-card-top">${bottleVisual(perfume)}<div class="inventory-card-status">${stockBadge(perfume)}<span>${formatMl(remainingMl(perfume))}</span></div></div>
        <div class="inventory-card-name"><span>${escapeHTML(perfume.brand)}</span><h3>${escapeHTML(perfume.name)}</h3></div>
        ${progressBar(perfume)}
      </button>
      <div class="inventory-card-meta"><span title="${purchaseCount(perfume)} bottle${purchaseCount(perfume) === 1 ? '' : 's'} · ${formatMl(capacityMl(perfume))} total">${formatMl(capacityMl(perfume))} · ${purchaseCount(perfume)} bottle${purchaseCount(perfume) === 1 ? '' : 's'}</span><span>${currency(costPerMl(perfume))}/ml</span></div>
      <div class="inventory-card-footer"><span title="${escapeHTML(supplier?.name || 'No supplier linked')}">${icon('users')} ${escapeHTML(supplier?.name || 'No supplier')}</span><button class="icon-button icon-button-small" data-action="open-stock-adjust" data-perfume-id="${perfume.id}" title="Adjust remaining amount">${icon('edit')}</button></div>
    </article>
  `;
}

function renderInventory() {
  const query = ui.inventorySearch.trim().toLowerCase();
  const filtered = state.perfumes.filter((perfume) => {
    const haystack = `${perfume.name} ${perfume.brand} ${getSupplier(perfume.supplierId)?.name || ''}`.toLowerCase();
    const status = stockStatus(perfume).key;
    return (!query || haystack.includes(query)) && (ui.inventoryStockFilter === 'all' || status === ui.inventoryStockFilter);
  }).sort((a, b) => {
    const statusWeight = { critical: 0, low: 1, healthy: 2 };
    return statusWeight[stockStatus(a).key] - statusWeight[stockStatus(b).key] || a.name.localeCompare(b.name);
  });
  const healthy = state.perfumes.filter((perfume) => stockStatus(perfume).key === 'healthy').length;
  const low = state.perfumes.filter((perfume) => stockStatus(perfume).key === 'low').length;
  const critical = state.perfumes.filter((perfume) => stockStatus(perfume).key === 'critical').length;
  return `
    ${pageHeader({ eyebrow: 'Stock room', title: 'Every bottle has a story.', copy: 'Track the exact amount left, the supplier behind it, and every decant that leaves it.', actions: '<button class="button button-primary" data-action="open-perfume-form">' + icon('plus') + ' Add perfume</button>' })}
    <section class="inventory-summary-strip">
      <button class="inventory-summary-item ${ui.inventoryStockFilter === 'all' ? 'active' : ''}" data-action="set-stock-filter" data-filter="all"><span>All bottles</span><strong>${state.perfumes.length}</strong></button>
      <button class="inventory-summary-item healthy ${ui.inventoryStockFilter === 'healthy' ? 'active' : ''}" data-action="set-stock-filter" data-filter="healthy"><span><i></i>Healthy</span><strong>${healthy}</strong></button>
      <button class="inventory-summary-item low ${ui.inventoryStockFilter === 'low' ? 'active' : ''}" data-action="set-stock-filter" data-filter="low"><span><i></i>Running low</span><strong>${low}</strong></button>
      <button class="inventory-summary-item critical ${ui.inventoryStockFilter === 'critical' ? 'active' : ''}" data-action="set-stock-filter" data-filter="critical"><span><i></i>Almost empty</span><strong>${critical}</strong></button>
      <div class="inventory-value-strip"><span>Current stock value</span><strong>${currency(analytics().inventoryValue)}</strong></div>
    </section>
    <section class="toolbar inventory-toolbar"><label class="search-field">${icon('search')}<input type="search" data-input="inventory-search" value="${escapeHTML(ui.inventorySearch)}" placeholder="Search perfume, brand or supplier…" /><kbd>⌘ K</kbd></label><div class="toolbar-note">${filtered.length} of ${state.perfumes.length} bottles</div></section>
    <section class="inventory-grid">${filtered.length ? filtered.map(inventoryCard).join('') : emptyState({ iconName: 'bottle', title: 'No perfumes found', copy: query ? 'Try a different search or clear the stock filter.' : 'Your first bottle will become the start of your inventory.', action: 'open-perfume-form', actionLabel: 'Add a perfume' })}</section>
    <section class="inventory-guide"><div class="guide-icon">${icon('info')}</div><div><h3>How remaining levels work</h3><p>Enter either millilitres or percentage when adding or adjusting a bottle. They stay in sync. Sales automatically deduct their decant size × quantity, and are never allowed to push stock below zero.</p></div><button data-action="open-perfume-form">Add a bottle ${icon('arrow-right')}</button></section>
  `;
}

function inventoryHistory(perfume) {
  const list = purchasesFor(perfume.id);
  const purchases = list.map((p, index) => ({
    date: p.date || perfume.purchaseDate,
    type: 'purchase',
    label: index === 0 ? 'Purchased bottle' : (num(p.quantity) > 1 ? `Restocked ${num(p.quantity)} bottles` : 'Restocked bottle'),
    amount: purchaseInitialMl(p),
    note: `${num(p.bottleSize)}ml × ${num(p.quantity)}${p.supplierId ? ' · ' + escapeHTML(getSupplier(p.supplierId)?.name || 'supplier') : ''}`,
  }));
  const adjustments = state.adjustments.filter((item) => item.perfumeId === perfume.id).map((item) => ({ ...item, type: 'adjustment', label: 'Inventory adjusted' }));
  const sales = salesForPerfume(perfume.id).map((sale) => ({ ...sale, type: 'sale', label: 'Decant sale', amount: -saleMl(sale), note: `${sale.decantSize}ml × ${sale.quantity} · ${escapeHTML(sale.customerRef || 'No reference')}` }));
  return [...purchases, ...adjustments, ...sales].sort((a, b) => dateTimestamp(b.date) - dateTimestamp(a.date));
}

function renderPerfumeDetail() {
  const perfume = getPerfume(selectedPerfumeId);
  if (!perfume) {
    return `<div class="not-found">${icon('bottle')}<h2>Bottle not found</h2><p>It may have been deleted or imported from a different data set.</p><button class="button button-primary" data-action="back-inventory">Back to inventory</button></div>`;
  }
  const stats = perfumeStats(perfume.id);
  const supplier = getSupplier(perfume.supplierId);
  const history = inventoryHistory(perfume);
  const saleRows = stats.sales.sort((a, b) => dateTimestamp(b.date) - dateTimestamp(a.date)).map((sale) => `<tr data-action="open-sale-detail" data-sale-id="${sale.id}" class="click-row"><td>${formatDate(sale.date)}</td><td>${sale.decantSize} ml × ${sale.quantity}</td><td>${currency(sale.revenue)}</td><td class="${sale.profit >= 0 ? 'value-positive' : 'value-negative'}">${currency(sale.profit)}</td><td>${statusBadge(sale.paymentStatus)}</td></tr>`).join('');
  return `
    <section class="perfume-hero panel">
      <div class="perfume-hero-visual">${bottleVisual(perfume, true)}</div>
      <div class="perfume-hero-copy"><p class="eyebrow">${escapeHTML(perfume.brand)}</p><h2>${escapeHTML(perfume.name)}</h2><p>${escapeHTML(perfume.notes || 'No bottle notes yet.')}</p><div class="perfume-tags"><span>${formatMl(capacityMl(perfume))} total · ${purchaseCount(perfume)} bottle${purchaseCount(perfume) === 1 ? '' : 's'}</span>${stockBadge(perfume)}${supplier ? '<button data-action="open-supplier-detail" data-supplier-id="' + supplier.id + '">' + icon('users') + escapeHTML(supplier.name) + '</button>' : '<span>No supplier linked</span>'}</div></div>
      <div class="perfume-hero-actions"><button class="button button-secondary" data-action="open-perfume-edit" data-perfume-id="${perfume.id}">${icon('edit')} Edit bottle</button><button class="button button-primary" data-action="open-sale-form" data-perfume-id="${perfume.id}">${icon('plus')} Add sale</button></div>
    </section>

    <section class="perfume-detail-grid">
      <article class="panel bottle-level-panel">
        <div class="panel-heading"><div><p class="eyebrow">Live inventory</p><h3>Bottle level</h3></div><button class="panel-link" data-action="open-stock-adjust" data-perfume-id="${perfume.id}">Adjust ${icon('edit')}</button></div>
        <div class="big-level"><strong>${percentage(inventoryPercent(perfume), 1)}</strong><span>${formatMl(remainingMl(perfume))} of ${formatMl(capacityMl(perfume))} capacity</span></div>
        ${progressBar(perfume)}
        <div class="level-metrics"><div><span>Cost per ml (avg)</span><strong>${currency(costPerMl(perfume))}</strong></div><div><span>Stock invested</span><strong>${currency(totalStockSpent(perfume.id))}</strong></div><div><span>Remaining value</span><strong>${currency(remainingMl(perfume) * costPerMl(perfume))}</strong></div></div>
      </article>
      <article class="panel perfume-performance-panel">
        <div class="panel-heading"><div><p class="eyebrow">Sales performance</p><h3>What this scent has earned</h3></div></div>
        <div class="performance-stat-grid"><div><span>Amount sold</span><strong>${formatMl(stats.ml)}</strong></div><div><span>Decants sold</span><strong>${stats.units}</strong></div><div><span>Revenue</span><strong>${currency(stats.revenue)}</strong></div><div><span>Profit</span><strong class="value-positive">${currency(stats.profit)}</strong></div><div><span>Avg. sale price</span><strong>${currency(stats.averageSalePrice)}</strong></div><div><span>Gross margin</span><strong>${percentage(stats.margin, 1)}</strong></div></div>
      </article>
    </section>

    <section class="detail-lower-grid">
      <article class="panel history-panel">
        <div class="panel-heading"><div><p class="eyebrow">Traceability</p><h3>Inventory history</h3></div><span class="muted-label">${history.length} events</span></div>
        <div class="movement-list">${history.map((event, index) => {
          const isSale = event.type === 'sale';
          const isAdjustment = event.type === 'adjustment';
          const movement = isSale ? -saleMl(event) : num(event.amount);
          return `<div class="movement-item"><div class="movement-rail">${icon(isSale ? 'receipt' : isAdjustment ? 'edit' : 'bottle')}${index < history.length - 1 ? '<i></i>' : ''}</div><div class="movement-copy"><strong>${event.label}</strong><span>${event.note || (isAdjustment ? 'Manual stock adjustment' : 'Added to inventory')}</span><small>${formatDate(event.date)}</small></div><em class="${movement < 0 ? 'movement-out' : 'movement-in'}">${movement > 0 ? '+' : ''}${formatMl(movement)}</em></div>`;
        }).join('')}</div>
      </article>
      <article class="panel supplier-detail-card">
        <div class="panel-heading"><div><p class="eyebrow">Source</p><h3>Supplier relationship</h3></div><button class="panel-link" data-action="open-purchase-form" data-perfume-id="${perfume.id}">Add restock ${icon('plus')}</button></div>
        ${supplier ? (() => {
          const supplierData = supplierStats(supplier.id);
          return `<div class="supplier-profile-mini"><div class="supplier-avatar">${initials(supplier.name)}</div><div><strong>${escapeHTML(supplier.name)}</strong><span>${escapeHTML(supplier.platform || 'Independent')}</span></div><button class="icon-button" data-action="open-supplier-detail" data-supplier-id="${supplier.id}">${icon('arrow-right')}</button></div><div class="supplier-mini-stats"><div><span>Products</span><strong>${supplierData.productCount}</strong></div><div><span>Avg. rating</span><strong>★ ${supplierData.averageRating}</strong></div><div><span>Spent</span><strong>${currency(supplierData.totalSpending)}</strong></div></div><button class="panel-link" data-action="open-supplier-detail" data-supplier-id="${supplier.id}">View supplier profile ${icon('arrow-right')}</button>`;
        })() : '<div class="empty-inline">No supplier is linked to this bottle. Edit it to add one.</div>'}
      </article>
    </section>

    <section class="panel purchase-batches-panel">
      <div class="panel-heading"><div><p class="eyebrow">Stock &amp; restocks</p><h3>Bottle batches</h3><p>Every purchase adds to this perfume's available inventory.</p></div><button class="button button-secondary button-small" data-action="open-purchase-form" data-perfume-id="${perfume.id}">${icon('plus')} Add restock</button></div>
      ${(() => {
        const batches = [...purchasesFor(perfume.id)].sort((a, b) => dateTimestamp(b.date) - dateTimestamp(a.date) || num(b.createdAt) - num(a.createdAt));
        if (!batches.length) return emptyState({ iconName: 'box', title: 'No purchases recorded', copy: 'Record a purchase to add stock to this perfume.', action: 'open-purchase-form', actionLabel: 'Record a purchase' });
        return `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Batch</th><th>Remaining at receipt</th><th>Unit cost</th><th>Total</th><th>Supplier</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${batches.map((batch) => {
          const batchSupplier = getSupplier(batch.supplierId);
          return `<tr class="click-row" data-action="open-purchase-edit" data-purchase-id="${batch.id}"><td>${formatDate(batch.date)}</td><td>${num(batch.bottleSize)} ml × ${num(batch.quantity)}</td><td>${formatMl(batch.initialRemainingMl ?? batch.bottleSize)} each</td><td>${currency(batch.purchasePrice)}</td><td>${currency(round(num(batch.purchasePrice) * num(batch.quantity)))}</td><td>${escapeHTML(batchSupplier?.name || '—')}</td><td><button class="row-menu-button" data-action="open-purchase-edit" data-purchase-id="${batch.id}" aria-label="Edit purchase">${icon('more')}</button></td></tr>`;
        }).join('')}</tbody></table></div>`;
      })()}
    </section>

    <section class="panel perfume-sales-history"><div class="panel-heading"><div><p class="eyebrow">Ledger</p><h3>Sales history</h3></div><button class="panel-link" data-action="open-sale-form" data-perfume-id="${perfume.id}">Record sale ${icon('arrow-right')}</button></div>${saleRows ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Decant</th><th>Revenue</th><th>Profit</th><th>Status</th></tr></thead><tbody>' + saleRows + '</tbody></table></div>' : emptyState({ iconName: 'receipt', title: 'No decants sold yet', copy: 'Record a sale to see performance and bottle movement.', action: 'open-sale-form', actionLabel: 'Record a sale' })}</section>
  `;
}
function filteredSales() {
  const query = (ui.salesSearch || '').trim().toLowerCase();
  const filtered = state.sales.filter((sale) => {
    const perfume = getPerfume(sale.perfumeId);
    const haystack = `${perfume?.name || ''} ${perfume?.brand || ''} ${sale.customerRef || ''} ${sale.paymentStatus || ''}`.toLowerCase();
    const matchesQuery = !query || haystack.includes(query);
    const matchesPerfume = !ui.salesPerfume || ui.salesPerfume === 'all' || sale.perfumeId === ui.salesPerfume;
    const matchesStatus = !ui.salesStatus || ui.salesStatus === 'all' || sale.paymentStatus === ui.salesStatus;
    const matchesProfit = !ui.salesProfit || ui.salesProfit === 'all' || (ui.salesProfit === 'profit' ? num(sale.profit) >= 0 : num(sale.profit) < 0);
    const matchesStart = !ui.salesDateFrom || dateTimestamp(sale.date) >= dateTimestamp(ui.salesDateFrom);
    const matchesEnd = !ui.salesDateTo || dateTimestamp(sale.date) <= dateTimestamp(ui.salesDateTo);
    return matchesQuery && matchesPerfume && matchesStatus && matchesProfit && matchesStart && matchesEnd;
  });
  const [sortKey, sortDirection] = (ui.salesSort || 'date-desc').split('-');
  const dir = sortDirection === 'asc' ? 1 : -1;
  return filtered.sort((a, b) => {
    const aPerfume = getPerfume(a.perfumeId)?.name || '';
    const bPerfume = getPerfume(b.perfumeId)?.name || '';
    if (sortKey === 'profit') return (num(a.profit) - num(b.profit)) * dir;
    if (sortKey === 'revenue') return (num(a.revenue) - num(b.revenue)) * dir;
    if (sortKey === 'perfume') return aPerfume.localeCompare(bPerfume) * dir;
    return (dateTimestamp(a.date) - dateTimestamp(b.date)) * dir;
  });
}

function renderSales() {
  const sales = filteredSales();
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(sales.length / pageSize));
  ui.salesPage = clamp(num(ui.salesPage, 1), 1, pageCount);
  const pageSales = sales.slice((ui.salesPage - 1) * pageSize, ui.salesPage * pageSize);
  const totals = {
    revenue: sales.reduce((sum, sale) => sum + num(sale.revenue), 0),
    profit: sales.reduce((sum, sale) => sum + num(sale.profit), 0),
    quantity: sales.reduce((sum, sale) => sum + num(sale.quantity), 0),
  };
  const perfumeOptions = state.perfumes.map((perfume) => `<option value="${perfume.id}" ${ui.salesPerfume === perfume.id ? 'selected' : ''}>${escapeHTML(perfume.brand)} · ${escapeHTML(perfume.name)}</option>`).join('');
  const table = pageSales.length ? `
    <div class="table-wrap sales-table-wrap"><table class="sales-table">
      <thead><tr><th>Date</th><th>Perfume</th><th>Decant size</th><th>Qty</th><th>Revenue</th><th>Cost</th><th>Profit</th><th>Margin</th><th>Payment</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${pageSales.map((sale) => {
        const perfume = getPerfume(sale.perfumeId);
        return `<tr class="click-row" data-action="open-sale-detail" data-sale-id="${sale.id}"><td><span class="date-cell">${formatDate(sale.date)}<small>${escapeHTML(sale.customerRef || 'No reference')}</small></span></td><td><div class="table-perfume">${bottleVisual(perfume)}<span><strong>${escapeHTML(perfume?.name || 'Deleted perfume')}</strong><small>${escapeHTML(perfume?.brand || '—')}</small></span></div></td><td>${sale.decantSize} ml</td><td>${sale.quantity}</td><td>${currency(sale.revenue)}</td><td>${currency(sale.totalCost)}</td><td class="${sale.profit >= 0 ? 'value-positive' : 'value-negative'}">${currency(sale.profit)}</td><td><span class="margin-value ${sale.margin >= 25 ? 'good' : sale.margin >= 0 ? 'okay' : 'bad'}">${percentage(sale.margin, 1)}</span></td><td>${statusBadge(sale.paymentStatus)}</td><td><button class="row-menu-button" data-action="open-sale-detail" data-sale-id="${sale.id}" aria-label="View sale details">${icon('more')}</button></td></tr>`;
      }).join('')}</tbody>
    </table></div>
  ` : emptyState({ iconName: 'receipt', title: 'No matching sales', copy: state.sales.length ? 'Adjust your filters to find the sale you need.' : 'Your recorded decant sales will build a complete ledger here.', action: 'open-sale-form', actionLabel: 'Record your first sale' });
  const pagination = pageSales.length ? `<div class="pagination"><span>Showing ${(ui.salesPage - 1) * pageSize + 1}–${Math.min(ui.salesPage * pageSize, sales.length)} of ${sales.length}</span><div><button class="icon-button icon-button-small" data-action="sales-page" data-page="${ui.salesPage - 1}" ${ui.salesPage === 1 ? 'disabled' : ''} aria-label="Previous page">${icon('arrow-right', 'flip-x')}</button><span class="page-number">${ui.salesPage} / ${pageCount}</span><button class="icon-button icon-button-small" data-action="sales-page" data-page="${ui.salesPage + 1}" ${ui.salesPage === pageCount ? 'disabled' : ''} aria-label="Next page">${icon('arrow-right')}</button></div></div>` : '';
  return `
    ${pageHeader({ eyebrow: 'Sales tracking', title: 'Every decant, beautifully accounted for.', copy: 'Search, review and refine the transactions that power your business.', actions: '<button class="button button-primary" data-action="open-sale-form">' + icon('plus') + ' Record a sale</button>' })}
    <section class="sales-stat-strip"><div><span>Visible revenue</span><strong>${currency(totals.revenue)}</strong></div><div><span>Visible profit</span><strong class="value-positive">${currency(totals.profit)}</strong></div><div><span>Decants</span><strong>${totals.quantity}</strong></div><div><span>Transactions</span><strong>${sales.length}</strong></div></section>
    <section class="filter-panel">
      <div class="filter-main-row"><label class="search-field search-field-wide">${icon('search')}<input type="search" data-input="sales-search" value="${escapeHTML(ui.salesSearch || '')}" placeholder="Search perfume, customer or order reference…" /></label><label class="select-field"><span>Sort by</span><select data-input="sales-sort"><option value="date-desc" ${ui.salesSort === 'date-desc' ? 'selected' : ''}>Newest first</option><option value="date-asc" ${ui.salesSort === 'date-asc' ? 'selected' : ''}>Oldest first</option><option value="profit-desc" ${ui.salesSort === 'profit-desc' ? 'selected' : ''}>Highest profit</option><option value="profit-asc" ${ui.salesSort === 'profit-asc' ? 'selected' : ''}>Lowest profit</option><option value="revenue-desc" ${ui.salesSort === 'revenue-desc' ? 'selected' : ''}>Highest revenue</option><option value="perfume-asc" ${ui.salesSort === 'perfume-asc' ? 'selected' : ''}>Perfume A–Z</option></select></label></div>
      <div class="filter-row"><label class="select-field"><span>Perfume</span><select data-input="sales-perfume"><option value="all">All perfumes</option>${perfumeOptions}</select></label><label class="select-field"><span>Payment</span><select data-input="sales-status"><option value="all">All statuses</option><option value="Paid" ${ui.salesStatus === 'Paid' ? 'selected' : ''}>Paid</option><option value="Pending" ${ui.salesStatus === 'Pending' ? 'selected' : ''}>Pending</option><option value="Partial" ${ui.salesStatus === 'Partial' ? 'selected' : ''}>Partial</option><option value="Unpaid" ${ui.salesStatus === 'Unpaid' ? 'selected' : ''}>Unpaid</option></select></label><label class="select-field"><span>Profit</span><select data-input="sales-profit"><option value="all">Any profit</option><option value="profit" ${ui.salesProfit === 'profit' ? 'selected' : ''}>Profitable</option><option value="loss" ${ui.salesProfit === 'loss' ? 'selected' : ''}>Negative profit</option></select></label><label class="date-filter"><span>From</span><input type="date" data-input="sales-date-from" value="${ui.salesDateFrom || ''}" /></label><label class="date-filter"><span>To</span><input type="date" data-input="sales-date-to" value="${ui.salesDateTo || ''}" /></label><button class="button button-quiet" data-action="clear-sales-filters">Clear filters</button></div>
    </section>
    <section class="panel sales-ledger-panel"><div class="panel-heading"><div><p class="eyebrow">Transaction ledger</p><h3>${sales.length ? sales.length + ' sale' + (sales.length === 1 ? '' : 's') : 'No sales'} <span class="muted-label">All calculations update automatically</span></h3></div><button class="button button-secondary button-small" data-action="export-sales-csv">${icon('download')} Export CSV</button></div>${table}${pagination}</section>
  `;
}
function monthlyRevenueSeries(range = 'all') {
  const data = new Map();
  salesInRange(range).forEach((sale) => {
    const key = String(sale.date).slice(0, 7);
    data.set(key, round((data.get(key) || 0) + num(sale.revenue)));
  });
  return [...data.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => ({
    key,
    label: formatMonth(`${key}-01`),
    value,
  }));
}

function horizontalBars(items, { valueKey = 'value', labelKey = 'label', color = 'gold', suffix = '', empty = 'No data in this period.' } = {}) {
  const highest = Math.max(...items.map((item) => num(item[valueKey])), 1);
  return items.length ? `<div class="horizontal-bars">${items.map((item, index) => `<div class="horizontal-bar"><div class="horizontal-bar-label"><span><b>0${index + 1}</b>${escapeHTML(item[labelKey])}</span><strong>${item.formatted || (valueKey === 'margin' ? percentage(item[valueKey], 1) : valueKey === 'units' ? item[valueKey] + suffix : currency(item[valueKey]))}</strong></div><div class="horizontal-track"><i class="horizontal-fill" style="width: ${Math.max(4, (num(item[valueKey]) / highest) * 100)}%; opacity: ${Math.max(0.35, 1 - index * 0.16)}"></i></div></div>`).join('')}</div>` : `<p class="subtle-empty">${escapeHTML(empty)}</p>`;
}

function monthlyBars(data) {
  const highest = Math.max(...data.map((item) => item.value), 1);
  return data.length ? `<div class="monthly-bars">${data.map((item) => `<div class="monthly-bar"><span class="monthly-value">${currency(item.value, true)}</span><div class="monthly-track"><i style="height: ${Math.max(4, (item.value / highest) * 100)}%"></i></div><small>${escapeHTML(item.label)}</small></div>`).join('')}</div>` : `<p class="subtle-empty">Record sales to see revenue by month.</p>`;
}

function renderAnalytics() {
  const data = analytics(ui.analyticsRange);
  const ranked = aggregateBestSellers(ui.analyticsRange);
  const revenueRanked = [...ranked].sort((a, b) => b.revenue - a.revenue).map((item) => ({ label: `${item.perfume.name} · ${item.perfume.brand}`, value: item.revenue })).slice(0, 5);
  const profitRanked = [...ranked].sort((a, b) => b.profit - a.profit).map((item) => ({ label: item.perfume.name, value: item.profit })).slice(0, 5);
  const marginRanked = [...ranked].filter((item) => item.revenue > 0).sort((a, b) => b.margin - a.margin).map((item) => ({ label: item.perfume.name, margin: item.margin, formatted: percentage(item.margin, 1) })).slice(0, 5);
  const usedRanked = [...ranked].sort((a, b) => b.ml - a.ml).map((item) => ({ label: item.perfume.name, value: item.ml, formatted: formatMl(item.ml) })).slice(0, 5);
  const lowStock = state.perfumes.filter((perfume) => stockStatus(perfume).key === 'low');
  const criticalStock = state.perfumes.filter((perfume) => stockStatus(perfume).key === 'critical');
  const decantSizes = new Map();
  data.sales.forEach((sale) => decantSizes.set(sale.decantSize, (decantSizes.get(sale.decantSize) || 0) + num(sale.quantity)));
  const popularSize = [...decantSizes.entries()].sort((a, b) => b[1] - a[1])[0];
  const topSeller = [...ranked].sort((a, b) => b.units - a.units)[0];
  const monthly = monthlyRevenueSeries(ui.analyticsRange).slice(-7);
  return `
    ${pageHeader({ eyebrow: 'Analytics', title: 'Read the business beneath the bottle.', copy: 'Every graphic is calculated from your stored sales, costs, expenses and remaining stock.', actions: '<button class="button button-secondary" data-action="export-sales-csv">' + icon('download') + ' Export sales</button>' })}
    <section class="analytics-range-row"><div><span class="range-label">Analysis window</span>${rangeTabs(ui.analyticsRange, false, 'set-analytics-range')}</div><p>${ui.analyticsRange === 'all' ? 'All recorded data' : 'Selected reporting period'}</p></section>

    <section class="analytics-kpi-grid">
      ${metricCard({ label: 'Revenue', value: currency(data.revenue), meta: data.salesCount + ' transactions', tone: 'blue', iconName: 'chart' })}
      ${metricCard({ label: 'Gross profit', value: currency(data.grossProfit), meta: percentage(data.profitMargin, 1) + ' gross margin', tone: 'gold', iconName: 'sparkle' })}
      ${metricCard({ label: 'Net profit', value: currency(data.netProfit), meta: currency(data.expensesTotal) + ' expenses', tone: data.netProfit >= 0 ? 'gold' : 'rose', iconName: 'wallet' })}
      ${metricCard({ label: 'Avg. order value', value: currency(data.averageOrderValue), meta: data.units + ' decants sold', tone: 'ink', iconName: 'receipt' })}
    </section>

    <section class="analytics-section"><div class="section-heading"><div><p class="eyebrow">Revenue analytics</p><h3>What customers are buying</h3></div><span>${currency(data.revenue)} total revenue</span></div>
      <div class="analytics-two-grid"><article class="panel chart-panel"><div class="panel-heading"><div><h3>Revenue over time</h3><p>Sales revenue by date</p></div></div>${lineChart(ui.analyticsRange, 'revenue', { compact: true })}</article><article class="panel"><div class="panel-heading"><div><h3>Revenue by perfume</h3><p>Top 5 by revenue</p></div></div>${horizontalBars(revenueRanked, { color: 'blue', empty: 'No revenue in this period.' })}</article></div>
      <article class="panel monthly-panel"><div class="panel-heading"><div><h3>Revenue by month</h3><p>Monthly sales totals in the selected period</p></div></div>${monthlyBars(monthly)}</article>
    </section>

    <section class="analytics-section"><div class="section-heading"><div><p class="eyebrow">Profit analytics</p><h3>What your craft is earning</h3></div><span>${currency(data.grossProfit)} gross profit</span></div>
      <div class="analytics-three-grid"><article class="panel chart-panel"><div class="panel-heading"><div><h3>Profit over time</h3><p>Revenue after decant-level costs</p></div></div>${lineChart(ui.analyticsRange, 'profit', { compact: true })}</article><article class="panel"><div class="panel-heading"><div><h3>Profit by perfume</h3><p>Highest gross contribution</p></div></div>${horizontalBars(profitRanked, { color: 'gold', empty: 'No profit data in this period.' })}</article><article class="panel"><div class="panel-heading"><div><h3>Margin by perfume</h3><p>Gross profit divided by revenue</p></div></div>${horizontalBars(marginRanked, { valueKey: 'margin', color: 'violet', empty: 'No margins to compare.' })}</article></div>
      <div class="analytics-callout"><div class="callout-icon">${icon('sparkle')}</div><div><span>Average profit per sale</span><strong>${currency(data.averageProfit)}</strong></div><p>Gross profit is sales revenue after perfume, bottle, packaging, shipping and other per-sale costs. Operating expenses are then shown separately in net profit.</p></div>
    </section>

    <section class="analytics-section"><div class="section-heading"><div><p class="eyebrow">Inventory analytics</p><h3>Where your stock is going</h3></div><span>${currency(data.inventoryValue)} remaining value</span></div>
      <div class="analytics-three-grid"><article class="panel inventory-value-card"><div class="panel-heading"><div><h3>Current inventory value</h3><p>Remaining perfume at purchase cost</p></div></div><strong>${currency(data.inventoryValue)}</strong><span>${formatMl(state.perfumes.reduce((sum, perfume) => sum + remainingMl(perfume), 0))} remaining across ${state.perfumes.length} bottles</span><button class="panel-link" data-route="inventory">Open inventory ${icon('arrow-right')}</button></article><article class="panel"><div class="panel-heading"><div><h3>Most-used perfumes</h3><p>Millilitres used in sales</p></div></div>${horizontalBars(usedRanked, { color: 'rose', empty: 'No decants sold in this period.' })}</article><article class="panel alert-analytics-card"><div class="panel-heading"><div><h3>Stock to watch</h3><p>Using your custom alert thresholds</p></div></div><div class="stock-watch-analytics"><div><i class="legend-low"></i><span>Running low</span><strong>${lowStock.length}</strong></div><div><i class="legend-critical"></i><span>Nearly empty / empty</span><strong>${criticalStock.length}</strong></div></div><div class="mini-stock-list">${[...criticalStock, ...lowStock].slice(0, 3).map((perfume) => `<button data-action="open-perfume" data-perfume-id="${perfume.id}">${bottleVisual(perfume)}<span>${escapeHTML(perfume.name)}</span><em>${percentage(inventoryPercent(perfume))}</em></button>`).join('') || '<p class="subtle-empty">All bottles are in healthy territory.</p>'}</div></article></div>
    </section>

    <section class="analytics-section"><div class="section-heading"><div><p class="eyebrow">Sales analytics</p><h3>How your customers purchase</h3></div><span>${data.salesCount} transactions</span></div>
      <div class="sales-insight-grid"><article class="insight-card"><span class="insight-icon">${icon('receipt')}</span><span>Average order value</span><strong>${currency(data.averageOrderValue)}</strong><small>Across ${data.salesCount} transactions</small></article><article class="insight-card"><span class="insight-icon">${icon('bottle')}</span><span>Most popular size</span><strong>${popularSize ? popularSize[0] + ' ml' : '—'}</strong><small>${popularSize ? popularSize[1] + ' units sold' : 'Record sales to learn this'}</small></article><article class="insight-card"><span class="insight-icon">${icon('sparkle')}</span><span>Best-selling perfume</span><strong>${escapeHTML(topSeller?.perfume.name || '—')}</strong><small>${topSeller ? topSeller.units + ' units sold' : 'Record sales to learn this'}</small></article><article class="insight-card"><span class="insight-icon">${icon('chart')}</span><span>Sales volume</span><strong>${data.units}</strong><small>Decants delivered in this period</small></article></div>
    </section>
  `;
}

/* ==========================================================================
   Form helpers
   ========================================================================== */

const EXPENSE_CATEGORIES = ['Perfume purchases', 'Decant bottles', 'Packaging', 'Shipping', 'Advertising', 'Equipment', 'Other'];
const PAYMENT_STATUSES = ['Paid', 'Pending', 'Partial', 'Unpaid'];

function field({ id, label, type = 'text', value = '', placeholder = '', required = false, min, max, step, hint = '', span = false, readonly = false }) {
  const cls = span ? 'form-field span-2' : 'form-field';
  const attrs = `${required ? ' required' : ''}${min !== undefined ? ' min="' + min + '"' : ''}${max !== undefined ? ' max="' + max + '"' : ''}${step !== undefined ? ' step="' + step + '"' : ''}${readonly ? ' readonly' : ''}`;
  return `<div class="${cls}"><label for="${id}">${escapeHTML(label)}</label><input id="${id}" name="${id}" type="${type}" value="${escapeHTML(String(value ?? ''))}" placeholder="${escapeHTML(placeholder)}"${attrs} />${hint ? '<span class="form-hint">' + escapeHTML(hint) + '</span>' : ''}</div>`;
}

function selectField({ id, label, options, value = '', hint = '', span = false }) {
  const cls = span ? 'form-field span-2' : 'form-field';
  const opts = options.map(([val, text]) => `<option value="${escapeHTML(String(val))}" ${String(val) === String(value) ? 'selected' : ''}>${escapeHTML(text)}</option>`).join('');
  return `<div class="${cls}"><label for="${id}">${escapeHTML(label)}</label><select id="${id}" name="${id}">${opts}</select>${hint ? '<span class="form-hint">' + escapeHTML(hint) + '</span>' : ''}</div>`;
}

function textareaField({ id, label, value = '', placeholder = '', hint = '' }) {
  return `<div class="form-field span-2"><label for="${id}">${escapeHTML(label)}</label><textarea id="${id}" name="${id}" placeholder="${escapeHTML(placeholder)}">${escapeHTML(value)}</textarea>${hint ? '<span class="form-hint">' + escapeHTML(hint) + '</span>' : ''}</div>`;
}

function openPerfume(perfumeId) { setRoute('perfumeDetail', { perfumeId }); }

/* ==========================================================================
   Perfume form
   ========================================================================== */

function openPerfumeForm(perfumeId = '') {
  const perfume = perfumeId ? getPerfume(perfumeId) : null;
  const isEdit = Boolean(perfume);
  const p = perfume || { name: '', brand: '', bottleSize: '', purchasePrice: '', purchaseDate: todayISO(), baseRemainingMl: '', supplierId: '', notes: '', image: '' };
  const supplierOptions = state.suppliers.map((s) => [s.id, s.name]);
  const remaining = isEdit ? remainingMl(perfume) : '';
  const cap = isEdit ? capacityMl(perfume) : num(p.bottleSize);
  const pct = isEdit && cap > 0 ? round((remaining / cap) * 100, 1) : '';
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">${isEdit ? 'Edit bottle' : 'New bottle'}</p><h2>${isEdit ? 'Edit ' + escapeHTML(perfume.name) : 'Add a perfume bottle'}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <form id="perfume-form" novalidate>
      <div class="form-grid">
        ${field({ id: 'perfume-name', label: 'Perfume name *', value: p.name, placeholder: 'e.g. Khamrah', required: true })}
        ${field({ id: 'perfume-brand', label: 'Brand *', value: p.brand, placeholder: 'e.g. Lattafa', required: true })}
        ${field({ id: 'perfume-size', label: 'Original bottle size (ml) *', type: 'number', value: p.bottleSize, min: 0.5, step: 0.5, required: true, hint: 'Full bottle capacity, e.g. 100' })}
        ${field({ id: 'perfume-price', label: 'Purchase price (Rs) *', type: 'number', value: p.purchasePrice, min: 0, step: 1, required: true, hint: 'What you paid for the full bottle' })}
        ${field({ id: 'perfume-date', label: 'Purchase date', type: 'date', value: p.purchaseDate || todayISO() })}
        ${selectField({ id: 'perfume-supplier', label: 'Supplier', options: [['', 'No supplier'], ...supplierOptions], value: p.supplierId || '' })}
        <div class="form-field span-2">
          <label>Current amount remaining</label>
          <div class="input-sync-row">
            <div class="form-field"><label for="perfume-remaining-ml">Millilitres</label><input id="perfume-remaining-ml" type="number" min="0" step="0.5" value="${remaining}" placeholder="e.g. 73" /></div>
            <span class="sync-arrow">↔</span>
            <div class="form-field"><label for="perfume-remaining-pct">Percentage</label><input id="perfume-remaining-pct" type="number" min="0" max="100" step="0.5" value="${pct}" placeholder="e.g. 73" /></div>
          </div>
          <span class="form-hint">The two stay in sync. This is the total across all bottles; every sale deducts from it automatically.</span>
        </div>
        ${textareaField({ id: 'perfume-notes', label: 'Notes', value: p.notes, placeholder: 'Scent profile, restock notes, anything useful…' })}
        ${field({ id: 'perfume-image', label: 'Bottle image URL (optional)', value: p.image, placeholder: 'https://…', hint: 'Leave empty for the illustrated bottle.', span: true })}
      </div>
      <div class="form-actions">
        <button type="button" class="button button-quiet" data-action="close-modal">Cancel</button>
        ${isEdit ? '<button type="button" class="button button-danger" data-action="delete-perfume" data-perfume-id="' + perfume.id + '">' + icon('trash') + ' Delete</button>' : ''}
        <button type="submit" class="button button-primary">${icon('check')} ${isEdit ? 'Save changes' : 'Add perfume'}</button>
      </div>
    </form>
  `, 'modal-wide');
  const sizeInput = $('#perfume-size');
  const mlInput = $('#perfume-remaining-ml');
  const pctInput = $('#perfume-remaining-pct');
  const sync = (source) => {
    const size = num(sizeInput.value);
    if (!size || size <= 0) return;
    if (source === 'ml') pctInput.value = round((num(mlInput.value) / size) * 100, 1);
    else mlInput.value = round((num(pctInput.value) / 100) * size, 1);
  };
  mlInput.addEventListener('input', () => sync('ml'));
  pctInput.addEventListener('input', () => sync('pct'));
  sizeInput.addEventListener('input', () => sync('pct'));
  $('#perfume-form').addEventListener('submit', (event) => savePerfume(event, perfumeId));
}

function savePerfume(event, perfumeId) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFieldErrors(form);
  const values = {
    name: $('#perfume-name').value.trim(),
    brand: $('#perfume-brand').value.trim(),
    bottleSize: num($('#perfume-size').value),
    purchasePrice: num($('#perfume-price').value),
    purchaseDate: $('#perfume-date').value,
    supplierId: $('#perfume-supplier').value,
    remainingMl: num($('#perfume-remaining-ml').value),
    notes: $('#perfume-notes').value.trim(),
    image: $('#perfume-image').value.trim(),
  };
  const errors = [];
  if (!values.name) { fieldError('perfume-name', 'Perfume name is required.'); errors.push('name'); }
  if (!values.brand) { fieldError('perfume-brand', 'Brand is required.'); errors.push('brand'); }
  if (!(values.bottleSize > 0)) { fieldError('perfume-size', 'Enter a bottle size greater than zero.'); errors.push('size'); }
  if (!(values.purchasePrice >= 0)) { fieldError('perfume-price', 'Purchase price cannot be negative.'); errors.push('price'); }
  if (values.purchaseDate && !isValidDate(values.purchaseDate)) { fieldError('perfume-date', 'Enter a valid date.'); errors.push('date'); }
  if (values.purchaseDate && dateTimestamp(values.purchaseDate) > dateTimestamp(todayISO())) { fieldError('perfume-date', 'Purchase date cannot be in the future.'); errors.push('date'); }
  const remainingCap = perfumeId && getPerfume(perfumeId) ? capacityMl(getPerfume(perfumeId)) : values.bottleSize;
  if (values.remainingMl < 0 || values.remainingMl > remainingCap) { fieldError('perfume-remaining-ml', `Remaining must be between 0 and ${formatMl(remainingCap)}.`); errors.push('ml'); }
  if (values.image && !/^https?:\/\/.+/i.test(values.image)) { fieldError('perfume-image', 'Enter a valid http(s) image URL.'); errors.push('image'); }
  if (errors.length) { showFormError(form, 'Please fix the highlighted fields before saving.'); return; }
  const editing = Boolean(perfumeId && getPerfume(perfumeId));
  if (editing) {
    const perfume = getPerfume(perfumeId);
    const previousRemaining = remainingMl(perfume);
    Object.assign(perfume, { name: values.name, brand: values.brand, supplierId: values.supplierId, notes: values.notes, image: values.image });
    // sync the first purchase with corrected bottle details
    const primary = [...purchasesFor(perfumeId)].sort((a, b) => num(a.createdAt) - num(b.createdAt))[0];
    if (primary) {
      primary.bottleSize = values.bottleSize;
      primary.purchasePrice = values.purchasePrice;
      if (values.purchaseDate) primary.date = values.purchaseDate;
      primary.supplierId = values.supplierId;
    }
    perfume.bottleSize = values.bottleSize;
    perfume.purchasePrice = values.purchasePrice;
    perfume.purchaseDate = values.purchaseDate;
    // bring the total remaining to the entered value
    perfume.adjustmentMl = round(num(perfume.adjustmentMl) + (values.remainingMl - previousRemaining));
    const diff = round(values.remainingMl - previousRemaining);
    if (Math.abs(diff) >= 0.05) state.adjustments.push({ id: uid('adj'), perfumeId, date: todayISO(), amount: diff, note: 'Bottle edited' });
    saveData(); closeModal(); toast('Bottle updated.'); render();
  } else {
    const newId = uid('perfume');
    state.perfumes.push({
      id: newId, name: values.name, brand: values.brand, bottleSize: values.bottleSize,
      purchasePrice: values.purchasePrice, purchaseDate: values.purchaseDate || todayISO(),
      supplierId: values.supplierId, notes: values.notes, image: values.image,
      adjustmentMl: 0, createdAt: Date.now(),
    });
    state.purchases.push({
      id: uid('purchase'), perfumeId: newId, date: values.purchaseDate || todayISO(),
      supplierId: values.supplierId, bottleSize: values.bottleSize, purchasePrice: values.purchasePrice,
      quantity: 1, initialRemainingMl: values.remainingMl, notes: 'Initial purchase', createdAt: Date.now(),
    });
    saveData(); closeModal(); toast('Perfume added to inventory.'); render();
  }
}

function deletePerfume(perfumeId) {
  const perfume = getPerfume(perfumeId);
  if (!perfume) return;
  const saleCount = salesForPerfume(perfumeId).length;
  confirmAction({
    title: 'Delete this bottle?',
    message: saleCount
      ? `"${perfume.name}" has ${saleCount} linked sale${saleCount === 1 ? '' : 's'} in your ledger. Deleting the bottle removes it from inventory; those sales stay in the ledger marked as “Deleted perfume”. This cannot be undone.`
      : `"${perfume.name}" and its inventory history will be permanently removed. This cannot be undone.`,
    confirmLabel: 'Delete bottle',
    onConfirm: () => {
      state.perfumes = state.perfumes.filter((item) => item.id !== perfumeId);
      state.adjustments = state.adjustments.filter((item) => item.perfumeId !== perfumeId);
      state.purchases = state.purchases.filter((p) => p.perfumeId !== perfumeId);
      saveData(); closeModal(); toast('Bottle deleted.');
      if (currentRoute === 'perfumeDetail') setRoute('inventory'); else render();
    },
  });
}

/* ==========================================================================
   Stock adjustment
   ========================================================================== */

function openStockAdjust(perfumeId) {
  const perfume = getPerfume(perfumeId);
  if (!perfume) return;
  const current = remainingMl(perfume);
  const cap = capacityMl(perfume);
  const pct = cap > 0 ? round((current / cap) * 100, 1) : 0;
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">Stock adjustment</p><h2>Adjust ${escapeHTML(perfume.name)}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <form id="stock-adjust-form" novalidate>
      <div class="adjust-summary"><div><span>Current remaining</span><strong>${formatMl(current)}</strong></div><div><span>Total capacity</span><strong>${formatMl(cap)}</strong></div><div><span>Current level</span><strong>${percentage(inventoryPercent(perfume), 1)}</strong></div></div>
      <div class="form-grid">
        <div class="form-field span-2">
          <label>New remaining amount</label>
          <div class="input-sync-row">
            <div class="form-field"><label for="adjust-ml">Millilitres</label><input id="adjust-ml" type="number" min="0" max="${cap}" step="0.5" value="${current}" /></div>
            <span class="sync-arrow">↔</span>
            <div class="form-field"><label for="adjust-pct">Percentage</label><input id="adjust-pct" type="number" min="0" max="100" step="0.5" value="${pct}" /></div>
          </div>
          <span class="form-hint">Use this for spills, topping up, or reconciling opening stock. Restocks are recorded under Purchases.</span>
        </div>
        ${textareaField({ id: 'adjust-note', label: 'Reason (optional)', placeholder: 'e.g. spilled 3ml while decanting, topped up, reconciled…' })}
      </div>
      <div class="form-actions"><button type="button" class="button button-quiet" data-action="close-modal">Cancel</button><button type="submit" class="button button-primary">${icon('check')} Save adjustment</button></div>
    </form>
  `);
  const mlInput = $('#adjust-ml');
  const pctInput = $('#adjust-pct');
  const sync = (source) => {
    if (cap <= 0) return;
    if (source === 'ml') pctInput.value = round((num(mlInput.value) / cap) * 100, 1);
    else mlInput.value = round((num(pctInput.value) / 100) * cap, 1);
  };
  mlInput.addEventListener('input', () => sync('ml'));
  pctInput.addEventListener('input', () => sync('pct'));
  $('#stock-adjust-form').addEventListener('submit', (event) => saveAdjustment(event, perfumeId));
}

function saveAdjustment(event, perfumeId) {
  event.preventDefault();
  const perfume = getPerfume(perfumeId);
  if (!perfume) return;
  const form = event.currentTarget;
  clearFieldErrors(form);
  const newRemaining = num($('#adjust-ml').value);
  const cap = capacityMl(perfume);
  if (newRemaining < 0 || newRemaining > cap) {
    fieldError('adjust-ml', `Remaining must be between 0 and ${formatMl(cap)}.`);
    showFormError(form, 'Please fix the highlighted field.');
    return;
  }
  const previous = remainingMl(perfume);
  const diff = round(newRemaining - previous);
  perfume.adjustmentMl = round(num(perfume.adjustmentMl) + diff);
  state.adjustments.push({ id: uid('adj'), perfumeId, date: todayISO(), amount: diff, note: $('#adjust-note').value.trim() || 'Manual adjustment' });
  saveData(); closeModal();
  toast(diff >= 0 ? 'Inventory increased.' : 'Inventory decreased.');
  render();
}

/* ==========================================================================
   Sale form
   ========================================================================== */

function buildSaleCalc(perfumeId, values = {}, editing = null) {
  const perfume = getPerfume(perfumeId);
  const decantSize = num(values.decantSize);
  const quantity = Math.max(1, num(values.quantity) || 1);
  const sellingPrice = num(values.sellingPrice);
  const bottleCost = num(values.bottleCost);
  const packagingCost = num(values.packagingCost);
  const shippingCost = num(values.shippingCost);
  const otherCosts = num(values.otherCosts);
  const mlUsed = round(decantSize * quantity);
  const perfumeCost = round(mlUsed * costPerMl(perfume));
  const revenue = round(sellingPrice * quantity);
  const totalCost = round(perfumeCost + bottleCost + packagingCost + shippingCost + otherCosts);
  const profit = round(revenue - totalCost);
  const margin = revenue ? round((profit / revenue) * 100, 1) : 0;
  const remaining = perfume ? remainingMl(perfume, editing?.id || '') : 0;
  const shortage = perfume && mlUsed > remaining ? mlUsed - remaining : 0;
  return { perfume, mlUsed, perfumeCost, bottleCost, packagingCost, shippingCost, otherCosts, revenue, totalCost, profit, margin, remaining, shortage };
}

function calcPanelHTML(calc) {
  const rows = calc.perfume ? `
    <div class="calc-row"><span>Revenue (${fmt.format(calc.sellingPrice)} × ${fmt.format(calc.quantity)})</span><strong>${currency(calc.revenue)}</strong></div>
    <div class="calc-row"><span>Perfume cost (${formatMl(calc.mlUsed)} × ${currency(costPerMl(calc.perfume))}/ml)</span><strong>${currency(calc.perfumeCost)}</strong></div>
    <div class="calc-row"><span>Decant bottle</span><strong>${currency(calc.bottleCost)}</strong></div>
    <div class="calc-row"><span>Packaging + shipping + other</span><strong>${currency(calc.packagingCost + calc.shippingCost + calc.otherCosts)}</strong></div>
    <div class="calc-row calc-result"><span>Total cost</span><strong>${currency(calc.totalCost)}</strong></div>
    <div class="calc-row calc-result calc-margin"><span>Profit</span><strong>${currency(calc.profit)}</strong></div>
    <div class="calc-row calc-margin"><span>Profit margin</span><strong>${percentage(calc.margin, 1)}</strong></div>
  ` : `<div class="calc-row"><span>Select a perfume to see the automatic calculation</span><strong>—</strong></div>`;
  let note = '';
  if (calc.perfume && calc.shortage > 0) {
    note = `<div class="calc-warning">${icon('alert')}<span>Only ${formatMl(calc.remaining)} of ${escapeHTML(calc.perfume.name)} remains — this sale needs ${formatMl(calc.mlUsed)}. Reduce the decant size or quantity.</span></div>`;
  } else if (calc.perfume && calc.mlUsed > 0) {
    note = `<div class="calc-row"><span>Inventory after sale</span><strong>${formatMl(Math.max(0, calc.remaining - calc.mlUsed))}</strong></div>`;
  }
  return `<p class="calc-panel-title">Automatic calculation</p>${rows}${note}`;
}

function openSaleForm({ perfumeId = '', saleId = '' } = {}) {
  const editing = saleId ? state.sales.find((s) => s.id === saleId) : null;
  const sale = editing || {};
  const perfumeOptions = state.perfumes.map((p) => [p.id, `${p.brand} · ${p.name} — ${formatMl(remainingMl(p))} left`]);
  const selected = editing ? sale.perfumeId : (perfumeId && getPerfume(perfumeId) ? perfumeId : '');
  const calc = buildSaleCalc(selected, sale, editing);
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">${editing ? 'Edit sale' : 'New sale'}</p><h2>${editing ? 'Edit ' + escapeHTML(sale.customerRef || 'sale') : 'Record a decant sale'}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <form id="sale-form" novalidate>
      <div class="form-grid">
        ${selectField({ id: 'sale-perfume', label: 'Perfume *', options: [['', 'Select a perfume'], ...perfumeOptions], value: selected, span: true })}
        ${field({ id: 'sale-date', label: 'Sale date', type: 'date', value: sale.date || todayISO() })}
        ${field({ id: 'sale-ref', label: 'Customer / order reference', value: sale.customerRef || '', placeholder: 'e.g. ORD-1234 · Maha' })}
        ${field({ id: 'sale-decant', label: 'Decant size (ml) *', type: 'number', value: sale.decantSize ?? 5, min: 0.1, step: 0.1, required: true })}
        ${field({ id: 'sale-quantity', label: 'Quantity *', type: 'number', value: sale.quantity ?? 1, min: 1, step: 1, required: true })}
        ${field({ id: 'sale-price', label: 'Selling price per decant (Rs) *', type: 'number', value: sale.sellingPrice ?? '', min: 0, step: 1, required: true, hint: 'Per unit — revenue is price × quantity' })}
        ${field({ id: 'sale-bottle', label: 'Decant bottle cost (Rs)', type: 'number', value: sale.bottleCost ?? 0, min: 0, step: 1 })}
        ${field({ id: 'sale-packaging', label: 'Packaging cost (Rs)', type: 'number', value: sale.packagingCost ?? 0, min: 0, step: 1 })}
        ${field({ id: 'sale-shipping', label: 'Shipping cost (Rs)', type: 'number', value: sale.shippingCost ?? 0, min: 0, step: 1 })}
        ${field({ id: 'sale-other', label: 'Other costs (Rs)', type: 'number', value: sale.otherCosts ?? 0, min: 0, step: 1 })}
        ${selectField({ id: 'sale-status', label: 'Payment status', options: PAYMENT_STATUSES.map((s) => [s, s]), value: sale.paymentStatus || 'Paid' })}
        ${textareaField({ id: 'sale-notes', label: 'Notes', value: sale.notes || '', placeholder: 'Any extra context…' })}
      </div>
      <div class="calc-panel" id="sale-calc">${calcPanelHTML(calc)}</div>
      <div class="form-actions">
        <button type="button" class="button button-quiet" data-action="close-modal">Cancel</button>
        ${editing ? '<button type="button" class="button button-danger" data-action="delete-sale" data-sale-id="' + sale.id + '">' + icon('trash') + ' Delete</button>' : ''}
        <button type="submit" class="button button-primary">${icon('check')} ${editing ? 'Save changes' : 'Record sale'}</button>
      </div>
    </form>
  `, 'modal-wide');
  const liveCalc = () => {
    const calcEl = $('#sale-calc');
    if (!calcEl) return;
    calcEl.innerHTML = calcPanelHTML(buildSaleCalc($('#sale-perfume').value, {
      decantSize: $('#sale-decant').value, quantity: $('#sale-quantity').value, sellingPrice: $('#sale-price').value,
      bottleCost: $('#sale-bottle').value, packagingCost: $('#sale-packaging').value, shippingCost: $('#sale-shipping').value, otherCosts: $('#sale-other').value,
    }, editing));
  };
  ['sale-perfume', 'sale-decant', 'sale-quantity', 'sale-price', 'sale-bottle', 'sale-packaging', 'sale-shipping', 'sale-other'].forEach((id) => $(`#${id}`).addEventListener('input', liveCalc));
  $('#sale-form').addEventListener('submit', (event) => saveSale(event, editing));
}

function saveSale(event, editing) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFieldErrors(form);
  const perfumeId = $('#sale-perfume').value;
  const values = {
    perfumeId,
    date: $('#sale-date').value,
    decantSize: num($('#sale-decant').value),
    quantity: num($('#sale-quantity').value),
    sellingPrice: num($('#sale-price').value),
    bottleCost: num($('#sale-bottle').value),
    packagingCost: num($('#sale-packaging').value),
    shippingCost: num($('#sale-shipping').value),
    otherCosts: num($('#sale-other').value),
    paymentStatus: $('#sale-status').value,
    customerRef: $('#sale-ref').value.trim(),
    notes: $('#sale-notes').value.trim(),
  };
  const errors = [];
  if (!perfumeId || !getPerfume(perfumeId)) { fieldError('sale-perfume', 'Select a perfume.'); errors.push('perfume'); }
  if (!(values.decantSize > 0)) { fieldError('sale-decant', 'Decant size must be greater than zero.'); errors.push('decant'); }
  if (!(values.quantity >= 1)) { fieldError('sale-quantity', 'Quantity must be at least 1.'); errors.push('qty'); }
  if (!(values.sellingPrice > 0)) { fieldError('sale-price', 'Selling price is required and cannot be negative.'); errors.push('price'); }
  if (!values.date || !isValidDate(values.date)) { fieldError('sale-date', 'Enter a valid date.'); errors.push('date'); }
  if (values.date && dateTimestamp(values.date) > dateTimestamp(todayISO())) { fieldError('sale-date', 'Sale date cannot be in the future.'); errors.push('date'); }
  const perfume = getPerfume(perfumeId);
  if (perfume) {
    const mlUsed = round(values.decantSize * values.quantity);
    const available = remainingMl(perfume, editing?.id || '');
    if (mlUsed > available + 0.01) { fieldError('sale-decant', `Only ${formatMl(available)} of ${escapeHTML(perfume.name)} is available.`); errors.push('stock'); }
  }
  if (errors.length) { showFormError(form, 'Please fix the highlighted fields before recording this sale.'); return; }
  const sale = createSale({ ...values, id: editing?.id }, state.perfumes);
  if (editing) {
    const index = state.sales.findIndex((s) => s.id === editing.id);
    if (index >= 0) state.sales[index] = { ...sale, id: editing.id, createdAt: editing.createdAt };
    saveData(); closeModal(); toast('Sale updated — inventory recalculated.');
  } else {
    state.sales.push(sale);
    saveData(); closeModal(); toast('Sale recorded.');
    if (perfume && stockStatus(perfume).key !== 'healthy') toast(`${escapeHTML(perfume.name)} is now ${stockStatus(perfume).label.toLowerCase()}.`, 'warning');
  }
  render();
}

function openSaleDetail(saleId) {
  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale) return;
  const perfume = getPerfume(sale.perfumeId);
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">Sale detail · ${escapeHTML(sale.customerRef || 'No reference')}</p><h2>${escapeHTML(perfume?.name || 'Deleted perfume')} · ${formatDate(sale.date)}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <div class="sale-detail-grid">
      <div><span>Revenue</span><strong>${currency(sale.revenue)}</strong></div>
      <div class="sale-detail-highlight"><span>Profit</span><strong>${currency(sale.profit)}</strong></div>
      <div><span>Profit margin</span><strong>${percentage(sale.margin, 1)}</strong></div>
      <div><span>Total cost</span><strong>${currency(sale.totalCost)}</strong></div>
      <div><span>Decant size × quantity</span><strong>${sale.decantSize} ml × ${sale.quantity}</strong></div>
      <div><span>Perfume cost</span><strong>${currency(sale.perfumeCost)}</strong></div>
      <div><span>Decant bottle</span><strong>${currency(sale.bottleCost)}</strong></div>
      <div><span>Packaging / shipping / other</span><strong>${currency(sale.packagingCost + sale.shippingCost + sale.otherCosts)}</strong></div>
      <div><span>Payment status</span><strong>${statusBadge(sale.paymentStatus)}</strong></div>
      <div><span>Date</span><strong>${formatDate(sale.date)}</strong></div>
    </div>
    ${sale.notes ? `<div class="sale-detail-notes"><strong>Notes</strong><br />${escapeHTML(sale.notes)}</div>` : ''}
    <div class="sale-detail-actions">
      <button class="button button-secondary" data-action="open-sale-edit" data-sale-id="${sale.id}">${icon('edit')} Edit</button>
      <div><button class="button button-quiet" data-action="close-modal">Close</button><button class="button button-danger" data-action="delete-sale" data-sale-id="${sale.id}">${icon('trash')} Delete</button></div>
    </div>
  `);
}

function deleteSale(saleId) {
  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale) return;
  const perfume = getPerfume(sale.perfumeId);
  confirmAction({
    title: 'Delete this sale?',
    message: `${formatMl(saleMl(sale))} of ${escapeHTML(perfume?.name || 'this perfume')} will be returned to inventory. This cannot be undone.`,
    confirmLabel: 'Delete sale',
    onConfirm: () => {
      state.sales = state.sales.filter((s) => s.id !== saleId);
      saveData(); closeModal(); toast('Sale deleted — inventory restored.'); render();
    },
  });
}

/* ==========================================================================
   Suppliers
   ========================================================================== */

function renderSuppliers() {
  const totals = state.suppliers.reduce((acc, s) => {
    const stats = supplierStats(s.id);
    acc.spending += stats.totalSpending;
    acc.orders += stats.totalOrders;
    acc.products += stats.productCount;
    acc.ratings += stats.averageRating;
    return acc;
  }, { spending: 0, orders: 0, products: 0, ratings: 0 });
  const avgRating = state.suppliers.length ? round(totals.ratings / state.suppliers.length, 1) : 0;
  const query = (ui.supplierSearch || '').trim().toLowerCase();
  const filtered = state.suppliers.filter((s) => !query || `${s.name} ${s.platform} ${s.categories} ${s.contact}`.toLowerCase().includes(query));
  return `
    ${pageHeader({ eyebrow: 'Supplier relationships', title: 'The hands behind your bottles.', copy: 'Track who you buy from, what it costs, and how reliably they deliver.', actions: '<button class="button button-primary" data-action="open-supplier-form">' + icon('plus') + ' Add supplier</button>' })}
    <section class="supplier-summary-strip">
      <div><span>Suppliers</span><strong>${state.suppliers.length}</strong></div>
      <div><span>Total spending</span><strong>${currency(totals.spending)}</strong></div>
      <div><span>Bottles sourced</span><strong>${totals.products}</strong></div>
      <div><span>Average rating</span><strong>★ ${avgRating}</strong></div>
    </section>
    <section class="toolbar"><label class="search-field search-field-wide">${icon('search')}<input type="search" data-input="supplier-search" value="${escapeHTML(ui.supplierSearch || '')}" placeholder="Search supplier, platform or category…" /></label><div class="toolbar-note">${filtered.length} of ${state.suppliers.length} suppliers</div></section>
    <section class="supplier-grid">${filtered.length ? filtered.map(supplierCard).join('') : emptyState({ iconName: 'users', title: 'No suppliers yet', copy: query ? 'No suppliers match your search.' : 'Add your first supplier to start tracking orders and reliability.', action: 'open-supplier-form', actionLabel: 'Add a supplier' })}</section>
  `;
}

function supplierCard(supplier) {
  const stats = supplierStats(supplier.id);
  return `
    <article class="supplier-card">
      <button class="supplier-card-top" data-action="open-supplier-detail" data-supplier-id="${supplier.id}">
        <span class="supplier-avatar">${initials(supplier.name)}</span>
        <span class="supplier-card-name"><strong>${escapeHTML(supplier.name)}</strong><span>${escapeHTML(supplier.platform || 'Independent')}</span><small>${supplier.lastOrderDate ? 'Last order ' + formatShortDate(supplier.lastOrderDate) : 'No orders yet'}</small></span>
        <span class="supplier-rating">★ ${stats.averageRating}</span>
      </button>
      <div class="supplier-categories">${String(supplier.categories || '').split(',').map((c) => c.trim()).filter(Boolean).map((c) => `<span>${escapeHTML(c)}</span>`).join('') || '<span>No categories</span>'}</div>
      <div class="supplier-card-stats">
        <div><span>Products</span><strong>${stats.productCount}</strong></div>
        <div><span>Orders</span><strong>${stats.totalOrders}</strong></div>
        <div><span>Spent</span><strong>${currency(stats.totalSpending)}</strong></div>
      </div>
      <div class="supplier-card-footer">
        <span title="${escapeHTML(supplier.contact || 'No contact saved')}">${icon('users')} ${escapeHTML(supplier.contact || 'No contact saved')}</span>
        <div class="supplier-card-actions"><button class="icon-button icon-button-small" data-action="open-supplier-edit" data-supplier-id="${supplier.id}" title="Edit supplier">${icon('edit')}</button><button class="icon-button icon-button-small" data-action="delete-supplier" data-supplier-id="${supplier.id}" title="Delete supplier">${icon('trash')}</button></div>
      </div>
    </article>
  `;
}

function openSupplierForm(supplierId = '') {
  const supplier = supplierId ? getSupplier(supplierId) : null;
  const s = supplier || {};
  const platformOptions = [['Instagram', 'Instagram'], ['WhatsApp', 'WhatsApp'], ['Website', 'Website'], ['Marketplace', 'Marketplace'], ['In person', 'In person'], ['Other', 'Other']];
  const ratingOptions = [['5', '★★★★★'], ['4', '★★★★'], ['3', '★★★'], ['2', '★★'], ['1', '★']];
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">${supplier ? 'Edit supplier' : 'New supplier'}</p><h2>${supplier ? 'Edit ' + escapeHTML(supplier.name) : 'Add a supplier'}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <form id="supplier-form" novalidate>
      <div class="form-grid">
        ${field({ id: 'supplier-name', label: 'Supplier name *', value: s.name || '', placeholder: 'e.g. Scent Circle PK', required: true })}
        ${selectField({ id: 'supplier-platform', label: 'Platform', options: platformOptions, value: s.platform || 'Instagram' })}
        ${field({ id: 'supplier-contact', label: 'Contact information', value: s.contact || '', placeholder: 'Phone, email or handle' })}
        ${field({ id: 'supplier-categories', label: 'Product categories', value: s.categories || '', placeholder: 'e.g. Middle Eastern, Oud, Designer', hint: 'Comma separated' })}
        ${field({ id: 'supplier-price', label: 'Typical price (Rs)', type: 'number', value: s.typicalPrice ?? '', min: 0, step: 1 })}
        ${field({ id: 'supplier-minorder', label: 'Minimum order quantity', type: 'number', value: s.minOrder ?? '', min: 0, step: 1 })}
        ${field({ id: 'supplier-shipping', label: 'Shipping cost (Rs)', type: 'number', value: s.shippingCost ?? '', min: 0, step: 1 })}
        ${field({ id: 'supplier-lastorder', label: 'Last order date', type: 'date', value: s.lastOrderDate || '' })}
        ${selectField({ id: 'supplier-reliability', label: 'Reliability rating', options: ratingOptions, value: s.reliability || 4 })}
        ${selectField({ id: 'supplier-quality', label: 'Quality rating', options: ratingOptions, value: s.quality || 4 })}
        ${textareaField({ id: 'supplier-notes', label: 'Notes', value: s.notes || '', placeholder: 'Payment terms, restock advice, delivery speed…' })}
      </div>
      <div class="form-actions">
        <button type="button" class="button button-quiet" data-action="close-modal">Cancel</button>
        ${supplier ? '<button type="button" class="button button-danger" data-action="delete-supplier" data-supplier-id="' + supplier.id + '">' + icon('trash') + ' Delete</button>' : ''}
        <button type="submit" class="button button-primary">${icon('check')} ${supplier ? 'Save changes' : 'Add supplier'}</button>
      </div>
    </form>
  `, 'modal-wide');
  $('#supplier-form').addEventListener('submit', (event) => saveSupplier(event, supplierId));
}

function saveSupplier(event, supplierId) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFieldErrors(form);
  const values = {
    name: $('#supplier-name').value.trim(),
    platform: $('#supplier-platform').value,
    contact: $('#supplier-contact').value.trim(),
    categories: $('#supplier-categories').value.trim(),
    typicalPrice: num($('#supplier-price').value),
    minOrder: num($('#supplier-minorder').value),
    shippingCost: num($('#supplier-shipping').value),
    reliability: num($('#supplier-reliability').value),
    quality: num($('#supplier-quality').value),
    lastOrderDate: $('#supplier-lastorder').value,
    notes: $('#supplier-notes').value.trim(),
  };
  const errors = [];
  if (!values.name) { fieldError('supplier-name', 'Supplier name is required.'); errors.push('name'); }
  if (values.typicalPrice < 0) { fieldError('supplier-price', 'Price cannot be negative.'); errors.push('price'); }
  if (values.minOrder < 0) { fieldError('supplier-minorder', 'Quantity cannot be negative.'); errors.push('minorder'); }
  if (values.shippingCost < 0) { fieldError('supplier-shipping', 'Shipping cannot be negative.'); errors.push('shipping'); }
  if (values.reliability < 1 || values.reliability > 5) { fieldError('supplier-reliability', 'Rate between 1 and 5.'); errors.push('reliability'); }
  if (values.quality < 1 || values.quality > 5) { fieldError('supplier-quality', 'Rate between 1 and 5.'); errors.push('quality'); }
  if (values.lastOrderDate && !isValidDate(values.lastOrderDate)) { fieldError('supplier-lastorder', 'Enter a valid date.'); errors.push('date'); }
  if (errors.length) { showFormError(form, 'Please fix the highlighted fields.'); return; }
  if (supplierId) {
    const supplier = getSupplier(supplierId);
    if (!supplier) return;
    Object.assign(supplier, values);
    toast('Supplier updated.');
  } else {
    state.suppliers.push({ id: uid('supplier'), ...values, createdAt: Date.now() });
    toast('Supplier added.');
  }
  saveData(); closeModal(); render();
}

function openSupplierDetail(supplierId) {
  const supplier = getSupplier(supplierId);
  if (!supplier) return;
  const stats = supplierStats(supplierId);
  const linked = state.perfumes.filter((p) => p.supplierId === supplierId);
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">Supplier profile</p><h2>${escapeHTML(supplier.name)}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <div class="sale-detail-grid">
      <div><span>Contact</span><strong>${escapeHTML(supplier.contact || '—')}</strong></div>
      <div><span>Platform</span><strong>${escapeHTML(supplier.platform || '—')}</strong></div>
      <div><span>Typical price</span><strong>${currency(supplier.typicalPrice)}</strong></div>
      <div><span>Min. order qty</span><strong>${num(supplier.minOrder) || 0}</strong></div>
      <div><span>Shipping cost</span><strong>${currency(supplier.shippingCost)}</strong></div>
      <div><span>Last order</span><strong>${formatDate(supplier.lastOrderDate)}</strong></div>
      <div><span>Reliability</span><strong>${'★'.repeat(clamp(Math.round(num(supplier.reliability)), 0, 5)) || '—'}</strong></div>
      <div><span>Quality</span><strong>${'★'.repeat(clamp(Math.round(num(supplier.quality)), 0, 5)) || '—'}</strong></div>
    </div>
    <div class="sale-detail-notes"><strong>Categories</strong><br />${escapeHTML(supplier.categories || '—')}</div>
    ${supplier.notes ? `<div class="sale-detail-notes"><strong>Notes</strong><br />${escapeHTML(supplier.notes)}</div>` : ''}
    <div class="level-metrics" style="margin: 8px 22px 0;">
      <div><span>Products purchased</span><strong>${stats.productCount}</strong></div>
      <div><span>Total orders</span><strong>${stats.totalOrders}</strong></div>
      <div><span>Total spending</span><strong>${currency(stats.totalSpending)}</strong></div>
      <div><span>Avg. order value</span><strong>${currency(stats.averageOrderValue)}</strong></div>
      <div><span>Avg. rating</span><strong>★ ${stats.averageRating}</strong></div>
      <div><span>Bottles linked</span><strong>${linked.length}</strong></div>
    </div>
    <div class="supplier-detail-linked"><p class="calc-panel-title">Bottles from this supplier</p><div class="mini-stock-list">${linked.length ? linked.map((p) => `<button data-action="open-perfume" data-perfume-id="${p.id}">${bottleVisual(p)}<span>${escapeHTML(p.name)}</span><em>${percentage(inventoryPercent(p))}</em></button>`).join('') : '<p class="subtle-empty">No perfumes are linked to this supplier yet.</p>'}</div></div>
    <div class="sale-detail-actions">
      <button class="button button-secondary" data-action="open-supplier-edit" data-supplier-id="${supplier.id}">${icon('edit')} Edit</button>
      <div><button class="button button-quiet" data-action="close-modal">Close</button><button class="button button-danger" data-action="delete-supplier" data-supplier-id="${supplier.id}">${icon('trash')} Delete</button></div>
    </div>
  `, 'modal-wide');
}

function deleteSupplier(supplierId) {
  const supplier = getSupplier(supplierId);
  if (!supplier) return;
  const linkedCount = state.perfumes.filter((p) => p.supplierId === supplierId).length;
  confirmAction({
    title: 'Delete this supplier?',
    message: linkedCount
      ? `"${supplier.name}" is linked to ${linkedCount} bottle${linkedCount === 1 ? '' : 's'}. They keep their records but lose the supplier link. This cannot be undone.`
      : `"${supplier.name}" will be permanently removed. This cannot be undone.`,
    confirmLabel: 'Delete supplier',
    onConfirm: () => {
      state.suppliers = state.suppliers.filter((s) => s.id !== supplierId);
      state.perfumes.forEach((p) => { if (p.supplierId === supplierId) p.supplierId = ''; });
      saveData(); closeModal(); toast('Supplier deleted.'); render();
    },
  });
}

/* ==========================================================================
   Expenses
   ========================================================================== */

function renderExpenses() {
  const query = (ui.expenseSearch || '').trim().toLowerCase();
  const categoryFilter = ui.expenseCategory || 'all';
  const filtered = state.expenses.filter((e) => {
    const matchesQuery = !query || `${e.name} ${e.category} ${e.notes || ''} ${getSupplier(e.supplierId)?.name || ''}`.toLowerCase().includes(query);
    return matchesQuery && (categoryFilter === 'all' || e.category === categoryFilter);
  }).sort((a, b) => dateTimestamp(b.date) - dateTimestamp(a.date));
  const total = state.expenses.reduce((sum, e) => sum + num(e.amount), 0);
  const monthKey = todayISO().slice(0, 7);
  const thisMonth = state.expenses.filter((e) => String(e.date).slice(0, 7) === monthKey).reduce((sum, e) => sum + num(e.amount), 0);
  const topCategory = EXPENSE_CATEGORIES.map((c) => [c, state.expenses.filter((e) => e.category === c).reduce((sum, e) => sum + num(e.amount), 0)]).sort((a, b) => b[1] - a[1])[0];
  const rows = filtered.map((e) => {
    const supplier = getSupplier(e.supplierId);
    return `<tr class="click-row" data-action="open-expense-edit" data-expense-id="${e.id}"><td><span class="date-cell">${formatDate(e.date)}<small>${escapeHTML(e.name)}</small></span></td><td><span class="category-chip">${escapeHTML(e.category)}</span></td><td>${escapeHTML(supplier?.name || '—')}</td><td>${escapeHTML(e.notes || '—')}</td><td>${currency(e.amount)}</td><td><button class="row-menu-button" data-action="open-expense-edit" data-expense-id="${e.id}" aria-label="View or edit expense">${icon('more')}</button></td></tr>`;
  }).join('');
  const categoryChips = `<button class="category-chip ${categoryFilter === 'all' ? 'chip-active' : ''}" data-action="set-expense-category" data-category="all">All</button>` + EXPENSE_CATEGORIES.map((c) => `<button class="category-chip ${categoryFilter === c ? 'chip-active' : ''}" data-action="set-expense-category" data-category="${escapeHTML(c)}">${escapeHTML(c)}</button>`).join('');
  return `
    ${pageHeader({ eyebrow: 'Operating expenses', title: 'Every rupee that leaves the till.', copy: 'Record the costs of running your decanting business — they flow straight into your net profit.', actions: '<button class="button button-primary" data-action="open-expense-form">' + icon('plus') + ' Add expense</button>' })}
    <section class="expense-summary-strip">
      <div><span>Total expenses</span><strong>${currency(total)}</strong></div>
      <div><span>This month</span><strong>${currency(thisMonth)}</strong></div>
      <div><span>Top category</span><strong>${topCategory && topCategory[1] ? escapeHTML(topCategory[0]) : '—'}</strong></div>
      <div><span>Records</span><strong>${state.expenses.length}</strong></div>
    </section>
    <section class="panel" style="margin-bottom: 16px;"><div class="panel-heading"><div><p class="eyebrow">Filter</p><h3 style="font-family: var(--font-ui); font-size: 15px;">By category</h3></div></div><div class="settings-body"><div class="filter-chip-row">${categoryChips}</div></div></section>
    <section class="toolbar"><label class="search-field search-field-wide">${icon('search')}<input type="search" data-input="expense-search" value="${escapeHTML(ui.expenseSearch || '')}" placeholder="Search expenses, categories or notes…" /></label><div class="toolbar-note">${filtered.length} of ${state.expenses.length} expenses</div></section>
    <section class="panel"><div class="table-wrap expense-table-wrap"><table class="expense-table">
      <thead><tr><th>Date</th><th>Category</th><th>Supplier</th><th>Notes</th><th>Amount</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6">${emptyState({ iconName: 'wallet', title: 'No expenses recorded', copy: query || categoryFilter !== 'all' ? 'Nothing matches your filters.' : 'Record an expense to keep your net profit accurate.', action: 'open-expense-form', actionLabel: 'Add an expense' })}</td></tr>`}</tbody>
    </table></div></section>
  `;
}

function openExpenseForm(expenseId = '') {
  const expense = expenseId ? state.expenses.find((e) => e.id === expenseId) : null;
  const e = expense || {};
  const supplierOptions = state.suppliers.map((s) => [s.id, s.name]);
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">${expense ? 'Edit expense' : 'New expense'}</p><h2>${expense ? 'Edit expense' : 'Record an expense'}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <form id="expense-form" novalidate>
      <div class="form-grid">
        ${field({ id: 'expense-name', label: 'Expense name *', value: e.name || '', placeholder: 'e.g. Amber glass bottles', required: true })}
        ${selectField({ id: 'expense-category', label: 'Category *', options: EXPENSE_CATEGORIES.map((c) => [c, c]), value: e.category || 'Other' })}
        ${field({ id: 'expense-amount', label: 'Amount (Rs) *', type: 'number', value: e.amount ?? '', min: 0, step: 1, required: true })}
        ${field({ id: 'expense-date', label: 'Date', type: 'date', value: e.date || todayISO() })}
        ${selectField({ id: 'expense-supplier', label: 'Supplier', options: [['', 'No supplier'], ...supplierOptions], value: e.supplierId || '' })}
        ${textareaField({ id: 'expense-notes', label: 'Notes', value: e.notes || '', placeholder: 'Details, receipts, quantities…' })}
      </div>
      <div class="form-actions">
        <button type="button" class="button button-quiet" data-action="close-modal">Cancel</button>
        ${expense ? '<button type="button" class="button button-danger" data-action="delete-expense" data-expense-id="' + expense.id + '">' + icon('trash') + ' Delete</button>' : ''}
        <button type="submit" class="button button-primary">${icon('check')} ${expense ? 'Save changes' : 'Add expense'}</button>
      </div>
    </form>
  `);
  $('#expense-form').addEventListener('submit', (event) => saveExpense(event, expenseId));
}

function saveExpense(event, expenseId) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFieldErrors(form);
  const values = {
    name: $('#expense-name').value.trim(),
    category: $('#expense-category').value,
    amount: num($('#expense-amount').value),
    date: $('#expense-date').value,
    supplierId: $('#expense-supplier').value,
    notes: $('#expense-notes').value.trim(),
  };
  const errors = [];
  if (!values.name) { fieldError('expense-name', 'Expense name is required.'); errors.push('name'); }
  if (!(values.amount > 0)) { fieldError('expense-amount', 'Amount must be greater than zero.'); errors.push('amount'); }
  if (!values.date || !isValidDate(values.date)) { fieldError('expense-date', 'Enter a valid date.'); errors.push('date'); }
  if (values.date && dateTimestamp(values.date) > dateTimestamp(todayISO())) { fieldError('expense-date', 'Date cannot be in the future.'); errors.push('date'); }
  if (errors.length) { showFormError(form, 'Please fix the highlighted fields.'); return; }
  if (expenseId) {
    const expense = state.expenses.find((x) => x.id === expenseId);
    if (!expense) return;
    Object.assign(expense, values);
    toast('Expense updated.');
  } else {
    state.expenses.push({ id: uid('expense'), ...values, createdAt: Date.now() });
    toast('Expense added.');
  }
  saveData(); closeModal(); render();
}

function deleteExpense(expenseId) {
  const expense = state.expenses.find((x) => x.id === expenseId);
  if (!expense) return;
  confirmAction({
    title: 'Delete this expense?',
    message: `“${expense.name}” (${currency(expense.amount)}) will be removed. This cannot be undone.`,
    confirmLabel: 'Delete expense',
    onConfirm: () => { state.expenses = state.expenses.filter((x) => x.id !== expenseId); saveData(); closeModal(); toast('Expense deleted.'); render(); },
  });
}

/* ==========================================================================
   Purchases & restocks
   ========================================================================== */

function renderPurchases() {
  const query = (ui.purchaseSearch || '').trim().toLowerCase();
  const filtered = [...state.purchases].filter((p) => {
    const perfume = getPerfume(p.perfumeId);
    const supplier = getSupplier(p.supplierId);
    return !query || `${perfume?.name || ''} ${perfume?.brand || ''} ${supplier?.name || ''} ${p.notes || ''}`.toLowerCase().includes(query);
  }).sort((a, b) => dateTimestamp(b.date) - dateTimestamp(a.date) || num(b.createdAt) - num(a.createdAt));
  const totalSpent = round(state.purchases.reduce((s, p) => s + num(p.purchasePrice) * num(p.quantity), 0));
  const totalBottles = state.purchases.reduce((s, p) => s + num(p.quantity), 0);
  const thisMonth = state.purchases.filter((p) => String(p.date).slice(0, 7) === todayISO().slice(0, 7)).reduce((s, p) => s + num(p.purchasePrice) * num(p.quantity), 0);
  const rows = filtered.map((p) => {
    const perfume = getPerfume(p.perfumeId);
    const supplier = getSupplier(p.supplierId);
    return `<tr class="click-row" data-action="open-purchase-edit" data-purchase-id="${p.id}"><td><span class="date-cell">${formatDate(p.date)}<small>${escapeHTML(p.notes || '')}</small></span></td><td><div class="table-perfume">${bottleVisual(perfume)}<span><strong>${escapeHTML(perfume?.name || 'Deleted perfume')}</strong><small>${escapeHTML(perfume?.brand || '—')}</small></span></div></td><td>${num(p.bottleSize)} ml × ${num(p.quantity)}</td><td>${formatMl(p.initialRemainingMl ?? p.bottleSize)} each</td><td>${currency(p.purchasePrice)}</td><td>${currency(round(num(p.purchasePrice) * num(p.quantity)))}</td><td>${escapeHTML(supplier?.name || '—')}</td><td><button class="row-menu-button" data-action="open-purchase-edit" data-purchase-id="${p.id}" aria-label="View or edit purchase">${icon('more')}</button></td></tr>`;
  }).join('');
  return `
    ${pageHeader({ eyebrow: 'Stock purchases', title: 'Every bottle that came in.', copy: 'Record each purchase or restock. New bottles add to the perfume\'s inventory automatically and refine its true cost per ml.', actions: '<button class="button button-primary" data-action="open-purchase-form">' + icon('plus') + ' Record purchase</button>' })}
    <section class="expense-summary-strip">
      <div><span>Total invested in stock</span><strong>${currency(totalSpent)}</strong></div>
      <div><span>Bottles purchased</span><strong>${totalBottles}</strong></div>
      <div><span>Purchase records</span><strong>${state.purchases.length}</strong></div>
      <div><span>This month</span><strong>${currency(thisMonth)}</strong></div>
    </section>
    <section class="toolbar"><label class="search-field search-field-wide">${icon('search')}<input type="search" data-input="purchase-search" value="${escapeHTML(ui.purchaseSearch || '')}" placeholder="Search perfume, brand, supplier or notes…" /></label><div class="toolbar-note">${filtered.length} of ${state.purchases.length} purchases</div></section>
    <section class="panel"><div class="table-wrap"><table>
      <thead><tr><th>Date</th><th>Perfume</th><th>Batch</th><th>Remaining at receipt</th><th>Unit cost</th><th>Total</th><th>Supplier</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="8">${emptyState({ iconName: 'box', title: 'No purchases yet', copy: query ? 'No purchases match your search.' : 'Record your first purchase — it becomes the perfume\'s starting stock.', action: 'open-purchase-form', actionLabel: 'Record a purchase' })}</td></tr>`}</tbody>
    </table></div></section>
  `;
}

function openPurchaseForm({ perfumeId = '', purchaseId = '' } = {}) {
  const purchase = purchaseId ? getPurchase(purchaseId) : null;
  const perfume = purchase ? getPerfume(purchase.perfumeId) : (perfumeId ? getPerfume(perfumeId) : null);
  const p = purchase || {};
  const perfumeOptions = state.perfumes.map((pf) => [pf.id, `${pf.brand} · ${pf.name} — ${formatMl(remainingMl(pf))} left`]);
  const defaultSize = p.bottleSize || perfume?.bottleSize || 100;
  const defaultPrice = p.purchasePrice ?? perfume?.purchasePrice ?? '';
  const defaultSupplier = p.supplierId || perfume?.supplierId || '';
  const defaultInitial = p.initialRemainingMl ?? defaultSize;
  const defaultPct = num(defaultSize) > 0 ? round((num(defaultInitial) / num(defaultSize)) * 100, 1) : 100;
  openModal(`
    <div class="modal-head"><div><p class="eyebrow">${purchase ? 'Edit purchase' : 'New purchase'}</p><h2>${purchase ? 'Edit purchase' : 'Record a purchase or restock'}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
    <form id="purchase-form" novalidate>
      <div class="form-grid">
        ${selectField({ id: 'purchase-perfume', label: 'Perfume *', options: [['', 'Select a perfume'], ...perfumeOptions], value: purchase ? p.perfumeId : perfume?.id || '', span: true })}
        ${field({ id: 'purchase-date', label: 'Purchase date', type: 'date', value: p.date || todayISO() })}
        ${field({ id: 'purchase-size', label: 'Bottle size (ml) *', type: 'number', value: p.bottleSize ?? defaultSize, min: 0.5, step: 0.5, required: true })}
        ${field({ id: 'purchase-quantity', label: 'Number of bottles *', type: 'number', value: p.quantity ?? 1, min: 1, step: 1, required: true, hint: 'One batch can contain several bottles' })}
        ${field({ id: 'purchase-price', label: 'Price per bottle (Rs) *', type: 'number', value: p.purchasePrice ?? defaultPrice, min: 0, step: 1, required: true, hint: 'Cost of one bottle — total is price × bottles' })}
        <div class="form-field span-2">
          <label>Remaining per bottle when received</label>
          <div class="input-sync-row">
            <div class="form-field"><label for="purchase-initial-ml">Millilitres</label><input id="purchase-initial-ml" type="number" min="0" step="0.5" value="${defaultInitial}" /></div>
            <span class="sync-arrow">↔</span>
            <div class="form-field"><label for="purchase-initial-pct">Percentage</label><input id="purchase-initial-pct" type="number" min="0" max="100" step="0.5" value="${defaultPct}" /></div>
          </div>
          <span class="form-hint">Full bottles usually arrive at 100%. This adds directly to the perfume's available stock.</span>
        </div>
        ${selectField({ id: 'purchase-supplier', label: 'Supplier', options: [['', 'No supplier'], ...state.suppliers.map((s) => [s.id, s.name])], value: defaultSupplier })}
        ${textareaField({ id: 'purchase-notes', label: 'Notes', value: p.notes || '', placeholder: 'Deal, batch info, payment terms…' })}
      </div>
      <div class="calc-panel" id="purchase-calc"><p class="calc-panel-title">Automatic calculation</p>
        <div class="calc-row"><span>Total invested</span><strong id="purchase-total">${currency(round(num(p.purchasePrice ?? defaultPrice) * num(p.quantity ?? 1)))}</strong></div>
        <div class="calc-row"><span>New capacity for this perfume</span><strong id="purchase-capacity"></strong></div>
      </div>
      <div class="form-actions">
        <button type="button" class="button button-quiet" data-action="close-modal">Cancel</button>
        ${purchase ? '<button type="button" class="button button-danger" data-action="delete-purchase" data-purchase-id="' + purchase.id + '">' + icon('trash') + ' Delete</button>' : ''}
        <button type="submit" class="button button-primary">${icon('check')} ${purchase ? 'Save changes' : 'Record purchase'}</button>
      </div>
    </form>
  `, 'modal-wide');
  const sizeInput = $('#purchase-size');
  const mlInput = $('#purchase-initial-ml');
  const pctInput = $('#purchase-initial-pct');
  const sync = (source) => {
    const size = num(sizeInput.value);
    if (size <= 0) return;
    if (source === 'ml') pctInput.value = round((num(mlInput.value) / size) * 100, 1);
    else mlInput.value = round((num(pctInput.value) / 100) * size, 1);
  };
  mlInput.addEventListener('input', () => sync('ml'));
  pctInput.addEventListener('input', () => sync('pct'));
  const updateCalc = () => {
    const qty = Math.max(1, num($('#purchase-quantity').value) || 1);
    const price = num($('#purchase-price').value);
    const target = getPerfume($('#purchase-perfume').value);
    $('#purchase-total').textContent = currency(round(price * qty));
    const added = round(num($('#purchase-size').value) * qty - (purchase ? purchaseCapacityMl(purchase) : 0));
    $('#purchase-capacity').textContent = target ? formatMl(round(capacityMl(target) + added)) : '—';
  };
  ['purchase-quantity', 'purchase-price', 'purchase-size', 'purchase-perfume'].forEach((id) => $(`#${id}`).addEventListener('input', updateCalc));
  updateCalc();
  $('#purchase-form').addEventListener('submit', (event) => savePurchase(event, purchase));
}

function savePurchase(event, editing) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFieldErrors(form);
  const perfumeId = $('#purchase-perfume').value;
  const values = {
    perfumeId,
    date: $('#purchase-date').value,
    bottleSize: num($('#purchase-size').value),
    quantity: num($('#purchase-quantity').value),
    purchasePrice: num($('#purchase-price').value),
    initialRemainingMl: num($('#purchase-initial-ml').value),
    supplierId: $('#purchase-supplier').value,
    notes: $('#purchase-notes').value.trim(),
  };
  const errors = [];
  if (!perfumeId || !getPerfume(perfumeId)) { fieldError('purchase-perfume', 'Select a perfume.'); errors.push('perfume'); }
  if (!(values.bottleSize > 0)) { fieldError('purchase-size', 'Bottle size must be greater than zero.'); errors.push('size'); }
  if (!(values.quantity >= 1)) { fieldError('purchase-quantity', 'Quantity must be at least 1.'); errors.push('qty'); }
  if (!(values.purchasePrice >= 0)) { fieldError('purchase-price', 'Price cannot be negative.'); errors.push('price'); }
  if (values.initialRemainingMl < 0 || values.initialRemainingMl > values.bottleSize) { fieldError('purchase-initial-ml', `Remaining per bottle must be between 0 and ${values.bottleSize} ml.`); errors.push('initial'); }
  if (!values.date || !isValidDate(values.date)) { fieldError('purchase-date', 'Enter a valid date.'); errors.push('date'); }
  if (values.date && dateTimestamp(values.date) > dateTimestamp(todayISO())) { fieldError('purchase-date', 'Date cannot be in the future.'); errors.push('date'); }
  if (errors.length) { showFormError(form, 'Please fix the highlighted fields.'); return; }
  if (editing) {
    const purchase = getPurchase(editing.id);
    if (!purchase) return;
    Object.assign(purchase, values);
    saveData(); closeModal(); toast('Purchase updated — inventory recalculated.');
  } else {
    state.purchases.push({ id: uid('purchase'), ...values, createdAt: Date.now() });
    saveData(); closeModal(); toast('Purchase recorded — inventory updated.');
  }
  render();
}

function deletePurchase(purchaseId) {
  const purchase = getPurchase(purchaseId);
  if (!purchase) return;
  const perfume = getPerfume(purchase.perfumeId);
  confirmAction({
    title: 'Delete this purchase?',
    message: `${num(purchase.quantity)} bottle${num(purchase.quantity) > 1 ? 's' : ''} (${formatMl(purchaseInitialMl(purchase))} of stock) will be removed from ${escapeHTML(perfume?.name || 'this perfume')}. Sales already recorded stay in the ledger. This cannot be undone.`,
    confirmLabel: 'Delete purchase',
    onConfirm: () => {
      state.purchases = state.purchases.filter((p) => p.id !== purchaseId);
      saveData(); closeModal(); toast('Purchase deleted — inventory reduced.');
      render();
    },
  });
}

/* ==========================================================================
   Settings
   ========================================================================== */

function renderSettings() {
  const s = state.settings;
  return `
    ${pageHeader({ eyebrow: 'Configuration', title: 'Tune your atelier.', copy: 'Set stock alert thresholds, choose the look, and manage your data.' })}
    <section class="settings-grid">
      <article class="panel settings-card">
        <div class="panel-heading"><div><p class="eyebrow">Inventory alerts</p><h3>Stock thresholds</h3></div></div>
        <div class="settings-body">
          <div class="threshold-row">
            <div class="threshold-field"><span>Healthy above</span><input type="number" id="setting-healthy" min="1" max="100" value="${num(s.healthyThreshold)}" /><small class="threshold-hint">Above this % = Healthy</small></div>
            <div class="threshold-field"><span>Almost empty below</span><input type="number" id="setting-low" min="0" max="99" value="${num(s.lowThreshold)}" /><small class="threshold-hint">Below this % = Almost empty</small></div>
          </div>
          <p class="threshold-hint">Everything between the two is “Running low”. Thresholds only power visual alerts — they never change your stock automatically.</p>
          <div class="form-actions"><button class="button button-primary" data-action="save-thresholds">${icon('check')} Save thresholds</button></div>
        </div>
      </article>
      <article class="panel settings-card">
        <div class="panel-heading"><div><p class="eyebrow">Appearance</p><h3>Theme</h3></div></div>
        <div class="settings-body">
          <div class="setting-row"><div class="setting-copy"><strong>Dark mode</strong><p>Invert the workspace to white ink on charcoal paper.</p></div><label class="toggle"><input type="checkbox" id="theme-switch" ${s.theme === 'dark' ? 'checked' : ''} /><span class="toggle-track"></span></label></div>
        </div>
      </article>
      <article class="panel settings-card">
        <div class="panel-heading"><div><p class="eyebrow">Data management</p><h3>Backup, import &amp; export</h3></div></div>
        <div class="settings-body">
          <div class="data-action-grid">
            <button class="button button-secondary" data-action="export-all">${icon('download')} Export all data (JSON)</button>
            <button class="button button-secondary" data-action="import-data">${icon('upload')} Import data (JSON)</button>
            <button class="button button-secondary" data-action="export-sales-csv">${icon('download')} Sales CSV</button>
            <button class="button button-secondary" data-action="export-inventory-csv">${icon('download')} Inventory CSV</button>
            <button class="button button-secondary" data-action="export-expenses-csv">${icon('download')} Expenses CSV</button>
            <button class="button button-secondary" data-action="export-suppliers-csv">${icon('download')} Suppliers CSV</button>
            <button class="button button-secondary" data-action="export-purchases-csv">${icon('download')} Purchases CSV</button>
          </div>
          <p class="threshold-hint">CSV exports are for spreadsheets. The JSON backup includes everything — records, inventory history and settings.</p>
        </div>
      </article>
      <article class="panel settings-card danger-zone">
        <div class="panel-heading"><div><p class="eyebrow">Danger zone</p><h3>Reset &amp; erase</h3></div></div>
        <div class="settings-body">
          <div class="setting-row"><div class="setting-copy"><strong>Reset demo data</strong><p>Restore the sample perfumes, sales and expenses to explore the full workflow again.</p></div><button class="button button-secondary button-small" data-action="reset-demo">Reset demo</button></div>
          <div class="setting-row"><div class="setting-copy"><strong>Clear all data</strong><p>Remove every record from this browser. Export a backup first.</p></div><button class="button button-danger button-small" data-action="clear-all-data">Clear everything</button></div>
        </div>
      </article>
      <article class="panel settings-card" style="grid-column: 1 / -1;">
        <div class="settings-body" style="padding-top: 16px;">
          <p class="threshold-hint" style="max-width: 76ch;">Atilier Essence Manager keeps everything in your browser’s local storage, so data survives refreshes and restarts. Records are structured so the app can move to a real backend later. Currency is Pakistani Rupees (Rs).</p>
        </div>
      </article>
    </section>
  `;
}

function saveThresholds() {
  const healthy = num($('#setting-healthy').value);
  const low = num($('#setting-low').value);
  if (healthy <= low || healthy > 100 || low < 0) { toast('Healthy threshold must be above the “almost empty” threshold, within 0–100.', 'error'); return; }
  state.settings.healthyThreshold = healthy;
  state.settings.lowThreshold = low;
  saveData(); render(); toast('Thresholds saved.');
}

function setTheme(theme) {
  state.settings.theme = theme;
  saveData();
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  render();
}

/* ==========================================================================
   Data management
   ========================================================================== */

function downloadFile(filename, content, mime = 'text/plain') {
  const blob = new Blob(['\uFEFF' + content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvEscape(value) {
  const string = String(value ?? '');
  return /[",\n]/.test(string) ? `"${string.replaceAll('"', '""')}"` : string;
}

function exportSalesCSV() {
  const header = ['Date', 'Perfume', 'Brand', 'Decant size (ml)', 'Quantity', 'Revenue', 'Perfume cost', 'Bottle cost', 'Packaging', 'Shipping', 'Other', 'Total cost', 'Profit', 'Margin %', 'Payment status', 'Customer / reference', 'Notes'];
  const rows = [...state.sales].sort((a, b) => dateTimestamp(a.date) - dateTimestamp(b.date)).map((sale) => {
    const perfume = getPerfume(sale.perfumeId);
    return [sale.date, perfume?.name || 'Deleted perfume', perfume?.brand || '', sale.decantSize, sale.quantity, sale.revenue, sale.perfumeCost, sale.bottleCost, sale.packagingCost, sale.shippingCost, sale.otherCosts, sale.totalCost, sale.profit, sale.margin, sale.paymentStatus, sale.customerRef, sale.notes].map(csvEscape).join(',');
  });
  downloadFile(`atilier-sales-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
  toast('Sales exported as CSV.');
}

function exportInventoryCSV() {
  const header = ['Name', 'Brand', 'Bottle size (ml)', 'Total capacity (ml)', 'Bottles', 'Stock invested', 'Purchase date', 'Remaining (ml)', 'Remaining %', 'Cost per ml', 'Supplier', 'Notes'];
  const rows = state.perfumes.map((p) => {
    const supplier = getSupplier(p.supplierId);
    return [p.name, p.brand, p.bottleSize, capacityMl(p), purchaseCount(p), totalStockSpent(p.id), p.purchaseDate, remainingMl(p), inventoryPercent(p), round(costPerMl(p), 2), supplier?.name || '', p.notes].map(csvEscape).join(',');
  });
  downloadFile(`atilier-inventory-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
  toast('Inventory exported as CSV.');
}

function exportPurchasesCSV() {
  const header = ['Date', 'Perfume', 'Brand', 'Bottle size (ml)', 'Quantity', 'Remaining at receipt (ml)', 'Price per bottle', 'Total', 'Supplier', 'Notes'];
  const rows = [...state.purchases].sort((a, b) => dateTimestamp(a.date) - dateTimestamp(b.date)).map((p) => {
    const perfume = getPerfume(p.perfumeId);
    const supplier = getSupplier(p.supplierId);
    return [p.date, perfume?.name || 'Deleted perfume', perfume?.brand || '', p.bottleSize, p.quantity, p.initialRemainingMl, p.purchasePrice, round(num(p.purchasePrice) * num(p.quantity)), supplier?.name || '', p.notes].map(csvEscape).join(',');
  });
  downloadFile(`atilier-purchases-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
  toast('Purchases exported as CSV.');
}

function exportExpensesCSV() {
  const header = ['Date', 'Name', 'Category', 'Amount', 'Supplier', 'Notes'];
  const rows = [...state.expenses].sort((a, b) => dateTimestamp(a.date) - dateTimestamp(b.date)).map((e) => {
    const supplier = getSupplier(e.supplierId);
    return [e.date, e.name, e.category, e.amount, supplier?.name || '', e.notes].map(csvEscape).join(',');
  });
  downloadFile(`atilier-expenses-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
  toast('Expenses exported as CSV.');
}

function exportSuppliersCSV() {
  const header = ['Name', 'Contact', 'Platform', 'Categories', 'Typical price', 'Min order', 'Shipping cost', 'Reliability', 'Quality', 'Last order date', 'Notes'];
  const rows = state.suppliers.map((s) => [s.name, s.contact, s.platform, s.categories, s.typicalPrice, s.minOrder, s.shippingCost, s.reliability, s.quality, s.lastOrderDate, s.notes].map(csvEscape).join(','));
  downloadFile(`atilier-suppliers-${todayISO()}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv');
  toast('Suppliers exported as CSV.');
}

function exportAllData() {
  downloadFile(`atilier-backup-${todayISO()}.json`, JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2), 'application/json');
  toast('Full backup exported.');
}

function importData() {
  $('#import-file').value = '';
  $('#import-file').click();
}

function handleImportFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const data = normalizeData(parsed);
      confirmAction({
        title: 'Import this data?',
        message: `This replaces everything currently stored with ${data.perfumes.length} perfumes, ${data.sales.length} sales, ${data.suppliers.length} suppliers and ${data.expenses.length} expenses. Export a backup first if you want to keep the current data.`,
        confirmLabel: 'Import & replace',
        onConfirm: () => { state = data; saveData(); render(); toast('Data imported successfully.'); },
      });
    } catch (error) {
      toast('Could not read that file — it must be a JSON backup.', 'error');
    }
  };
  reader.readAsText(file);
}

function resetDemo() {
  confirmAction({
    title: 'Reset the demo?',
    message: 'Your current records will be replaced with the sample demo data. Anything you entered will be lost.',
    confirmLabel: 'Reset demo data',
    onConfirm: () => { state = createSeedData(); resetUi(); saveData(); setRoute('dashboard'); toast('Demo data restored.'); },
  });
}

function clearAllData() {
  confirmAction({
    title: 'Erase everything?',
    message: 'All perfumes, sales, suppliers, expenses and settings will be permanently removed from this browser.',
    confirmLabel: 'Erase all data',
    onConfirm: () => { state = normalizeData({}); state.isDemo = false; resetUi(); saveData(); setRoute('dashboard'); toast('All data cleared.', 'warning'); },
  });
}

/* ==========================================================================
   Global search
   ========================================================================== */

let searchResults = [];
let searchIndex = -1;

function openGlobalSearch() {
  openModal(`
    <div class="modal search-modal">
      <div class="search-modal-head"><label class="search-modal-input">${icon('search')}<input id="global-search-input" type="search" placeholder="Search perfumes, suppliers, sales, expenses…" autocomplete="off" /></label></div>
      <div class="search-results" id="search-results"><div class="search-empty">Start typing to search your atelier.</div></div>
    </div>
  `, 'search-modal');
  const input = $('#global-search-input');
  input.focus();
  input.addEventListener('input', () => renderSearchResults(input.value));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); moveSearchSelection(1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); moveSearchSelection(-1); }
    if (event.key === 'Enter') { event.preventDefault(); const item = searchResults[searchIndex]; if (item) { closeModal(); item.run(); } }
  });
}

function renderSearchResults(query) {
  const q = query.trim().toLowerCase();
  const results = $('#search-results');
  if (!results) return;
  if (!q) { results.innerHTML = '<div class="search-empty">Start typing to search your atelier.</div>'; searchResults = []; return; }
  const perfumeResults = state.perfumes.filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(q)).map((p) => ({ type: 'Perfume', title: p.name, sub: `${p.brand} · ${formatMl(remainingMl(p))} left`, em: percentage(inventoryPercent(p)), run: () => openPerfume(p.id), icon: 'bottle' }));
  const supplierResults = state.suppliers.filter((s) => `${s.name} ${s.platform} ${s.categories}`.toLowerCase().includes(q)).map((s) => ({ type: 'Supplier', title: s.name, sub: s.platform || 'Supplier', em: formatShortDate(s.lastOrderDate), run: () => openSupplierDetail(s.id), icon: 'users' }));
  const saleResults = state.sales.filter((s) => `${getPerfume(s.perfumeId)?.name || ''} ${s.customerRef || ''} ${s.paymentStatus}`.toLowerCase().includes(q)).map((s) => ({ type: 'Sale', title: `${getPerfume(s.perfumeId)?.name || 'Sale'} · ${formatDate(s.date)}`, sub: s.customerRef || 'No reference', em: currency(s.revenue), run: () => openSaleDetail(s.id), icon: 'receipt' }));
  const expenseResults = state.expenses.filter((e) => `${e.name} ${e.category} ${e.notes || ''}`.toLowerCase().includes(q)).map((e) => ({ type: 'Expense', title: e.name, sub: `${e.category} · ${formatDate(e.date)}`, em: currency(e.amount), run: () => { closeModal(); setRoute('expenses'); }, icon: 'wallet' }));
  const purchaseResults = state.purchases.filter((p) => `${getPerfume(p.perfumeId)?.name || ''} ${p.notes || ''}`.toLowerCase().includes(q)).map((p) => ({ type: 'Purchase', title: `Restock · ${getPerfume(p.perfumeId)?.name || 'perfume'}`, sub: `${num(p.bottleSize)}ml × ${num(p.quantity)} · ${formatDate(p.date)}`, em: currency(round(num(p.purchasePrice) * num(p.quantity))), run: () => { closeModal(); setRoute('purchases'); }, icon: 'box' })).slice(0, 6);
  searchResults = [...perfumeResults, ...supplierResults, ...saleResults, ...expenseResults, ...purchaseResults].slice(0, 24);
  searchIndex = searchResults.length ? 0 : -1;
  if (!searchResults.length) { results.innerHTML = `<div class="search-empty">No results for “${escapeHTML(query)}”.</div>`; return; }
  const groups = {};
  searchResults.forEach((r) => { (groups[r.type] = groups[r.type] || []).push(r); });
  let flatIndex = 0;
  results.innerHTML = Object.entries(groups).map(([type, items]) => `
    <div class="search-group"><div class="search-group-title">${type}</div>${items.map((item) => `<button class="search-result" data-search-index="${flatIndex++}"><span class="result-icon">${icon(item.icon)}</span><span class="result-copy"><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.sub)}</small></span><em>${item.em}</em></button>`).join('')}</div>`).join('');
  results.querySelectorAll('.search-result').forEach((btn) => btn.addEventListener('click', () => {
    const item = searchResults[num(btn.dataset.searchIndex)];
    if (item) { closeModal(); item.run(); }
  }));
  updateSearchSelection();
}

function moveSearchSelection(step) {
  if (!searchResults.length) return;
  searchIndex = (searchIndex + step + searchResults.length) % searchResults.length;
  updateSearchSelection();
}

function updateSearchSelection() {
  $$('.search-result').forEach((btn) => btn.classList.toggle('selected', num(btn.dataset.searchIndex) === searchIndex));
  const selected = $('.search-result.selected');
  if (selected && typeof selected.scrollIntoView === 'function') selected.scrollIntoView({ block: 'nearest' });
}

/* ==========================================================================
   Event binding & boot
   ========================================================================== */

function bindGlobalEvents() {
  document.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action], [data-route]');
    if (!actionEl || actionEl.closest('.toast')) return;
    const route = actionEl.dataset.route;
    if (route) { setRoute(route); return; }
    const action = actionEl.dataset.action;
    const perfumeId = actionEl.dataset.perfumeId;
    const saleId = actionEl.dataset.saleId;
    const supplierId = actionEl.dataset.supplierId;
    const expenseId = actionEl.dataset.expenseId;
    const purchaseId = actionEl.dataset.purchaseId;
    switch (action) {
      case 'close-modal': closeModal(); break;
      case 'open-perfume': openPerfume(perfumeId); break;
      case 'open-perfume-form': openPerfumeForm(); break;
      case 'open-perfume-edit': openPerfumeForm(perfumeId); break;
      case 'delete-perfume': deletePerfume(perfumeId); break;
      case 'open-stock-adjust': openStockAdjust(perfumeId); break;
      case 'open-purchase-form': openPurchaseForm({ perfumeId }); break;
      case 'open-purchase-edit': openPurchaseForm({ purchaseId }); break;
      case 'delete-purchase': deletePurchase(purchaseId); break;
      case 'open-sale-form': openSaleForm({ perfumeId }); break;
      case 'open-sale-detail': openSaleDetail(saleId); break;
      case 'open-sale-edit': openSaleForm({ saleId }); break;
      case 'delete-sale': deleteSale(saleId); break;
      case 'open-supplier-form': openSupplierForm(); break;
      case 'open-supplier-edit': openSupplierForm(supplierId); break;
      case 'open-supplier-detail': openSupplierDetail(supplierId); break;
      case 'delete-supplier': deleteSupplier(supplierId); break;
      case 'open-expense-form': openExpenseForm(); break;
      case 'open-expense-edit': openExpenseForm(expenseId); break;
      case 'delete-expense': deleteExpense(expenseId); break;
      case 'set-dashboard-range': ui.dashboardRange = actionEl.dataset.range; render(); break;
      case 'set-dashboard-metric': ui.dashboardMetric = actionEl.dataset.metric; render(); break;
      case 'set-analytics-range': ui.analyticsRange = actionEl.dataset.range; render(); break;
      case 'set-stock-filter': ui.inventoryStockFilter = actionEl.dataset.filter; render(); break;
      case 'set-expense-category': ui.expenseCategory = actionEl.dataset.category; render(); break;
      case 'clear-sales-filters': ui.salesSearch = ''; ui.salesPerfume = 'all'; ui.salesStatus = 'all'; ui.salesProfit = 'all'; ui.salesDateFrom = ''; ui.salesDateTo = ''; ui.salesSort = 'date-desc'; render(); break;
      case 'sales-page': ui.salesPage = num(actionEl.dataset.page); render(); break;
      case 'back-inventory': setRoute('inventory'); break;
      case 'export-sales-csv': exportSalesCSV(); break;
      case 'export-inventory-csv': exportInventoryCSV(); break;
      case 'export-expenses-csv': exportExpensesCSV(); break;
      case 'export-suppliers-csv': exportSuppliersCSV(); break;
      case 'export-purchases-csv': exportPurchasesCSV(); break;
      case 'export-all': exportAllData(); break;
      case 'import-data': importData(); break;
      case 'reset-demo': resetDemo(); break;
      case 'clear-all-data': clearAllData(); break;
      case 'save-thresholds': saveThresholds(); break;
      case 'set-theme': setTheme(state.settings.theme === 'dark' ? 'light' : 'dark'); break;
      case 'open-global-search': openGlobalSearch(); break;
    }
  });

  const uiKey = (kebab) => kebab.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

  document.addEventListener('input', (event) => {
    const input = event.target;
    if (!input.matches || !input.matches('[data-input]')) return;
    const key = uiKey(input.dataset.input);
    ui[key] = input.value;
    const isTextSearch = ['inventory-search', 'supplier-search', 'expense-search', 'sales-search', 'purchase-search'].includes(input.dataset.input);
    const cursor = input.selectionStart;
    window.clearTimeout(window.__searchDebounce);
    window.__searchDebounce = window.setTimeout(() => {
      if (isTextSearch && ['inventory', 'suppliers', 'expenses', 'sales', 'purchases'].includes(currentRoute)) {
        render();
        const el = document.querySelector(`[data-input="${input.dataset.input}"]`);
        if (el) { el.focus(); el.setSelectionRange(cursor, cursor); }
      }
    }, 140);
  });

  document.addEventListener('change', (event) => {
    const input = event.target;
    if (input.id === 'theme-switch') { setTheme(input.checked ? 'dark' : 'light'); return; }
    if (!input.matches || !input.matches('[data-input]')) return;
    ui[uiKey(input.dataset.input)] = input.value;
    if (['sales-sort', 'sales-perfume', 'sales-status', 'sales-profit', 'sales-date-from', 'sales-date-to'].includes(input.dataset.input)) ui.salesPage = 1;
    render();
  });

  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openGlobalSearch(); return; }
    if (event.key === 'Escape') { closeModal(); }
  });

  $('#menu-button').addEventListener('click', () => { $('#sidebar').classList.toggle('is-open'); $('#mobile-scrim').classList.toggle('is-visible'); });
  $('#mobile-scrim').addEventListener('click', () => { $('#sidebar').classList.remove('is-open'); $('#mobile-scrim').classList.remove('is-visible'); });
  $('#global-search').addEventListener('click', () => openGlobalSearch());
  $('#theme-toggle').addEventListener('click', () => setTheme(state.settings.theme === 'dark' ? 'light' : 'dark'));
  $('#reset-demo-mini').addEventListener('click', () => resetDemo());
  $('#profile-button').addEventListener('click', () => setRoute('settings'));
  $('#import-file').addEventListener('change', handleImportFile);
}

function boot() {
  document.documentElement.dataset.theme = state.settings.theme || 'light';
  document.documentElement.style.colorScheme = state.settings.theme || 'light';
  bindGlobalEvents();
  render();
}

boot();
