const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'top500',
  password: process.env.DB_PASSWORD || 'top500',
  database: process.env.DB_NAME || 'top500',
  decimalNumbers: true,
});

// Values are always passed separately (the ? placeholders), never glued into the SQL.
async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

module.exports = { query };
