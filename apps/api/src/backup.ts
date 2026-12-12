import 'dotenv/config';
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync, chmodSync } from 'node:fs';
import { resolve, join } from 'node:path';

const legacy = resolve(process.env.DATA_FILE || 'data/app.json');
const source = resolve(process.env.SQLITE_FILE || legacy + '.sqlite');
const root = process.env.BACKUP_DIR;
if (!root) throw new Error('Set BACKUP_DIR to a private backup directory.');
const db = new DatabaseSync(source, { readOnly: true });
try {
  db.exec('BEGIN EXCLUSIVE');
  if (db.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok') throw new Error('SQLite integrity check failed');
  const videos = db.prepare("SELECT key FROM photos WHERE json_extract(payload, '$.videoType') IS NOT NULL").all();
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const target = mkdtempSync(join(root, 'family-' + Date.now() + '-'));
  mkdirSync(join(target, 'app.json.videos'), { mode: 0o700 });
  const copy = (from: string, to: string) => { copyFileSync(from, to); chmodSync(to, 0o600); };
  copy(source, join(target, 'app.json.sqlite'));
  for (const row of videos) {
    const id = String(row.key);
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Invalid video id');
    copy(join(legacy + '.videos', id + '.mp4'), join(target, 'app.json.videos', id + '.mp4'));
  }
  writeFileSync(join(target, 'complete.json'), JSON.stringify({ date: new Date(), videos: videos.length }), { mode: 0o600 });
  console.log('Backup complete', target);
} finally { db.close(); }
