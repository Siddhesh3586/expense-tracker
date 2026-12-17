'use strict';
const KEY = 'expense-tracker-v1';
const THEME_KEY = 'expense-tracker-theme';
const CATEGORIES = {
  expense: [
    ['Food', '🍔'], ['Groceries', '🛒'], ['Travel', '🚌'], ['Shopping', '🛍️'],
    ['Bills', '💡'], ['Recharge', '📱'], ['Health', '💊'], ['Entertainment', '🎬'],
    ['Education', '📚'], ['Other', '📦']
  ],
  income: [
    ['Salary', '💼'], ['Freelance', '🧑‍💻'], ['Business', '🏪'],
    ['Investment', '📈'], ['Gift', '🎁'], ['Other', '📦']
  ]
};
const iconFor = (cat) => {
  for (const list of Object.values(CATEGORIES)) {
    const found = list.find(([name]) => name === cat);
    if (found) return found[1];
  }
  return '📦';
};
const $ = (id) => document.getElementById(id);
const fmt = (n) => '₹' + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
let type = 'expense';
let txs = [];
try { txs = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { txs = []; }
if (!Array.isArray(txs)) txs = [];

function save() { localStorage.setItem(KEY, JSON.stringify(txs)); }
// Smooth count-up for money figures (spring-like ease-out).
const shown = {};
function countTo(id, value, prefix = '') {
  const el = $(id);
  const from = shown[id] ?? 0;
  shown[id] = value;
  if (from === value) { el.textContent = prefix + fmt(value); return; }
  const start = performance.now();
  const duration = 750;
  function tick(now) {
    const p = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 4);
    el.textContent = prefix + fmt(from + (value - from) * eased);
    if (p < 1 && shown[id] === value) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}
function fillCategories() {
  $('category').innerHTML = CATEGORIES[type]
    .map(([name, icon]) => `<option value="${name}">${icon} ${name}</option>`).join('');
  const all = [...new Set([...CATEGORIES.expense, ...CATEGORIES.income].map(([n]) => n))];
  const current = $('filterCat').value || 'all';
  $('filterCat').innerHTML = '<option value="all">All categories</option>' +
    all.map((n) => `<option value="${n}">${iconFor(n)} ${n}</option>`).join('');
  $('filterCat').value = all.includes(current) ? current : 'all';
}
function setType(next) {
  type = next;
  $('typeExpense').classList.toggle('active', type === 'expense');
  $('typeIncome').classList.toggle('active', type === 'income');
  fillCategories();
}
function render() {
  const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const now = new Date();
  const monthExpense = txs.filter(t => {
    const d = new Date(t.date + 'T00:00:00');
    return t.type === 'expense' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((s, t) => s + t.amount, 0);
  countTo('balance', Math.abs(income - expense), income - expense < 0 ? '-' : '');
  countTo('totalIncome', income);
  countTo('totalExpense', expense);
  countTo('monthExpense', monthExpense);

  const byCat = {};
  txs.filter(t => t.type === 'expense').forEach(t => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  $('breakdown').innerHTML = rows.length ? rows.map(([cat, amt], i) => `
    <div class="bar-row" style="animation-delay:${i * 70}ms"><span>${iconFor(cat)} ${cat}</span>
      <span class="bar"><i data-w="${expense ? Math.round(amt / expense * 100) : 0}"></i></span>
      <b>${fmt(amt)}</b></div>`).join('')
    : '<p class="empty">Add an expense and its category breakdown will appear here.</p>';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('.bar i').forEach((bar) => { bar.style.width = bar.dataset.w + '%'; });
  }));

  const q = $('search').value.trim().toLowerCase();
  const cat = $('filterCat').value;
  const visible = [...txs]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .filter(t => (cat === 'all' || t.category === cat) &&
      (!q || t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)));
  $('txList').innerHTML = visible.map((t, i) => `
    <li class="tx" style="animation-delay:${Math.min(i, 8) * 55}ms">
      <span class="tx-icon">${iconFor(t.category)}</span>
      <span class="tx-main"><strong></strong><small>${t.category} · ${new Date(t.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
      <span class="tx-amt ${t.type === 'income' ? 'in' : 'out'}">${t.type === 'income' ? '+' : '-'}${fmt(t.amount)}</span>
      <button class="del" data-id="${t.id}" aria-label="Delete transaction">✕</button>
    </li>`).join('');
  // Set titles via textContent so user input can never inject HTML.
  document.querySelectorAll('.tx-main strong').forEach((el, i) => { el.textContent = visible[i].title; });
  $('empty').style.display = visible.length ? 'none' : 'block';
  $('empty').textContent = txs.length
    ? 'Nothing matches your search or filter.'
    : 'No transactions yet. Add your first one above — try “Groceries ₹850”.';
}

$('typeExpense').addEventListener('click', () => setType('expense'));
$('typeIncome').addEventListener('click', () => setType('income'));
$('search').addEventListener('input', render);
$('filterCat').addEventListener('change', render);
$('txForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('title').value.trim();
  const amount = Number($('amount').value);
  if (!title || !(amount > 0) || !$('date').value) { toast('Please fill title, amount and date'); return; }
  txs.push({ id: Date.now(), type, title, amount, category: $('category').value, date: $('date').value });
  save(); render();
  $('title').value = ''; $('amount').value = ''; $('title').focus();
  toast(type === 'income' ? 'Income added ✅' : 'Expense added ✅');
});
$('txList').addEventListener('click', (e) => {
  const btn = e.target.closest('.del'); if (!btn) return;
  txs = txs.filter(t => String(t.id) !== btn.dataset.id);
  save(); render(); toast('Transaction deleted');
});
$('clearBtn').addEventListener('click', () => {
  if (!txs.length) return;
  if (confirm('Delete all transactions? This cannot be undone.')) {
    txs = []; save(); render(); toast('All transactions cleared');
  }
});
function applyTheme(dark) {
  document.body.classList.toggle('dark', dark);
  $('themeBtn').textContent = dark ? '☀️' : '🌙';
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
}
$('themeBtn').addEventListener('click', () => applyTheme(!document.body.classList.contains('dark')));

$('date').value = new Date().toISOString().slice(0, 10);
applyTheme(localStorage.getItem(THEME_KEY) === 'dark');
setType('expense');
render();
