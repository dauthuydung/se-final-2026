// Feature 6: compare two countries over all lists (number of systems and total Rpeak)
const router = require('express').Router();
const { query } = require('../db');
const { num, pflops, table, options, listLabel } = require('../html');
const { lineChart } = require('../charts');

router.get('/', async (req, res) => {
  const countries = await query('SELECT country_id AS id, name AS label FROM country ORDER BY name');
  const idOf = (name) => countries.find((c) => c.label === name)?.id;
  res.send(`<h2>Compare two countries</h2>
    <form hx-get="/compare-countries/result" hx-target="#result" hx-trigger="load, change">
      <label>First country <select name="a">${options(countries, idOf('United States'))}</select></label>
      <label>Second country <select name="b">${options(countries, idOf('China'))}</select></label>
    </form>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  const a = Number(req.query.a) || 0;
  const b = Number(req.query.b) || 0;
  if (a === b) return res.send('<p class="error">Choose two different countries.</p>');

  // CROSS JOIN gives every list for both countries; LEFT JOIN keeps the lists with 0 systems
  const rows = await query(
    `SELECT l.year, l.month, c.country_id, c.name,
            COUNT(e.system_id) AS n, COALESCE(SUM(e.rpeak), 0) AS rpeak
     FROM top500_list l
     CROSS JOIN country c
     LEFT JOIN (list_entry e JOIN site si ON si.site_id = e.site_id)
       ON e.list_id = l.list_id AND si.country_id = c.country_id
     WHERE c.country_id IN (?, ?)
     GROUP BY l.list_id, l.year, l.month, c.country_id, c.name
     ORDER BY l.year, l.month`, [a, b]);
  const first = rows.filter((r) => r.country_id === a);
  const second = rows.filter((r) => r.country_id === b);
  if (!first.length || !second.length) return res.send('<p class="error">Country not found.</p>');

  const labels = first.map(listLabel);
  const chart = (title, column, format) => lineChart({
    title, labels, format,
    series: [first, second].map((s) => ({ name: s[0].name, values: s.map((r) => r[column]) })),
  });
  const [nameA, nameB] = [first[0].name, second[0].name];
  res.send(
    chart('Number of supercomputers in the TOP500', 'n', num) +
    chart('Total Rpeak (PFlop/s)', 'rpeak', (v) => num(v / 1e6)) +
    table(['List', `${nameA}: systems`, `${nameB}: systems`, `${nameA}: Rpeak (PFlop/s)`, `${nameB}: Rpeak (PFlop/s)`],
      first.map((r, i) => [labels[i], r.n, second[i].n, pflops(r.rpeak), pflops(second[i].rpeak)]).reverse()));
});

module.exports = router;
