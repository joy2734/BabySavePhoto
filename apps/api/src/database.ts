import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';

type Row = { dataUri?: string; id?: string; token?: string; code?: string };
export function openStore<T extends Record<string, Row[]>>(file: string, legacy: string, empty: () => T) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const sql = new DatabaseSync(file);
  chmodSync(file, 0o600);
  // One API process owns the in-memory view for the lifetime of this connection.
  sql.exec('PRAGMA locking_mode=EXCLUSIVE; PRAGMA secure_delete=ON; BEGIN EXCLUSIVE; COMMIT;');
  // Keep immutable photo bytes out of the hot metadata cache and subsequent updates.
  sql.exec('CREATE TABLE IF NOT EXISTS images (key TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL)');
  const putImage = sql.prepare('INSERT INTO images VALUES (?,?,?)');
  const removeImage = sql.prepare('DELETE FROM images WHERE key=?');
  const getImage = sql.prepare('SELECT mime, bytes FROM images WHERE key=?');
  function image(id: string) {
    const row = getImage.get(id);
    if (!row) throw new Error('Missing photo data');
    return 'data:' + row.mime + ';base64,' + Buffer.from(row.bytes as Uint8Array).toString('base64');
  }
  const keys = Object.keys(empty());
  for (const key of keys) sql.exec(`CREATE TABLE IF NOT EXISTS ${key} (key TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK(json_valid(payload)))`);
  const upsert = keys.map(key => sql.prepare(`INSERT INTO ${key} VALUES (?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload`));
  const remove = keys.map(key => sql.prepare(`DELETE FROM ${key} WHERE key=?`));
  let previous = keys.map(() => new Map<string, string>());
  function persist(state: T) {
    const next = keys.map(() => new Map<string, string>());
    sql.exec('BEGIN IMMEDIATE');
    try {
      keys.forEach((key, i) => {
        if (!Array.isArray(state[key])) throw new Error('Invalid collection ' + key);
        for (const row of state[key]) {
          const id = row.id ?? row.token ?? row.code;
          if (!id || next[i].has(id)) throw new Error('Missing or duplicate key in ' + key);
          if (key === 'photos' && row.dataUri) {
            const parts = /^data:(image\/(?:jpeg|webp|png));base64,(.+)$/.exec(row.dataUri);
            if (!parts) throw new Error('Invalid legacy photo');
            putImage.run(id, parts[1], Buffer.from(parts[2], 'base64'));
            row.dataUri = '';
          }
          const json = JSON.stringify(row);
          const hash = createHash('sha256').update(json).digest('hex');
          next[i].set(id, hash);
          if (previous[i].get(id) !== hash) upsert[i].run(id, json);
        }
        for (const id of previous[i].keys()) if (!next[i].has(id)) {
          remove[i].run(id);
          if (key === 'photos') removeImage.run(id);
        }
      });
      sql.exec('PRAGMA user_version=1; COMMIT');
      previous = next;
    } catch (error) { sql.exec('ROLLBACK'); throw error; }
  }
  function load() {
    const state = empty();
    for (const key of keys) {
      for (const row of sql.prepare(`SELECT payload FROM ${key} ORDER BY rowid`).iterate())
        state[key].push(JSON.parse(String(row.payload)));
    }
    return state;
  }
  const version = sql.prepare('PRAGMA user_version').get()?.user_version;
  if (version !== 0 && version !== 1) throw new Error('Unsupported database version');
  const state = version === 0 && existsSync(legacy)
    ? Object.assign(empty(), JSON.parse(readFileSync(legacy, 'utf8'))) as T : load();
  persist(state);
  return { state, image, save() {
    try { persist(state); }
    catch (error) { Object.assign(state, load()); throw error; }
  }, close: () => sql.close() };
}
