-- Content DB for The Great Football Quiz (build-time owned data).
-- External IDs are API-Football IDs unless noted.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS competitions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  api_football_id INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  country TEXT,
  type TEXT,
  logo_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS seasons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  competition_id INTEGER NOT NULL REFERENCES competitions(id),
  year INTEGER NOT NULL,
  start_date TEXT,
  end_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (competition_id, year)
);

CREATE TABLE IF NOT EXISTS clubs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  api_football_id INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT,
  code TEXT,
  country TEXT,
  logo_url TEXT,
  -- When 1, import must not overwrite name / short_name / code
  name_curated INTEGER NOT NULL DEFAULT 0 CHECK (name_curated IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  api_football_id INTEGER NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  pitch_name TEXT NOT NULL,
  firstname TEXT,
  lastname TEXT,
  is_mononym INTEGER NOT NULL DEFAULT 0 CHECK (is_mononym IN (0, 1)),
  -- When 1, import must not overwrite display_name / pitch_name / firstname / lastname / is_mononym
  display_name_curated INTEGER NOT NULL DEFAULT 0 CHECK (display_name_curated IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  alias TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'import' CHECK (source IN ('import', 'curated')),
  created_at TEXT NOT NULL,
  UNIQUE (player_id, alias)
);

CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  api_football_id INTEGER NOT NULL UNIQUE,
  season_id INTEGER NOT NULL REFERENCES seasons(id),
  round TEXT,
  kickoff_utc TEXT,
  status TEXT,
  home_club_id INTEGER NOT NULL REFERENCES clubs(id),
  away_club_id INTEGER NOT NULL REFERENCES clubs(id),
  home_goals INTEGER,
  away_goals INTEGER,
  venue TEXT,
  is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS match_team_lineups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  club_id INTEGER NOT NULL REFERENCES clubs(id),
  formation TEXT,
  player_primary TEXT,
  player_border TEXT,
  gk_primary TEXT,
  gk_border TEXT,
  -- When 1, import must not overwrite formation
  formation_curated INTEGER NOT NULL DEFAULT 0 CHECK (formation_curated IN (0, 1)),
  -- When 1, import must not overwrite kit colors
  kit_curated INTEGER NOT NULL DEFAULT 0 CHECK (kit_curated IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (match_id, club_id)
);

CREATE TABLE IF NOT EXISTS match_lineup_players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_team_lineup_id INTEGER NOT NULL REFERENCES match_team_lineups(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id),
  shirt_number INTEGER,
  grid TEXT,
  sort_order INTEGER NOT NULL,
  UNIQUE (match_team_lineup_id, player_id)
);

CREATE TABLE IF NOT EXISTS content_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_seasons_competition ON seasons(competition_id);
CREATE INDEX IF NOT EXISTS idx_matches_season ON matches(season_id);
CREATE INDEX IF NOT EXISTS idx_matches_home ON matches(home_club_id);
CREATE INDEX IF NOT EXISTS idx_matches_away ON matches(away_club_id);
CREATE INDEX IF NOT EXISTS idx_player_aliases_alias ON player_aliases(alias);
CREATE INDEX IF NOT EXISTS idx_lineup_players_lineup ON match_lineup_players(match_team_lineup_id);
