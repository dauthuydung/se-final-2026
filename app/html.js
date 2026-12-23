const { query } = require('./db');

// Escape data before putting it in HTML
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Number with thousands separators
const num = (v, digits = 0) =>
  v == null ? '-' : Number(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// The file's performance values are GFlop/s; 1 PFlop/s = 1,000,000 GFlop/s
const pflops = (v) => (v == null ? '-' : num(v / 1e6, 2));

// A horizontal bar with a label, for use inside a table cell. The label is the percentage by default.
// { html } marks a cell that is already HTML, so table() does not escape it again.
const bar = (value, largest, label = `${num(value, 1)}%`) => ({
  html: `<span class="bar" style="width:${((8 * value) / largest).toFixed(2)}rem"></span>${esc(label)}`,
});
const cell = (c) => c?.html ?? esc(c);

function table(headers, rows) {
  if (!rows.length) return '<p class="empty">No results.</p>';
  // Columns that hold only numbers are aligned right, so the digits line up
  const align = headers.map((_, i) => (rows.every((r) => /^(-|[\d,.]+)$/.test(r[i])) ? ' class="num"' : ''));
  const head = headers.map((h, i) => `<th${align[i]}>${esc(h)}</th>`).join('');
  const body = rows.map((r) => `<tr>${r.map((c, i) => `<td${align[i]}>${cell(c)}</td>`).join('')}</tr>`).join('');
  return `<div class="table"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

const options = (rows, selected) => rows.map((r) =>
  `<option value="${esc(r.id)}"${r.id === selected ? ' selected' : ''}>${esc(r.label)}</option>`).join('');

const listLabel = (r) => `${r.year}-${String(r.month).padStart(2, '0')}`;

const listOptions = async () => options(await query(
  `SELECT list_id AS id, CONCAT(year, '-', LPAD(month, 2, '0')) AS label
   FROM top500_list ORDER BY year DESC, month DESC`));

module.exports = { esc, num, pflops, bar, table, options, listLabel, listOptions };
