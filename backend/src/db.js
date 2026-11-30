import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS inquiries (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at        TEXT    NOT NULL,
      name              TEXT    NOT NULL,
      company           TEXT    NOT NULL,
      role              TEXT    NOT NULL,
      email             TEXT    NOT NULL,
      phone             TEXT    NOT NULL,
      city              TEXT    NOT NULL,
      interest          TEXT    NOT NULL,
      message           TEXT    NOT NULL DEFAULT '',
      consent_given     INTEGER NOT NULL,
      consent_at        TEXT    NOT NULL,
      consent_policy    TEXT    NOT NULL,
      ip                TEXT    NOT NULL,
      user_agent        TEXT    NOT NULL DEFAULT '',
      page              TEXT    NOT NULL DEFAULT '',
      email_status      TEXT    NOT NULL DEFAULT 'pending'
    );
    CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at);
  `);
  return db;
}
