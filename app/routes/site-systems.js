// Feature 3: choose a site, show all its supercomputers (each system once)
const router = require('express').Router();
const { query } = require('../db');
const { table, options } = require('../html');

router.get('/', async (req, res) => {
  const sites = await query(
    `SELECT si.site_id AS id, CONCAT(si.name, ' (', c.name, ', #', si.site_id, ')') AS label
     FROM site si JOIN country c ON c.country_id = si.country_id
     ORDER BY si.name, si.site_id`);
  res.send(`<h2>Supercomputers at a site</h2>
    <form hx-get="/site-systems/result" hx-target="#result" hx-trigger="load, change">
      <label>Site <select name="site">${options(sites)}</select></label>
    </form>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  const rows = await query(
    `SELECT s.system_id, s.computer, m.name AS manufacturer, s.year_appear,
            MIN(e.list_rank) AS best_rank, COUNT(*) AS lists
     FROM supercomputer s
     JOIN manufacturer m ON m.manufacturer_id = s.manufacturer_id
     JOIN list_entry e ON e.system_id = s.system_id
     WHERE e.site_id = ?
     GROUP BY s.system_id, s.computer, m.name, s.year_appear
     ORDER BY best_rank, s.system_id`, [Number(req.query.site) || 0]);
  res.send(table(['System ID', 'Computer', 'Manufacturer', 'First year', 'Best rank', 'Lists at this site'],
    rows.map((r) => [r.system_id, r.computer, r.manufacturer, r.year_appear, r.best_rank, r.lists])));
});

module.exports = router;
