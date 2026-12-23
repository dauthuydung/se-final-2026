// Feature 4: choose a country and a list, rank the sites by number of supercomputers
const router = require('express').Router();
const { query } = require('../db');
const { table, options, listOptions } = require('../html');

router.get('/', async (req, res) => {
  const countries = await query('SELECT country_id AS id, name AS label FROM country ORDER BY name');
  res.send(`<h2>Sites in a country</h2>
    <form hx-get="/country-sites/result" hx-target="#result" hx-trigger="load, change">
      <label>Country <select name="country">${options(countries)}</select></label>
      <label>List <select name="list">${await listOptions()}</select></label>
    </form>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  const rows = await query(
    `SELECT si.site_id, si.name, COUNT(*) AS n
     FROM list_entry e
     JOIN site si ON si.site_id = e.site_id
     WHERE si.country_id = ? AND e.list_id = ?
     GROUP BY si.site_id, si.name
     ORDER BY n DESC, si.name`, [Number(req.query.country) || 0, Number(req.query.list) || 0]);
  res.send(table(['Site ID', 'Site', 'Supercomputers'], rows.map((r) => [r.site_id, r.name, r.n])));
});

module.exports = router;
