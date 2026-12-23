// Feature 1: ordered average Rpeak per continent and per list
const router = require('express').Router();
const { query } = require('../db');
const { pflops, bar, table } = require('../html');

router.get('/', async (req, res) => {
  const rows = await query(
    `SELECT l.year, l.month, ct.name AS continent, AVG(e.rpeak) AS avg_rpeak
     FROM list_entry e
     JOIN top500_list l ON l.list_id = e.list_id
     JOIN site si ON si.site_id = e.site_id
     JOIN country c ON c.country_id = si.country_id
     JOIN continent ct ON ct.continent_id = c.continent_id
     GROUP BY l.list_id, l.year, l.month, ct.continent_id, ct.name
     ORDER BY l.year DESC, l.month DESC, avg_rpeak DESC`);
  const largest = Math.max(...rows.map((r) => r.avg_rpeak));
  res.send('<h2>Average Rpeak by list and continent</h2>' + table(
    ['List', 'Continent', 'Average Rpeak (PFlop/s)'],
    rows.map((r) => [`${r.year}-${String(r.month).padStart(2, '0')}`, r.continent, bar(r.avg_rpeak, largest, pflops(r.avg_rpeak))])));
});

module.exports = router;
