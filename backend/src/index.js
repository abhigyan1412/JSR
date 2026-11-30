import http from 'node:http';
import { openDb } from './db.js';
import { createMailer } from './mailer.js';
import { createApp, cfg } from './server.js';

const db = openDb(cfg.dbPath);
const mailer = createMailer(process.env);
const server = http.createServer(createApp({ db, mailer }));
server.listen(cfg.port, cfg.host, () => console.log(`jsr-inquiry listening on ${cfg.host}:${cfg.port}`));

const stop = () => server.close(() => { db.close(); process.exit(0); });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
