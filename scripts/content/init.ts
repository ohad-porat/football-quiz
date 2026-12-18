import { initEmptyContentDb } from './db';
import { CONTENT_DB_PATH } from './paths';

const db = initEmptyContentDb();
const tables = db
  .prepare(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
  )
  .all() as Array<{ name: string }>;

console.log(`Initialized empty content DB at ${CONTENT_DB_PATH}`);
console.log(`Tables (${tables.length}): ${tables.map((t) => t.name).join(', ')}`);
db.close();
