// Feature 9: which systems entered and left a list, compared with the list before it
const router = require('express').Router();
const { query } = require('../db');
const { pflops, table, listLabel, listOptions } = require('../html');

router.get('/', async (req, res) => {
  res.send(`<h2>New and removed supercomputers</h2>
    <form hx-get="/list-changes/result" hx-target="#result" hx-trigger="load, change">
      <label>List <select name="list">${await listOptions()}</select></label>
    </form>
    <div id="result"></div>`);
});

// Systems in list `inList` that are not in list `notInList`.
// earlier = 1 when the system was already in some list before `inList`.
const difference = (inList, notInList) => query(
  `SELECT e.list_rank, e.computer, h.name AS site, c.name AS country, e.rmax,
          EXISTS (SELECT 1 FROM list_entry e2
                  JOIN top500_list l2 ON l2.list_id = e2.list_id
                  WHERE e2.system_id = e.system_id AND (l2.year, l2.month) < (l.year, l.month)) AS earlier
   FROM list_entry e
   JOIN top500_list l ON l.list_id = e.list_id
   JOIN site_history h ON h.list_id = e.list_id AND h.site_id = e.site_id
   JOIN site si ON si.site_id = e.site_id
   JOIN country c ON c.country_id = si.country_id
   WHERE e.list_id = ?
     AND NOT EXISTS (SELECT 1 FROM list_entry p WHERE p.list_id = ? AND p.system_id = e.system_id)
   ORDER BY e.list_rank`, [inList, notInList]);

router.get('/result', async (req, res) => {
  // The previous list is found by date, because list numbers go down over time
  const [list, previous] = await query(
    `SELECT l.list_id, l.year, l.month
     FROM top500_list l JOIN top500_list chosen ON chosen.list_id = ?
     WHERE (l.year, l.month) <= (chosen.year, chosen.month)
     ORDER BY l.year DESC, l.month DESC LIMIT 2`, [Number(req.query.list) || 0]);
  if (!list) return res.send('<p class="error">List not found.</p>');
  if (!previous) return res.send(`<p>${listLabel(list)} is the first list in the data, so there is nothing to compare it with.</p>`);

  const [entered, left] = await Promise.all([
    difference(list.list_id, previous.list_id), difference(previous.list_id, list.list_id)]);
  const returned = entered.filter((r) => r.earlier).length;
  res.send(`<p>From ${listLabel(previous)} to ${listLabel(list)}: <strong>${entered.length}</strong> systems entered
      (${returned} of them returned after an absence) and <strong>${left.length}</strong> systems left.</p>
    <h3>Entered</h3>` +
    table([`Rank in ${listLabel(list)}`, 'Computer', 'Site', 'Country', 'Rmax (PFlop/s)', 'Status'],
      entered.map((r) => [r.list_rank, r.computer, r.site, r.country, pflops(r.rmax), r.earlier ? 'Returned' : 'New'])) +
    '<h3>Left</h3>' +
    table([`Rank in ${listLabel(previous)}`, 'Computer', 'Site', 'Country', 'Rmax (PFlop/s)'],
      left.map((r) => [r.list_rank, r.computer, r.site, r.country, pflops(r.rmax)])));
});

module.exports = router;
