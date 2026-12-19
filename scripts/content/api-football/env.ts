import fs from 'node:fs';
import path from 'node:path';

import { REPO_ROOT } from '../paths';

const ENV_KEY = 'API_FOOTBALL_KEY';

/**
 * Load key=value pairs from a `.env` file into `process.env` without
 * overwriting variables that are already set.
 */
export function loadDotEnv(filePath: string = path.join(REPO_ROOT, '.env')): void {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const text = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eq = line.indexOf('=');
    if (eq <= 0) {
      continue;
    }

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function requireApiFootballKey(): string {
  loadDotEnv();
  const key = process.env[ENV_KEY]?.trim();
  if (!key) {
    throw new Error(
      `Missing ${ENV_KEY}. Copy .env.example to .env and set your API-Football key.`,
    );
  }
  return key;
}
