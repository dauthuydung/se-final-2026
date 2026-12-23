// The key figures at the top of the page
const router = require('express').Router();
const { query } = require('../db');
const { num } = require('../html');

router.get('/', async (req, res) => {
  const [n] = await query(
    `SELECT (SELECT COUNT(*) FROM top500_list) AS lists,
            (SELECT COUNT(*) FROM supercomputer) AS supercomputers,
            (SELECT COUNT(*) FROM site) AS sites,
            (SELECT COUNT(*) FROM country) AS countries`);
  res.send(Object.entries(n).map(([label, value]) =>
    `<div><dt>${label}</dt><dd>${num(value)}</dd></div>`).join(''));
});

module.exports = router;
