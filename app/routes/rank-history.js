// Feature 7: how the rank of one supercomputer changes from list to list
const router = require('express').Router();
const { query } = require('../db');
const { esc, num, pflops, table, options, listLabel } = require('../html');
const { lineChart } = require('../charts');

// The menu of systems in one country, best rank first. It loads the chart by itself.
async function systemMenu(countryId) {
  const systems = await query(
    `SELECT s.system_id AS id, MIN(e.list_rank) AS best_rank,
            CONCAT(SUBSTRING_INDEX(s.computer, ',', 1), ' - ', MIN(si.name), ' (#', s.system_id, ')') AS label
     FROM supercomputer s
     JOIN list_entry e ON e.system_id = s.system_id
     JOIN site si ON si.site_id = e.site_id
     WHERE si.country_id = ?
     GROUP BY s.system_id, s.computer
     ORDER BY best_rank, s.system_id`, [countryId]);
  return `<select id="system" name="system" hx-get="/rank-history/result" hx-target="#result"
    hx-trigger="load, change">${options(systems)}</select>`;
}

router.get('/', async (req, res) => {
  const countries = await query('SELECT country_id AS id, name AS label FROM country ORDER BY name');
  const start = countries.find((c) => c.label === 'Taiwan') ?? countries[0];
  res.send(`<h2>Rank history of a supercomputer</h2>
    <form>
      <label>Country <select name="country" hx-get="/rank-history/systems" hx-target="#system"
        hx-swap="outerHTML">${options(countries, start.id)}</select></label>
      <label>Supercomputer ${await systemMenu(start.id)}</label>
    </form>
    <div id="result"></div>`);
});

router.get('/systems', async (req, res) => {
  res.send(await systemMenu(Number(req.query.country) || 0));
});

router.get('/result', async (req, res) => {
  const id = Number(req.query.system) || 0;
  const [system] = await query(
    `SELECT s.computer, m.name AS manufacturer
     FROM supercomputer s JOIN manufacturer m ON m.manufacturer_id = s.manufacturer_id
     WHERE s.system_id = ?`, [id]);
  if (!system) return res.send('<p class="error">Supercomputer not found.</p>');

  // LEFT JOIN keeps the lists where the system is absent, so the chart shows the gaps
  const rows = await query(
    `SELECT l.year, l.month, e.list_rank, e.rmax, e.rpeak, e.total_cores, si.name AS site
     FROM top500_list l
     LEFT JOIN list_entry e ON e.list_id = l.list_id AND e.system_id = ?
     LEFT JOIN site si ON si.site_id = e.site_id
     ORDER BY l.year, l.month`, [id]);
  const present = rows.filter((r) => r.list_rank !== null);
  const best = present.reduce((x, r) => (r.list_rank < x.list_rank ? r : x));
  res.send(`<h3>${esc(system.computer)}</h3>
    <p>${esc(system.manufacturer)}, system #${id}. In ${present.length} of ${rows.length} lists.
      Best rank: ${best.list_rank} (${listLabel(best)}).</p>` +
    lineChart({
      title: 'Rank in each list (1 is the best)', rank: true,
      labels: rows.map(listLabel),
      series: [{ name: 'Rank', values: rows.map((r) => r.list_rank) }],
    }) +
    table(['List', 'Rank', 'Site', 'Rmax (PFlop/s)', 'Rpeak (PFlop/s)', 'Cores'],
      present.map((r) => [listLabel(r), r.list_rank, r.site, pflops(r.rmax), pflops(r.rpeak), num(r.total_cores)]).reverse()));
});

module.exports = router;
