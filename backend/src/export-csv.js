// Usage: node src/export-csv.js [--since YYYY-MM-DD] > inquiries.csv
import { openDb } from './db.js';

const i = process.argv.indexOf('--since');
const since = i > -1 ? process.argv[i + 1] : '0000';
const db = openDb(process.env.DB_PATH || './data/inquiries.db');
const rows = db.prepare('SELECT * FROM inquiries WHERE created_at >= ? ORDER BY id').all(since);

// Quote every cell; prefix formula-like values so Excel won't execute them.
const cell = v => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};
const cols = rows.length ? Object.keys(rows[0]) : ['id'];
process.stdout.write('﻿' + cols.join(',') + '\r\n');
for (const r of rows) process.stdout.write(cols.map(c => cell(r[c])).join(',') + '\r\n');
db.close();
