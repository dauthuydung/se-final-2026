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
    `SELECT ct.name AS continent, COUNT(*) AS n
     FROM list_entry e
     JOIN site si ON si.site_id = e.site_id
     JOIN country c ON c.country_id = si.country_id
     JOIN continent ct ON ct.continent_id = c.continent_id
     WHERE e.list_id = ?
     GROUP BY ct.continent_id, ct.name
     ORDER BY n DESC, ct.name`, [Number(req.query.list) || 0]);
  res.send(table(['Continent', 'Supercomputers'], rows.map((r) => [r.continent, r.n])));
});

module.exports = router;
