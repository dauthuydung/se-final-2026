const { esc } = require('./html');

// Draws a line chart as SVG on the server, so the browser needs no chart library.
// labels: text for the x axis; series: [{ name, values }], where null means "no data"
// format: how to print a value; rank: true puts 1 at the top (rank 1 is the best)
const W = 760, H = 280, LEFT = 56, RIGHT = 70, TOP = 14, BOTTOM = 34;

// A round step (1, 2 or 5 times a power of ten) that gives about 5 grid lines
function roundStep(max) {
  const power = 10 ** Math.floor(Math.log10(max / 5));
  return [1, 2, 5, 10].map((k) => k * power).find((step) => max / step <= 5);
}

function lineChart({ title, labels, series, format = String, rank = false }) {
  const highest = Math.max(...series.flatMap((s) => s.values.filter((v) => v !== null)), rank ? 10 : 5);
  const step = roundStep(highest);
  const top = Math.ceil(highest / step) * step;
  const first = rank ? 1 : 0;
  const x = (i) => LEFT + (i * (W - LEFT - RIGHT)) / (labels.length - 1);
  const y = (v) => {
    const share = (v - first) / (top - first);
    return TOP + (rank ? share : 1 - share) * (H - TOP - BOTTOM);
  };

  const ticks = [first];
  for (let v = step; v <= top; v += step) if (v > first) ticks.push(v);
  const grid = ticks.map((v) =>
    `<line class="grid" x1="${LEFT}" x2="${W - RIGHT}" y1="${y(v)}" y2="${y(v)}"/>
     <text x="${LEFT - 8}" y="${y(v) + 4}" text-anchor="end">${esc(format(v))}</text>`).join('');
  const xLabels = labels.map((label, i) => (i % 2 ? '' :
    `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${esc(label)}</text>`)).join('');

  const lines = series.map((s, n) => {
    // Start a new line piece after every gap, so a missing list is not drawn as data
    let path = '';
    s.values.forEach((v, i) => {
      if (v !== null) path += `${i && s.values[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
    });
    const dots = s.values.map((v, i) => (v === null ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="4"/>`)).join('');
    return `<g class="series-${n + 1}"><path d="${path}"/>${dots}</g>`;
  }).join('');

  // Last value at the end of each line, unless two labels would overlap
  const ends = series.map((s) => {
    const i = s.values.findLastIndex((v) => v !== null);
    return { i, v: s.values[i], y: y(s.values[i]) };
  });
  const overlap = ends.length > 1 && Math.abs(ends[0].y - ends[1].y) < 16;
  const endLabels = overlap ? '' : ends.map((e) =>
    `<text class="end" x="${x(e.i) + 9}" y="${e.y + 4}">${esc(format(e.v))}</text>`).join('');

  // One invisible column per list: pointing at it shows the exact values
  const width = x(1) - x(0);
  const hover = labels.map((label, i) => `<g class="hover">
    <rect x="${x(i) - width / 2}" y="${TOP}" width="${width}" height="${H - TOP - BOTTOM}"/>
    <title>${esc([label, ...series.map((s) => `${s.name}: ${s.values[i] === null ? 'not in this list' : format(s.values[i])}`)].join('\n'))}</title></g>`).join('');

  const legend = series.length < 2 ? '' : `<p class="legend">${series.map((s, n) =>
    `<span class="key-${n + 1}">${esc(s.name)}</span>`).join('')}</p>`;
  return `<figure><figcaption>${esc(title)}</figcaption>${legend}
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${grid}${xLabels}${lines}${endLabels}${hover}</svg></figure>`;
}

module.exports = { lineChart };
