// Feature 2: choose a list, count supercomputers per continent (descending)
const router = require('express').Router();
const { query } = require('../db');
const { table, listOptions } = require('../html');

router.get('/', async (req, res) => {
  res.send(`<h2>Supercomputers by continent</h2>
    <form hx-get="/continent-count/result" hx-target="#result" hx-trigger="load, change">
      <label>List <select name="list">${await listOptions()}</select></label>
    </form>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  const rows = await query(
    // LEFT JOIN keeps every continent, so one with no systems in the list shows 0
    `SELECT ct.name AS continent, COUNT(e.system_id) AS n
     FROM continent ct
     LEFT JOIN country c ON c.continent_id = ct.continent_id
     LEFT JOIN site si ON si.country_id = c.country_id
     LEFT JOIN list_entry e ON e.site_id = si.site_id AND e.list_id = ?
     GROUP BY ct.continent_id, ct.name
     ORDER BY n DESC, ct.name`, [Number(req.query.list) || 0]);
  res.send(table(['Continent', 'Supercomputers'], rows.map((r) => [r.continent, r.n])));
});

module.exports = router;
