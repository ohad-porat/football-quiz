import { openProgressDatabase } from './database';
import {
  INSERT_LINEUP_RUN_SQL,
  LIST_TOP_LINEUP_RUNS_SQL,
  TOP_LINEUP_RUNS_PARAMS,
  insertLineupRunParams,
  mapLineupRun,
  placeOfRun,
  type LineupRun,
  type LineupRunRow,
  type NewLineupRun,
} from './queries';

export async function listTopLineupRuns(): Promise<LineupRun[]> {
  const db = await openProgressDatabase();
  const rows = await db.getAllAsync<LineupRunRow>(LIST_TOP_LINEUP_RUNS_SQL, TOP_LINEUP_RUNS_PARAMS);
  return rows.map(mapLineupRun);
}

/** Saves a run and returns its place in the top 10, or null. */
export async function saveLineupRun(run: NewLineupRun): Promise<number | null> {
  const db = await openProgressDatabase();
  const result = await db.runAsync(INSERT_LINEUP_RUN_SQL, insertLineupRunParams(run));
  return placeOfRun(await listTopLineupRuns(), result.lastInsertRowId);
}
