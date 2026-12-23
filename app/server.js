const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.use('/htmx', express.static(path.join(__dirname, 'node_modules/htmx.org/dist')));

// Each file in routes/ is one feature: routes/avg-rpeak.js is served at /avg-rpeak
for (const file of fs.readdirSync(path.join(__dirname, 'routes'))) {
  app.use('/' + path.parse(file).name, require('./routes/' + file));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('<p class="error">Server error.</p>');
});

app.listen(3000, () => console.log('Open http://localhost:3000'));
