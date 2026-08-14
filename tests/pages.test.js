/* Page rendering & navigation tests. */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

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

const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
const setInput = (el, value) => { el.value = value; el.dispatchEvent(new window.Event('input', { bubbles: true })); };
const submit = (form) => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
const state = () => w.eval('state');

(async () => {
  console.log('Navigation');
  const nav = (route) => click($(`[data-route="${route}"]`));

  nav('inventory');
  check('inventory page renders', $('.inventory-grid') !== null && $$('.inventory-card').length === 6);
  check('inventory summary strip', $('.inventory-summary-strip') !== null);
  check('stock filter buttons', $$('.inventory-summary-item').length === 4);

  const khamrah = state().perfumes.find((p) => p.name === 'Khamrah');
  w.openPerfume(khamrah.id);
  check('perfume detail renders', $('.perfume-hero') !== null);
  check('perfume detail shows level %', $('.big-level') !== null);
  check('movement history lists events', $$('.movement-item').length >= 5);
  check('perfume sales history rows', $$('.perfume-sales-history tbody tr').length >= 5);
  check('perfume performance stats', $$('.performance-stat-grid > div').length === 6);
  check('back link returns to inventory', (() => { click($('[data-action="back-inventory"]')); return $('.inventory-grid') !== null; })());

  nav('purchases');
  check('purchases page renders', document.body.textContent.includes('Total invested in stock') && $('.table-wrap') !== null);
  check('purchases table lists 7 batches', $$('.table-wrap tbody tr').length === 7, $$('.table-wrap tbody tr').length);
  check('purchases summary strip', $$('.expense-summary-strip > div').length === 4);

  nav('sales');
  check('sales page renders', $('.sales-ledger-panel') !== null);
  check('sales table paginated at 10', $$('.sales-table tbody tr').length === 10);
  check('pagination shows 2 pages', document.body.textContent.includes('1 / 2'));
  click($('[data-action="sales-page"][data-page="2"]'));
  check('page 2 shows remaining 6', $$('.sales-table tbody tr').length === 6);
  click($('[data-action="clear-sales-filters"]'));
  check('filters cleared', w.eval('ui.salesSort') === 'date-desc');

  // filter by perfume
  const firstSalePerfume = state().sales[0].perfumeId;
  const select = $('[data-input="sales-perfume"]');
  select.value = firstSalePerfume;
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  const expectedCount = state().sales.filter((s) => s.perfumeId === firstSalePerfume).length;
  check('perfume filter narrows results', $$('.sales-table tbody tr').length === Math.min(expectedCount, 10), `${$$('.sales-table tbody tr').length} vs ${expectedCount}`);
  w.eval('ui.salesPerfume = "all"; ui.salesStatus = "all"');

  nav('analytics');
  check('analytics page renders', $('.analytics-kpi-grid') !== null);
  check('revenue by perfume bars', $$('.analytics-section .horizontal-bar').length > 0);
  check('monthly revenue bars', $('.monthly-bars') !== null);
  check('stock watch section', $('.stock-watch-analytics') !== null);
  check('sales insights grid', $$('.insight-card').length === 4);
  click($('.analytics-range-row [data-range="30d"]'));
  check('analytics range switch works', w.eval('ui.analyticsRange') === '30d');

  nav('suppliers');
  check('suppliers page renders', $$('.supplier-card').length === 3);
  check('supplier summary strip', $$('.supplier-summary-strip > div').length === 4);
  click($('.supplier-card .supplier-card-top'));
  check('supplier detail modal opens', $('.level-metrics') !== null);
  w.closeModal();

  nav('expenses');
  check('expenses page renders', $('.expense-table') !== null);
  check('expense category chips', $$('.filter-chip-row .category-chip').length === 8);
  check('expense summary strip', $$('.expense-summary-strip > div').length === 4);
  click($('.filter-chip-row [data-category="Shipping"]'));
  check('category filter works', w.eval('ui.expenseCategory') === 'Shipping');
  w.eval('ui.expenseCategory = "all"');

  nav('settings');
  check('settings renders', $('#setting-healthy') !== null && $('.data-action-grid') !== null);

  console.log('Debounced text search keeps focus');
  w.setRoute('inventory');
  const invSearch = $('[data-input="inventory-search"]');
  setInput(invSearch, 'khamrah');
  await new Promise((r) => setTimeout(r, 300));
  check('inventory search filters cards', $$('.inventory-card').length === 1, $$('.inventory-card').length);
  check('search input keeps focus after re-render', document.activeElement === $('[data-input="inventory-search"]'));
  setInput($('[data-input="inventory-search"]'), '');
  await new Promise((r) => setTimeout(r, 300));
  check('clearing search restores all cards', $$('.inventory-card').length === 6);

  console.log('Theme toggle from topbar');
  const themeBefore = w.eval('state.settings.theme');
  click($('#theme-toggle'));
  check('topbar theme toggle flips theme', w.eval('state.settings.theme') !== themeBefore);
  click($('#theme-toggle'));
  check('theme toggles back', w.eval('state.settings.theme') === themeBefore);

  console.log('Perfume deletion with linked sales');
  w.setRoute('inventory');
  const testPerfume = state().perfumes.find((p) => p.name === 'Khamrah');
  const salesLinked = state().sales.filter((s) => s.perfumeId === testPerfume.id).length;
  w.openPerfumeForm(testPerfume.id);
  click($('[data-action="delete-perfume"]'));
  check('delete perfume asks for confirmation', $('#confirm-action') !== null);
  click($('#confirm-action'));
  check('perfume removed', !state().perfumes.some((p) => p.id === testPerfume.id));
  w.setRoute('sales');
  check('linked sales still in ledger as deleted', document.body.textContent.includes('Deleted perfume'));
  check('ledger count preserved', state().sales.length === 16 && salesLinked >= 1);

  console.log('Supplier links to perfume');
  const supplier = state().suppliers[1];
  const target = state().perfumes.find((p) => p.supplierId !== supplier.id);
  check('found a perfume not linked to target supplier', !!target);
  w.openPerfumeForm(target.id);
  const sel = $('#perfume-supplier');
  sel.value = supplier.id;
  sel.dispatchEvent(new window.Event('change', { bubbles: true }));
  setInput($('#perfume-name'), target.name);
  setInput($('#perfume-brand'), target.brand);
  submit($('#perfume-form'));
  check('perfume linked to supplier', state().perfumes.find((p) => p.id === target.id).supplierId === supplier.id);
  const stats = w.supplierStats(supplier.id);
  check('supplier stats count linked products', stats.productCount >= 1);

  console.log('Global search keyboard shortcut');
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  check('ctrl+K opens search', $('#global-search-input') !== null);
  w.closeModal();

  console.log('Demo reset from sidebar chip');
  click($('#reset-demo-mini'));
  click($('#confirm-action'));
  check('reset restores seed', state().perfumes.length === 6 && state().sales.length === 16 && state().purchases.length === 7);

  console.log('\n' + (failures ? `FAILED: ${failures} checks failed` : `All ${passed} checks passed`));
  process.exit(failures ? 1 : 0);
})().catch((err) => { console.error('Test crashed:', err); process.exit(1); });
