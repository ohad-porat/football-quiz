import type { ContentDb } from '../db';
import { nowIso } from '../db';
import { ensurePlayerAlias } from '../upserts';

export type CuratedName = {
  playerApiId: number;
  displayName: string;
  pitchName: string;
  extraNames: string[];
};

function fix(
  playerApiId: number,
  displayName: string,
  pitchName: string,
  extraNames: string[] = [],
): CuratedName {
  return { playerApiId, displayName, pitchName, extraNames };
}

/**
 * Only players who need a fix. The matcher accepts the shown name, the shirt name,
 * and the extra names. Change names here, not in the DB.
 */
export const CURATED_NAMES: CuratedName[] = [
  // Legal name replaced by the known name.
  fix(2935, 'Harry Maguire', 'Maguire'),
  fix(136723, 'Noni Madueke', 'Madueke'),
  fix(19145, 'Tosin Adarabioyo', 'Adarabioyo', ['Tosin']),
  fix(204039, 'Destiny Udogie', 'Udogie'),
  fix(19235, 'Djed Spence', 'Spence'),
  fix(886, 'Diogo Dalot', 'Dalot'),
  fix(19959, 'Ben White', 'White'),
  fix(284, 'Joe Gomez', 'Gomez'),
  fix(631, 'Phil Foden', 'Foden'),
  fix(289, 'Andy Robertson', 'Robertson', ['Andrew Robertson']),
  fix(237129, 'Pape Matar Sarr', 'Sarr', ['Pape Sarr']),
  fix(161933, 'Nico González', 'González', ['Nico', 'Nicolás González']),
  // Shirt name is what people call them; the surname still counts.
  fix(22224, 'Gabriel Magalhães', 'Gabriel', ['Magalhães']),
  fix(280, 'Alisson Becker', 'Alisson', ['Becker']),
  fix(636, 'Bernardo Silva', 'Bernardo', ['Silva']),
  fix(157997, 'Amad Diallo', 'Amad', ['Diallo']),
  // Extra accepted names.
  fix(283, 'Trent Alexander-Arnold', 'Alexander-Arnold', ['Trent']),
  fix(290, 'Virgil van Dijk', 'van Dijk', ['Virgil']),
  fix(306, 'Mohamed Salah', 'Salah', ['Mo Salah']),
  fix(186, 'Son Heung-Min', 'Son', ['Heung-Min Son']),
  fix(1485, 'Bruno Fernandes', 'Fernandes', ['Bruno']),
  fix(5996, 'Enzo Fernández', 'Fernández', ['Enzo']),
  fix(266657, 'Savinho', 'Savinho', ['Sávio']),
];

export function applyCuratedNames(db: ContentDb): number {
  const now = nowIso();
  const find = db.prepare(`SELECT id FROM players WHERE api_football_id = ?`);
  const rename = db.prepare(
    `UPDATE players
     SET display_name = @displayName,
         pitch_name = @pitchName,
         display_name_curated = 1,
         updated_at = @now
     WHERE id = @id`,
  );
  // Names dropped from this file stay as import aliases, which the matcher ignores.
  const release = db.prepare(
    `UPDATE player_aliases SET source = 'import' WHERE player_id = ? AND source = 'curated'`,
  );

  let updated = 0;
  const apply = db.transaction(() => {
    for (const entry of CURATED_NAMES) {
      const player = find.get(entry.playerApiId) as { id: number } | undefined;
      if (!player) {
        continue;
      }
      rename.run({
        id: player.id,
        displayName: entry.displayName,
        pitchName: entry.pitchName,
        now,
      });
      release.run(player.id);
      for (const name of [entry.displayName, entry.pitchName, ...entry.extraNames]) {
        ensurePlayerAlias(db, player.id, name, 'curated');
      }
      updated += 1;
    }
  });
  apply();
  return updated;
}
