// Feature 5: choose a list, search supercomputers with rank between min and max
const router = require('express').Router();
const { query } = require('../db');
const { num, pflops, table, listOptions } = require('../html');

router.get('/', async (req, res) => {
  res.send(`<h2>Search by rank</h2>
    <form hx-get="/rank-range/result" hx-target="#result" hx-trigger="load, submit">
      <label>List <select name="list">${await listOptions()}</select></label>
      <label>Min rank <input type="number" name="min" min="1" max="500" value="1" required></label>
      <label>Max rank <input type="number" name="max" min="1" max="500" value="10" required></label>
      <button>Search</button>
    </form>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  const [list, min, max] = [req.query.list, req.query.min, req.query.max].map(Number);
  // Check on the server too: the browser check can be bypassed
  if (![list, min, max].every(Number.isInteger) || min < 1 || max > 500 || min > max) {
    return res.send('<p class="error">Ranks must be whole numbers from 1 to 500, and min rank must not be larger than max rank.</p>');
  }
  const rows = await query(
    `SELECT e.list_rank, e.computer, m.name AS manufacturer, h.name AS site, c.name AS country,
            e.rmax, e.rpeak, e.total_cores
     FROM list_entry e
     JOIN manufacturer m ON m.manufacturer_id = e.manufacturer_id
     JOIN site_history h ON h.list_id = e.list_id AND h.site_id = e.site_id
     JOIN site si ON si.site_id = e.site_id
     JOIN country c ON c.country_id = si.country_id
     WHERE e.list_id = ? AND e.list_rank BETWEEN ? AND ?
     ORDER BY e.list_rank`, [list, min, max]);
  res.send(table(['Rank', 'Computer', 'Manufacturer', 'Site', 'Country', 'Rmax (PFlop/s)', 'Rpeak (PFlop/s)', 'Cores'],
    rows.map((r) => [r.list_rank, r.computer, r.manufacturer, r.site, r.country, pflops(r.rmax), pflops(r.rpeak), num(r.total_cores)])));
});

module.exports = router;
