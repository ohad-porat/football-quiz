/**
 * Summarise the saved probe data. Offline: makes no API calls.
 * Writes `probe-data/report.md` and `probe-data/usable-matches.json`.
 *
 * Usage: npm run content:probe-report
 */
import fs from 'node:fs';
import path from 'node:path';

import { PROBE_DATA_DIR } from './paths';
import { buildReport, reportMarkdown } from './probe/report';
import { ProbeStore } from './probe/store';

const rows = buildReport(new ProbeStore(PROBE_DATA_DIR));
const markdown = reportMarkdown(rows);
fs.writeFileSync(path.join(PROBE_DATA_DIR, 'report.md'), markdown);
fs.writeFileSync(
  path.join(PROBE_DATA_DIR, 'usable-matches.json'),
  JSON.stringify(
    rows
      .filter((r) => r.usableIds.length > 0)
      .map(({ league, season, usableIds }) => ({ league, season, usableIds })),
  ),
);
console.log(markdown.split('\n| Competition')[0].trim());
console.log(`\nWrote report.md and usable-matches.json to ${PROBE_DATA_DIR}`);
