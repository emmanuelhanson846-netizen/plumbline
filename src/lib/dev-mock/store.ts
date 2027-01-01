/**
 * DEV-ONLY state for the mock backend: every table's rows, and uploaded file bytes.
 * Held on globalThis so every route and page in the dev server shares one copy, and saved to
 * the .demo-data folder after each change, because Next restarts the dev server by itself when
 * memory runs low. Delete .demo-data (with the server stopped) to go back to the original demo.
 */
import { tables } from './data';
import { addAdminFixtures } from './data-admin';

addAdminFixtures(tables);

type Row = Record<string, unknown>;
export interface StoredFile { bytes: Uint8Array; type: string }

const g = globalThis as unknown as { __plMockFiles?: Map<string, StoredFile>; __plMockTables?: Record<string, Row[]> };

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  '00000000-0000-4000-8000-' + Math.floor(Math.random() * 2 ** 48).toString(16).padStart(12, '0');

// This file is also bundled for the browser, so Node's fs is looked up at run time, never imported.
const DIR = '.demo-data';
function disk(): typeof import('node:fs') | null {
  if (typeof window !== 'undefined' || process.env.DEV_NO_BACKEND !== '1' || process.env.NODE_ENV === 'production') return null;
  return process.getBuiltinModule?.('node:fs') ?? null;
}
function readJson<T>(name: string): T | null {
  const fs = disk();
  try { return fs?.existsSync(`${DIR}/${name}`) ? (JSON.parse(fs.readFileSync(`${DIR}/${name}`, 'utf8')) as T) : null; } catch { return null; }
}
function writeJson(name: string, value: unknown) {
  const fs = disk();
  if (!fs) return;
  try {
    fs.mkdirSync(`${DIR}/files`, { recursive: true });
    // Write then rename, so a restart halfway through can't leave a broken file.
    fs.writeFileSync(`${DIR}/${name}.tmp`, JSON.stringify(value));
    fs.renameSync(`${DIR}/${name}.tmp`, `${DIR}/${name}`);
  } catch (e) { console.warn('[demo] could not save', name, e instanceof Error ? e.message : ''); }
}

type Index = Record<string, { file: string; type: string }>;

/** A Map that also keeps each file on disk. */
class SavedFiles extends Map<string, StoredFile> {
  private index: Index = {};
  load() {
    const fs = disk();
    this.index = readJson<Index>('files.json') ?? {};
    for (const [key, f] of Object.entries(this.index)) {
      try { if (fs) super.set(key, { bytes: new Uint8Array(fs.readFileSync(`${DIR}/files/${f.file}`)), type: f.type }); } catch { /* file was removed */ }
    }
    return this;
  }
  override set(key: string, f: StoredFile) {
    const fs = disk();
    if (fs) {
      const file = this.index[key]?.file ?? newId();
      this.index[key] = { file, type: f.type };
      writeJson('files.json', this.index);
      try { fs.writeFileSync(`${DIR}/files/${file}`, f.bytes); } catch { /* kept in memory */ }
    }
    return super.set(key, f);
  }
  override delete(key: string) {
    const had = this.index[key];
    if (had) {
      try { disk()?.unlinkSync(`${DIR}/files/${had.file}`); } catch { /* already gone */ }
      delete this.index[key];
      writeJson('files.json', this.index);
    }
    return super.delete(key);
  }
}

/** Uploaded files, keyed "<bucket>/<path>". */
export const mockFiles: Map<string, StoredFile> = (g.__plMockFiles ??= new SavedFiles().load());

/** The live rows of a table. Inserts, updates and deletes change this array in place; call saveDb() after. */
export function db(table: string): Row[] {
  const all = (g.__plMockTables ??= {
    ...Object.fromEntries(Object.entries(tables).map(([k, rows]) => [k, rows.map((r) => ({ ...r }))])),
    ...readJson<Record<string, Row[]>>('tables.json'),
  });
  return (all[table] ??= []);
}

export const saveDb = () => { if (g.__plMockTables) writeJson('tables.json', g.__plMockTables); };