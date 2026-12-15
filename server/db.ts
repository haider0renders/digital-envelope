import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export type DB = Database.Database;

interface Migration {
  id: number;
  up: (db: DB) => void;
}

/**
 * Additive, versioned migrations. Existing rows and sample IDs keep working.
 */
const MIGRATIONS: Migration[] = [
  {
    id: 1,
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS envelopes (
          id            TEXT PRIMARY KEY,
          sender_token  TEXT NOT NULL UNIQUE,
          theme         TEXT NOT NULL,
          to_name       TEXT NOT NULL DEFAULT '',
          from_name     TEXT NOT NULL DEFAULT '',
          open_method   TEXT NOT NULL DEFAULT 'tap',
          taps          INTEGER NOT NULL DEFAULT 3,
          letter        TEXT NOT NULL DEFAULT '',
          letter_font   TEXT NOT NULL DEFAULT 'caveat',
          love_meter    INTEGER NOT NULL DEFAULT 100,
          photos        TEXT NOT NULL DEFAULT '[]',
          music         TEXT NOT NULL DEFAULT 'none',
          password_hash TEXT,
          unlock_at     INTEGER,
          created_at    INTEGER NOT NULL,
          expires_at    INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_envelopes_expires ON envelopes(expires_at);
        CREATE INDEX IF NOT EXISTS idx_envelopes_token ON envelopes(sender_token);

        CREATE TABLE IF NOT EXISTS replies (
          id          TEXT PRIMARY KEY,
          envelope_id TEXT NOT NULL REFERENCES envelopes(id) ON DELETE CASCADE,
          emoji       TEXT NOT NULL,
          message     TEXT NOT NULL DEFAULT '',
          created_at  INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_replies_envelope ON replies(envelope_id);

        CREATE TABLE IF NOT EXISTS samples (
          theme       TEXT PRIMARY KEY,
          envelope_id TEXT NOT NULL
        );
      `);
    },
  },
  {
    id: 2,
    up: (db) => {
      // voice notes on envelopes + replies
      const envelopeCols = db.prepare('PRAGMA table_info(envelopes)').all() as { name: string }[];
      if (!envelopeCols.some((c) => c.name === 'voice')) {
        db.exec('ALTER TABLE envelopes ADD COLUMN voice TEXT');
      }
      if (!envelopeCols.some((c) => c.name === 'kind')) {
        db.exec("ALTER TABLE envelopes ADD COLUMN kind TEXT NOT NULL DEFAULT 'envelope'");
      }
      const replyCols = db.prepare('PRAGMA table_info(replies)').all() as { name: string }[];
      if (!replyCols.some((c) => c.name === 'voice')) {
        db.exec('ALTER TABLE replies ADD COLUMN voice TEXT');
      }

      // standalone experiences
      db.exec(`
        CREATE TABLE IF NOT EXISTS experiences (
          id          TEXT PRIMARY KEY,
          kind        TEXT NOT NULL,
          secret      TEXT NOT NULL,
          data        TEXT NOT NULL DEFAULT '{}',
          created_at  INTEGER NOT NULL,
          expires_at  INTEGER NOT NULL,
          unlock_at   INTEGER,
          closed_at   INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_experiences_expires ON experiences(expires_at);
        CREATE INDEX IF NOT EXISTS idx_experiences_kind ON experiences(kind);
      `);
    },
  },
];

export function openDatabase(dbPath: string): DB {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id         INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = new Set(
    (db.prepare('SELECT id FROM schema_migrations').all() as { id: number }[]).map((r) => r.id),
  );

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    const run = db.transaction(() => {
      migration.up(db);
      db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run(
        migration.id,
        Date.now(),
      );
    });
    run();
  }

  return db;
}
