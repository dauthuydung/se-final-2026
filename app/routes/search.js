// Feature 10: search by keyword; results update while the user types
const router = require('express').Router();
const { query } = require('../db');
const { esc, table } = require('../html');

const LIMIT = 50;

router.get('/', (req, res) => {
  // delay: wait until typing stops; hx-sync: drop an older answer that arrives late
  res.send(`<h2>Search supercomputers</h2>
    <form onsubmit="return false">
      <label>Keywords <input type="search" name="q" placeholder="for example: nvidia taiwan" autofocus
        hx-get="/search/result" hx-target="#result" hx-trigger="input changed delay:300ms, load"
        hx-sync="this:replace"></label>
    </form>
    <p class="note">Searches the most recent computer, manufacturer, site and country of each system. Every word must match.</p>
    <div id="result"></div>`);
});

router.get('/result', async (req, res) => {
  const words = String(req.query.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return res.send('<p>Type one or more keywords.</p>');

  // % and _ have a special meaning in LIKE, so escape them to search for them literally
  const patterns = words.map((w) => `%${w.replace(/[\\%_]/g, '\\$&')}%`);
  // One condition per word; the words themselves are sent separately through ?
  // The _ai_ci collation ignores upper and lower case, so "nvidia" also finds "NVIDIA"
  const condition = words.map(() =>
    "AND CONCAT_WS(' ', e.computer, m.name, h.name, c.name) COLLATE utf8mb4_0900_ai_ci LIKE ?").join(' ');
  const rows = await query(
    `SELECT e.system_id, e.computer, m.name AS manufacturer, h.name AS site, c.name AS country,
            x.best_rank, x.lists, COUNT(*) OVER () AS total
     FROM (SELECT e.system_id, MIN(e.list_rank) AS best_rank, COUNT(*) AS lists,
                  MAX(l.year * 100 + l.month) AS latest
           FROM list_entry e JOIN top500_list l ON l.list_id = e.list_id
           GROUP BY e.system_id) x
     JOIN top500_list l ON l.year * 100 + l.month = x.latest
     JOIN list_entry e ON e.list_id = l.list_id AND e.system_id = x.system_id
     JOIN manufacturer m ON m.manufacturer_id = e.manufacturer_id
     JOIN site_history h ON h.list_id = e.list_id AND h.site_id = e.site_id
     JOIN site si ON si.site_id = e.site_id
     JOIN country c ON c.country_id = si.country_id
     WHERE TRUE ${condition}
     ORDER BY x.best_rank, e.system_id
     LIMIT ${LIMIT}`, patterns);

  const total = rows[0]?.total ?? 0;
  const shown = total > LIMIT ? `, showing the best ${LIMIT}` : '';
  // The rank history opens above the table; a new search replaces both
  res.send('<div id="history"></div>' + (total ? `<p>${total} supercomputer${total === 1 ? '' : 's'} found${shown}.</p>` : '') +
    table(['Computer', 'Manufacturer', 'Site (latest)', 'Country', 'Best rank', 'Lists', ''],
      rows.map((r) => [r.computer, r.manufacturer, r.site, r.country, r.best_rank, r.lists, {
        html: `<button hx-get="/rank-history/result?system=${esc(r.system_id)}" hx-target="#history"
          hx-swap="innerHTML show:#main:top">Rank history</button>`,
      }])));
});

module.exports = router;
