const { query } = require('./db');

// Escape data before putting it in HTML
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Number with thousands separators
const num = (v, digits = 0) =>
  v == null ? '-' : Number(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// The file's performance values are GFlop/s; 1 PFlop/s = 1,000,000 GFlop/s
const pflops = (v) => (v == null ? '-' : num(v / 1e6, 2));

// A horizontal bar with its percentage, for use inside a table cell.
// { html } marks a cell that is already HTML, so table() does not escape it again.
const bar = (percent, largest) => ({
  html: `<span class="bar" style="width:${((8 * percent) / largest).toFixed(2)}rem"></span>${num(percent, 1)}%`,
});
const cell = (c) => c?.html ?? esc(c);

function table(headers, rows) {
  if (!rows.length) return '<p class="empty">No results.</p>';
  const head = headers.map((h) => `<th>${esc(h)}</th>`).join('');
  const body = rows.map((r) => `<tr>${r.map((c) => `<td>${cell(c)}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

const options = (rows, selected) => rows.map((r) =>
  `<option value="${esc(r.id)}"${r.id === selected ? ' selected' : ''}>${esc(r.label)}</option>`).join('');

const listLabel = (r) => `${r.year}-${String(r.month).padStart(2, '0')}`;

const listOptions = async () => options(await query(
  `SELECT list_id AS id, CONCAT(year, '-', LPAD(month, 2, '0')) AS label
   FROM top500_list ORDER BY year DESC, month DESC`));

module.exports = { esc, num, pflops, bar, table, options, listLabel, listOptions };
