import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const REPO_ROOT = path.resolve(here, '../..');
export const SCHEMA_PATH = path.join(here, 'schema.sql');
export const CONTENT_DB_PATH = path.join(REPO_ROOT, 'assets', 'content.sqlite');
export const PROBE_DATA_DIR = path.join(REPO_ROOT, 'probe-data');
