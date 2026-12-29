// Chấm độ lệch chữ số của 21 đài trong 2 năm gần nhất, ghi ra data/scan.json.
const fs = require('fs');
const path = require('path');
const Engine = require('../engine.js');

const DATA = path.join(__dirname, '../data');
const scores = [];
let latest = '';

for (const file of fs.readdirSync(DATA)) {
  const name = path.basename(file, '.json');
  if (['mega', 'power', 'scan'].includes(name)) continue;
  const rows = JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8'));
  const end = rows.at(-1)[0];
  const counter = Engine.digitCounter(0);
  rows.filter((r) => r[0] >= Engine.yearsAgo(end, '2y')).forEach((r) => counter.push(r));
  // Lấy vị trí lệch nhất trong 5 hàng cuối (hàng đơn vị đến chục nghìn).
  const score = Math.max(...counter.counts().slice(0, 5).map(Engine.uneven));
  scores.push([name, Number(score.toFixed(1))]);
  if (end > latest) latest = end;
}

scores.sort((a, b) => b[1] - a[1]);
const lines = [['asof', latest], ...scores].map((row) => JSON.stringify(row));
fs.writeFileSync(path.join(DATA, 'scan.json'), '[\n' + lines.join(',\n') + '\n]\n');
