/* End-to-end workflow test for Atilier Essence Manager.
 * Loads the built single-file index.html into jsdom and exercises the full
 * business workflow: seed data, add perfume, ml<->% sync, record sale with
 * verified math, inventory deduction, insufficient-stock guard, edit/delete
 * sale with inventory restore, suppliers, expenses, settings, search, export.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const INDEX = path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(INDEX, 'utf8');

let failures = 0;
let passed = 0;
const check = (name, condition, detail = '') => {
  if (condition) { passed++; console.log(`  \u2713 ${name}`); }
  else { failures++; console.log(`  \u2717 FAIL: ${name} ${detail}`); }
};

const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true });
const { window } = dom;
const { document } = window;
const w = window;

// Stubs jsdom lacks
w.URL.createObjectURL = () => 'blob:test';
w.URL.revokeObjectURL = () => {};
let downloaded = '';
document.addEventListener('click', (e) => {
  if (e.target && e.target.tagName === 'A' && e.target.download) downloaded = e.target.download;
}, true);

const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
const setInput = (el, value) => { el.value = value; el.dispatchEvent(new window.Event('input', { bubbles: true })); };
const submit = (form) => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const state = () => w.eval('state');
const storage = () => JSON.parse(window.localStorage.getItem('atilier-essence-manager.v1'));

(async () => {
  console.log('Boot & seed data');
  check('app boots to dashboard', $('.metric-card') !== null, 'no metric cards rendered');
  check('seed has 6 perfumes', state().perfumes.length === 6, `got ${state().perfumes.length}`);
  check('seed has 16 sales', state().sales.length === 16, `got ${state().sales.length}`);
  check('seed has 3 suppliers', state().suppliers.length === 3);
  check('seed has 5 expenses', state().expenses.length === 5, `got ${state().expenses.length}`);
  check('seed has 7 purchase batches', state().purchases.length === 7, `got ${state().purchases.length}`);
  check('8 dashboard metric cards', $$('.metric-card').length === 8, `got ${$$('.metric-card').length}`);
  check('demo banner visible', $('.demo-banner') !== null);
  check('recent sales table shows 5 rows', $$('.sales-preview-panel tbody tr').length === 5);
  check('inventory alert count badge', $('#inventory-count').textContent !== '');
  check('best seller columns (3)', $$('.best-seller-card').length === 3);

  // Analytics sanity from seed
  const totals = w.analytics('all');
  const manualRevenue = state().sales.reduce((s, x) => s + x.revenue, 0);
  check('analytics revenue equals sum of sales', Math.abs(totals.revenue - manualRevenue) < 0.01, `${totals.revenue} vs ${manualRevenue}`);
  check('net profit = gross profit - expenses', Math.abs(totals.netProfit - (totals.grossProfit - totals.expensesTotal)) < 0.01);
  check('inventory value computed', totals.inventoryValue > 0);
  check('margin formula correct', Math.abs(totals.profitMargin - (totals.grossProfit / totals.revenue * 100)) < 0.1);

  console.log('Pure calculation: the spec example');
  const khamrah = state().perfumes.find((p) => p.name === 'Khamrah');
  check('Khamrah: Rs 3000 / 100ml → Rs 30/ml', Math.abs(w.costPerMl(khamrah) - 30) < 0.001, w.costPerMl(khamrah));
  const example = w.createSale({
    perfumeId: khamrah.id, date: '2026-01-01', decantSize: 5, quantity: 1, sellingPrice: 400, bottleCost: 200,
  }, state().perfumes);
  check('revenue = 400', example.revenue === 400, example.revenue);
  check('perfume cost = 150 (5ml × 30)', example.perfumeCost === 150, example.perfumeCost);
  check('total cost = 350 (150 + 200)', example.totalCost === 350, example.totalCost);
  check('profit = 50', example.profit === 50, example.profit);
  check('margin = 12.5%', Math.abs(example.margin - 12.5) < 0.01, example.margin);

  console.log('Add perfume via form');
  const beforeAdd = state().perfumes.length;
  w.openPerfumeForm();
  const pForm = $('#perfume-form');
  check('perfume form opens', pForm !== null);
  setInput($('#perfume-name'), 'Test Noir');
  setInput($('#perfume-brand'), 'Atelier Test');
  setInput($('#perfume-size'), 100);
  setInput($('#perfume-price'), 2500);
  setInput($('#perfume-remaining-ml'), 73);
  check('ml → % syncs to 73', $('#perfume-remaining-pct').value === '73', $('#perfume-remaining-pct').value);
  setInput($('#perfume-remaining-pct'), 50);
  check('% → ml syncs to 50', $('#perfume-remaining-ml').value === '50', $('#perfume-remaining-ml').value);
  setInput($('#perfume-remaining-ml'), 73);
  submit(pForm);
  check('perfume added', state().perfumes.length === beforeAdd + 1);
  const noir = state().perfumes.find((p) => p.name === 'Test Noir');
  check('perfume saved with remaining 73ml', w.remainingMl(noir) === 73, w.remainingMl(noir));
  check('cost per ml = 25', Math.abs(w.costPerMl(noir) - 25) < 0.001);
  check('adding a perfume records its first purchase', state().purchases.length === 8, state().purchases.length);

  console.log('Validation: bad perfume rejected');
  w.openPerfumeForm();
  setInput($('#perfume-name'), '');
  setInput($('#perfume-brand'), '');
  submit($('#perfume-form'));
  check('empty name/brand rejected', $('.field-error') !== null && state().perfumes.length === beforeAdd + 1);

  console.log('Record a sale (auto-deduct + verified math)');
  const khamrahRemainingBefore = w.remainingMl(khamrah);
  const salesBefore = state().sales.length;
  w.openSaleForm({ perfumeId: khamrah.id });
  const sForm = $('#sale-form');
  check('sale form opens', sForm !== null);
  setInput($('#sale-decant'), 5);
  setInput($('#sale-quantity'), 1);
  setInput($('#sale-price'), 400);
  setInput($('#sale-bottle'), 200);
  setInput($('#sale-ref'), 'TEST-ORD-1 · Qa');
  submit(sForm);
  check('sale recorded', state().sales.length === salesBefore + 1);
  const newSale = state().sales[state().sales.length - 1];
  check('sale profit = 50', newSale.profit === 50, newSale.profit);
  check('sale margin = 12.5%', Math.abs(newSale.margin - 12.5) < 0.01);
  check('inventory deducted by 5ml', w.remainingMl(khamrah) === khamrahRemainingBefore - 5, `${w.remainingMl(khamrah)} vs ${khamrahRemainingBefore - 5}`);
  const pctAfter = w.inventoryPercent(khamrah);
  check('percentage auto-updated', Math.abs(pctAfter - (w.remainingMl(khamrah) / 100 * 100)) < 0.01, pctAfter);
  check('sale stored in localStorage', storage().sales.length === state().sales.length);

  console.log('Insufficient inventory is blocked');
  const salesBeforeBlock = state().sales.length;
  w.openSaleForm({ perfumeId: khamrah.id });
  setInput($('#sale-decant'), 9999);
  setInput($('#sale-price'), 100);
  submit($('#sale-form'));
  check('sale not recorded', state().sales.length === salesBeforeBlock);
  check('clear warning shown', $('.field-error') !== null || $('.calc-warning') !== null);
  w.closeModal();

  console.log('Edit sale → inventory recalculates');
  const theSale = state().sales.find((s) => s.customerRef === 'TEST-ORD-1 · Qa');
  w.openSaleForm({ saleId: theSale.id });
  check('edit form shows the sale', $('#sale-quantity').value === '1');
  setInput($('#sale-decant'), 10); // change 5ml decant → 10ml
  setInput($('#sale-quantity'), 1);
  submit($('#sale-form'));
  check('sale edited (same id, no duplicate)', state().sales.length === salesBeforeBlock && state().sales.some((s) => s.id === theSale.id));
  check('inventory reflects 10ml used', w.remainingMl(khamrah) === khamrahRemainingBefore - 10, w.remainingMl(khamrah));

  console.log('Delete sale → inventory restored');
  w.openSaleDetail(theSale.id);
  check('sale detail modal opens', $('.sale-detail-grid') !== null);
  click($('[data-action="delete-sale"]'));
  const confirmBtn = $('#confirm-action');
  check('confirmation dialog appears', confirmBtn !== null);
  click(confirmBtn);
  check('sale deleted', !state().sales.some((s) => s.id === theSale.id));
  check('inventory restored exactly', w.remainingMl(khamrah) === khamrahRemainingBefore, w.remainingMl(khamrah));

  console.log('Stock adjustment');
  const adjustTo = 30;
  w.openStockAdjust(khamrah.id);
  setInput($('#adjust-ml'), adjustTo);
  submit($('#stock-adjust-form'));
  check('stock adjusted to 30ml', w.remainingMl(khamrah) === adjustTo, w.remainingMl(khamrah));
  check('adjustment logged', state().adjustments.some((a) => a.perfumeId === khamrah.id));

  console.log('Purchases / restocks (multi-bottle batches)');
  const noirBefore = w.remainingMl(noir);
  const purchasesBefore = state().purchases.length;
  w.openPurchaseForm({ perfumeId: noir.id });
  const buyForm = $('#purchase-form');
  check('purchase form opens', buyForm !== null);
  setInput($('#purchase-size'), 100);
  setInput($('#purchase-quantity'), 2);
  setInput($('#purchase-price'), 2600);
  setInput($('#purchase-initial-ml'), 100);
  check('ml → % syncs in purchase form', $('#purchase-initial-pct').value === '100', $('#purchase-initial-pct').value);
  submit(buyForm);
  check('purchase recorded', state().purchases.length === purchasesBefore + 1);
  check('inventory increased by 2×100ml', w.remainingMl(noir) === noirBefore + 200, w.remainingMl(noir));
  check('capacity now 300ml', w.capacityMl(noir) === 300, w.capacityMl(noir));
  check('weighted cost per ml = 7700/300', Math.abs(w.costPerMl(noir) - 7700 / 300) < 0.01, w.costPerMl(noir));
  const buyRecord = state().purchases[state().purchases.length - 1];
  w.openPurchaseForm({ purchaseId: buyRecord.id });
  check('edit purchase form opens', $('#purchase-form') !== null);
  setInput($('#purchase-quantity'), 3);
  submit($('#purchase-form'));
  check('edited purchase recalculates inventory', w.remainingMl(noir) === noirBefore + 300, w.remainingMl(noir));
  w.openPurchaseForm({ purchaseId: buyRecord.id });
  click($('[data-action="delete-purchase"]'));
  click($('#confirm-action'));
  check('purchase deleted', !state().purchases.some((p) => p.id === buyRecord.id));
  check('inventory restored after delete', w.remainingMl(noir) === noirBefore, w.remainingMl(noir));
  check('purchase persisted to localStorage', storage().purchases.length === state().purchases.length);

  console.log('Suppliers');
  const supplierCount = state().suppliers.length;
  w.openSupplierForm();
  setInput($('#supplier-name'), 'Test Oud Co');
  setInput($('#supplier-contact'), '+92 300 000 0000');
  setInput($('#supplier-categories'), 'Oud, Niche');
  setInput($('#supplier-price'), 7500);
  submit($('#supplier-form'));
  check('supplier added', state().suppliers.length === supplierCount + 1);
  const testSupplier = state().suppliers.find((s) => s.name === 'Test Oud Co');
  w.openSupplierDetail(testSupplier.id);
  check('supplier detail shows stats', $('.level-metrics') !== null);
  check('supplier detail shows contact', document.body.textContent.includes('+92 300 000 0000'));
  click($('[data-action="close-modal"]'));

  console.log('Expenses');
  const expensesBefore = state().expenses.length;
  const netBefore = w.analytics('all').netProfit;
  w.openExpenseForm();
  setInput($('#expense-name'), 'Test labels');
  setInput($('#expense-amount'), 500);
  submit($('#expense-form'));
  check('expense added', state().expenses.length === expensesBefore + 1);
  check('net profit reduced by 500', Math.abs(w.analytics('all').netProfit - (netBefore - 500)) < 0.01);
  w.openExpenseForm(state().expenses.find((e) => e.name === 'Test labels').id);
  click($('[data-action="delete-expense"]'));
  click($('#confirm-action'));
  check('expense deleted', state().expenses.length === expensesBefore);

  console.log('Settings');
  w.setRoute('settings');
  check('settings page renders', $('#setting-healthy') !== null);
  setInput($('#setting-healthy'), 50);
  setInput($('#setting-low'), 10);
  click($('[data-action="save-thresholds"]'));
  check('thresholds saved', state().settings.healthyThreshold === 50 && state().settings.lowThreshold === 10);
  const oldHealthy = state().perfumes.find((p) => p.name === 'Sheikh Al Shuyukh Luxe');
  check('thresholds change statuses', w.stockStatus(oldHealthy).key === 'low', w.stockStatus(oldHealthy).key);
  setInput($('#setting-healthy'), 10);
  setInput($('#setting-low'), 50);
  click($('[data-action="save-thresholds"]'));
  check('invalid thresholds rejected', state().settings.healthyThreshold === 50);
  w.setTheme('dark');
  check('dark theme applied', document.documentElement.dataset.theme === 'dark');
  w.setTheme('light');

  console.log('Global search');
  w.openGlobalSearch();
  const searchInput = $('#global-search-input');
  setInput(searchInput, 'khamrah');
  check('search finds perfume', document.body.textContent.includes('Khamrah') && $('#search-results').textContent.includes('Perfume'));
  setInput(searchInput, 'scent circle');
  check('search finds supplier', $('#search-results').textContent.includes('Supplier'));
  setInput(searchInput, 'xyzzy-not-found');
  check('search empty state', $('#search-results').textContent.includes('No results'));

  console.log('Exports');
  w.exportSalesCSV();
  check('sales CSV download triggered', downloaded.includes('atilier-sales-'));
  w.exportInventoryCSV();
  check('inventory CSV download triggered', downloaded.includes('atilier-inventory-'));
  w.exportExpensesCSV();
  check('expenses CSV download triggered', downloaded.includes('atilier-expenses-'));
  w.exportAllData();
  check('JSON backup download triggered', downloaded.includes('atilier-backup-'));
  check('csvEscape handles commas & quotes', w.csvEscape('a,b"c') === '"a,b""c"');

  console.log('Persistence round-trip');
  const saved = storage();
  check('localStorage has full data', saved.perfumes.length === state().perfumes.length && saved.sales.length === state().sales.length);
  const reloaded = w.normalizeData(JSON.parse(window.localStorage.getItem('atilier-essence-manager.v1')));
  check('normalizeData round-trips settings', reloaded.settings.healthyThreshold === state().settings.healthyThreshold);

  console.log('Reset demo & clear all');
  click($('#reset-demo-mini'));
  check('reset confirmation appears', $('#confirm-action') !== null);
  click($('#confirm-action'));
  check('demo restored to 6 perfumes', state().perfumes.length === 6, state().perfumes.length);
  check('demo restored to 16 sales', state().sales.length === 16);
  w.setRoute('settings');
  click($('[data-action="clear-all-data"]'));
  click($('#confirm-action'));
  check('all data cleared', state().perfumes.length === 0 && state().sales.length === 0 && state().suppliers.length === 0 && state().expenses.length === 0 && state().purchases.length === 0);

  console.log('\n' + (failures ? `FAILED: ${failures} checks failed` : `All ${passed} checks passed`));
  process.exit(failures ? 1 : 0);
})().catch((err) => { console.error('Test crashed:', err); process.exit(1); });
