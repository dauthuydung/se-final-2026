// Feature 8: share of each manufacturer in one list, by systems and by total Rmax
const router = require('express').Router();
const { query } = require('../db');
const { pflops, bar, table, listOptions } = require('../html');

router.get('/', async (req, res) => {
  res.send(`<h2>Manufacturer share</h2>
    <form hx-get="/manufacturer-share/result" hx-target="#result" hx-trigger="load, change">
      <label>List <select name="list">${await listOptions()}</select></label>
    </form>
    <p class="note">A system is counted under its most recent manufacturer name. For example, systems
      that older lists show under Atos or EVIDEN can appear here under Bull.</p>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  // SUM(...) OVER () is the total of the whole list, so each row can get its percentage
  const rows = await query(
    `SELECT m.name, COUNT(*) AS n, SUM(e.rmax) AS rmax,
            100 * COUNT(*) / SUM(COUNT(*)) OVER () AS system_share,
            100 * SUM(e.rmax) / SUM(SUM(e.rmax)) OVER () AS rmax_share
     FROM list_entry e
     JOIN supercomputer s ON s.system_id = e.system_id
     JOIN manufacturer m ON m.manufacturer_id = s.manufacturer_id
     WHERE e.list_id = ?
     GROUP BY m.manufacturer_id, m.name
     ORDER BY n DESC, rmax DESC`, [Number(req.query.list) || 0]);
  // Both columns use the same scale, so their bars can be compared
  const largest = Math.max(...rows.flatMap((r) => [r.system_share, r.rmax_share]));
  res.send(table(['Manufacturer', 'Systems', 'Share of systems', 'Total Rmax (PFlop/s)', 'Share of Rmax'],
    rows.map((r) => [r.name, r.n, bar(r.system_share, largest), pflops(r.rmax), bar(r.rmax_share, largest)])));
});

module.exports = router;
