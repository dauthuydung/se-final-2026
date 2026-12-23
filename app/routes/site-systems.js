// Feature 3: choose a site, show all its supercomputers (each system once)
const router = require('express').Router();
const { query } = require('../db');
const { table, options } = require('../html');

router.get('/', async (req, res) => {
  // A renamed site is listed under its most recent name
  const sites = await query(
    `SELECT h.site_id AS id, CONCAT(h.name, ' (', c.name, ', #', h.site_id, ')') AS label
     FROM (SELECT h.site_id, MAX(l.year * 100 + l.month) AS latest
           FROM site_history h JOIN top500_list l ON l.list_id = h.list_id
           GROUP BY h.site_id) x
     JOIN top500_list l ON l.year * 100 + l.month = x.latest
     JOIN site_history h ON h.list_id = l.list_id AND h.site_id = x.site_id
     JOIN site si ON si.site_id = h.site_id
     JOIN country c ON c.country_id = si.country_id
     ORDER BY h.name, h.site_id`);
  res.send(`<h2>Supercomputers at a site</h2>
    <form hx-get="/site-systems/result" hx-target="#result" hx-trigger="load, change">
      <label>Site <select name="site">${options(sites)}</select></label>
    </form>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  // x: one row per system at this site; the description comes from its latest list there
  const rows = await query(
    `SELECT e.system_id, e.computer, m.name AS manufacturer, e.year_appear, x.best_rank, x.lists
     FROM (SELECT e.system_id, MIN(e.list_rank) AS best_rank, COUNT(*) AS lists,
                  MAX(l.year * 100 + l.month) AS latest
           FROM list_entry e JOIN top500_list l ON l.list_id = e.list_id
           WHERE e.site_id = ?
           GROUP BY e.system_id) x
     JOIN top500_list l ON l.year * 100 + l.month = x.latest
     JOIN list_entry e ON e.list_id = l.list_id AND e.system_id = x.system_id
     JOIN manufacturer m ON m.manufacturer_id = e.manufacturer_id
     ORDER BY x.best_rank, e.system_id`, [Number(req.query.site) || 0]);
  res.send(table(['System ID', 'Computer', 'Manufacturer', 'First year', 'Best rank', 'Lists at this site'],
    rows.map((r) => [r.system_id, r.computer, r.manufacturer, r.year_appear, r.best_rank, r.lists])));
});

module.exports = router;
