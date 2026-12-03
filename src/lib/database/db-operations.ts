import { getDatabase } from './database';
import type {
  Tournament,
  Participant,
  BadmintonMatch,
  BadmintonGame,
  TennisMatch,
  TennisSet,
  TableTennisMatch,
  TableTennisGame,
  PickleballMatch,
  PickleballGame,
  Match,
  MatchStatus,
  SportType,
  TournamentType,
  Pool,
  QualifierRecord,
  WildcardMetric,
} from '@/types';

// ─── Tournaments ─────────────────────────────────────────────────────────────

const TOURNAMENT_COLUMNS =
  'id, name, sport, type, status, created_at as createdAt, updated_at as updatedAt, pool_count as poolCount, starting_slots as startingSlots, qualifiers_per_pool as qualifiersPerPool, wildcard_metric as wildcardMetric, stage, pool_seed as poolSeed, bracket_seed as bracketSeed';

export function createTournament(
  name: string,
  sport: SportType,
  type: TournamentType = 'round_robin'
): Tournament {
  const db = getDatabase();
  const result = db.runSync(
    'INSERT INTO tournaments (name, sport, type, status) VALUES (?, ?, ?, ?)',
    name,
    sport,
    type,
    'upcoming'
  );

  return {
    id: Number(result.lastInsertRowId),
    name,
    sport,
    type,
    status: 'upcoming',
    createdAt: Math.floor(Date.now() / 1000),
    updatedAt: Math.floor(Date.now() / 1000),
  };
}

export function getTournaments(): Tournament[] {
  const db = getDatabase();
  const rows = db.getAllSync<Tournament>(
    `SELECT ${TOURNAMENT_COLUMNS} FROM tournaments ORDER BY created_at DESC`
  );
  return rows;
}

export function getTournament(id: number): Tournament | null {
  const db = getDatabase();
  const row = db.getFirstSync<Tournament>(
    `SELECT ${TOURNAMENT_COLUMNS} FROM tournaments WHERE id = ?`,
    id
  );
  return row ?? null;
}

interface TournamentPoolConfig {
  poolCount: number;
  startingSlots: number;
  qualifiersPerPool: number;
  wildcardMetric: WildcardMetric;
  poolSeed: number;
}

export function setTournamentPoolConfig(id: number, config: TournamentPoolConfig) {
  const db = getDatabase();
  db.runSync(
    'UPDATE tournaments SET pool_count = ?, starting_slots = ?, qualifiers_per_pool = ?, wildcard_metric = ?, pool_seed = ?, stage = ? WHERE id = ?',
    config.poolCount,
    config.startingSlots,
    config.qualifiersPerPool,
    config.wildcardMetric,
    config.poolSeed,
    'pools',
    id
  );
}

export function setPoolAdvancement(
  id: number,
  advancement: { startingSlots: number; qualifiersPerPool: number; wildcardMetric: WildcardMetric }
) {
  const db = getDatabase();
  db.runSync(
    'UPDATE tournaments SET starting_slots = ?, qualifiers_per_pool = ?, wildcard_metric = ? WHERE id = ?',
    advancement.startingSlots,
    advancement.qualifiersPerPool,
    advancement.wildcardMetric,
    id
  );
}

// Games are removed explicitly because the web emulator does not cascade deletes.
export function deleteBadmintonFixtures(tournamentId: number) {
  const db = getDatabase();
  for (const match of getBadmintonMatches(tournamentId)) {
    db.runSync('DELETE FROM badminton_match_games WHERE match_id = ?', match.id);
  }
  db.runSync('DELETE FROM badminton_matches WHERE tournament_id = ?', tournamentId);
}

// Setting the knockout is one-way: it moves the stage on, which also closes late additions.
export function markKnockoutSet(id: number, bracketSeed: number) {
  const db = getDatabase();
  db.runSync(
    'UPDATE tournaments SET stage = ?, bracket_seed = ? WHERE id = ?',
    'knockout',
    bracketSeed,
    id
  );
}

// ─── Pools & Qualifiers ──────────────────────────────────────────────────────

export function createPool(tournamentId: number, position: number, name: string): number {
  const db = getDatabase();
  const result = db.runSync(
    'INSERT INTO pools (tournament_id, position, name) VALUES (?, ?, ?)',
    tournamentId,
    position,
    name
  );
  return Number(result.lastInsertRowId);
}

export function getPools(tournamentId: number): Pool[] {
  const db = getDatabase();
  return db.getAllSync<Pool>(
    'SELECT id, tournament_id as tournamentId, position, name FROM pools WHERE tournament_id = ? ORDER BY position',
    tournamentId
  );
}

export function setParticipantPool(participantId: number, poolId: number) {
  const db = getDatabase();
  db.runSync('UPDATE participants SET pool_id = ? WHERE id = ?', poolId, participantId);
}

export function insertQualifiers(tournamentId: number, records: QualifierRecord[]) {
  const db = getDatabase();
  for (const record of records) {
    db.runSync(
      'INSERT INTO qualifiers (tournament_id, participant_id, pool_id, pool_rank, source) VALUES (?, ?, ?, ?, ?)',
      tournamentId,
      record.participantId,
      record.poolId,
      record.poolRank,
      record.source
    );
  }
}

export function getQualifiers(tournamentId: number): QualifierRecord[] {
  const db = getDatabase();
  return db.getAllSync<QualifierRecord>(
    'SELECT participant_id as participantId, pool_id as poolId, pool_rank as poolRank, source FROM qualifiers WHERE tournament_id = ?',
    tournamentId
  );
}

export function updateTournamentStatus(id: number, status: Tournament['status']) {
  const db = getDatabase();
  db.runSync(
    "UPDATE tournaments SET status = ?, updated_at = strftime('%s', 'now') WHERE id = ?",
    status,
    id
  );
}

export function updateTournamentName(id: number, name: string) {
  const db = getDatabase();
  db.runSync(
    "UPDATE tournaments SET name = ?, updated_at = strftime('%s', 'now') WHERE id = ?",
    name,
    id
  );
}

export function deleteTournament(id: number) {
  const db = getDatabase();
  db.runSync('DELETE FROM tournaments WHERE id = ?', id);
}

// Deletes every tournament. Participants, matches, pools and qualifiers go with
// each one through the per-tournament cascade, which both platforms already handle.
export function deleteAllTournaments() {
  for (const tournament of getTournaments()) {
    deleteTournament(tournament.id);
  }
}

// ─── Participants ────────────────────────────────────────────────────────────

export function createParticipant(tournamentId: number, name: string): Participant {
  const db = getDatabase();
  const clean = name.trim();
  const existing = db.getAllSync<{ name: string }>(
    'SELECT name FROM participants WHERE tournament_id = ?',
    tournamentId
  );
  if (existing.some((r) => r.name === clean)) {
    throw new Error(`Player "${clean}" already exists in this tournament`);
  }
  const result = db.runSync(
    'INSERT INTO participants (tournament_id, name) VALUES (?, ?)',
    tournamentId,
    clean
  );

  return {
    id: Number(result.lastInsertRowId),
    tournamentId,
    name,
    createdAt: Math.floor(Date.now() / 1000),
  };
}

export function createParticipants(tournamentId: number, names: string[]): Participant[] {
  const db = getDatabase();
  const existing = db.getAllSync<{ id: number; name: string }>(
    'SELECT id, name FROM participants WHERE tournament_id = ?',
    tournamentId
  );
  const existingIds = new Set(existing.map((participant) => participant.id));
  const knownNames = new Set(existing.map((participant) => participant.name));
  const cleanNames = names.map((name) => name.trim());

  for (const name of cleanNames) {
    if (knownNames.has(name)) {
      throw new Error(`Player "${name}" already exists in this tournament`);
    }
    knownNames.add(name);
  }

  const batchSize = 400;
  for (let offset = 0; offset < cleanNames.length; offset += batchSize) {
    const batch = cleanNames.slice(offset, offset + batchSize);
    const values = batch.map(() => '(?, ?)').join(', ');
    const params = batch.flatMap((name) => [tournamentId, name]);
    db.runSync(
      `INSERT INTO participants (tournament_id, name) VALUES ${values}`,
      ...params
    );
  }

  return db.getAllSync<Participant>(
    'SELECT id, tournament_id as tournamentId, name, created_at as createdAt, pool_id as poolId FROM participants WHERE tournament_id = ? ORDER BY id',
    tournamentId
  ).filter((participant) => !existingIds.has(participant.id));
}

export function getParticipants(tournamentId: number): Participant[] {
  const db = getDatabase();
  const rows = db.getAllSync<Participant>(
    'SELECT id, tournament_id as tournamentId, name, created_at as createdAt, pool_id as poolId FROM participants WHERE tournament_id = ? ORDER BY id',
    tournamentId
  );
  return rows;
}

export function getAllParticipantNames(): { name: string; lastUsedAt: number }[] {
  const db = getDatabase();
  const rows = db.getAllSync<{ name: string; createdAt: number }>(
    'SELECT name, created_at as createdAt FROM participants'
  );
  
  // Group by normalized name (case-insensitive, trimmed), keep most recent
  const byKey = new Map<string, { name: string; lastUsedAt: number }>();
  for (const row of rows) {
    const trimmed = row.name.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const existing = byKey.get(key);
    if (!existing || row.createdAt > existing.lastUsedAt) {
      byKey.set(key, { name: trimmed, lastUsedAt: row.createdAt });
    }
  }
  
  return Array.from(byKey.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt);
}

export function updateParticipantName(id: number, name: string) {
  const db = getDatabase();
  const clean = name.trim();
  if (!clean) throw new Error('Player name cannot be blank');
  const current = db.getFirstSync<{ tournamentId: number }>(
    'SELECT tournament_id as tournamentId FROM participants WHERE id = ?',
    id
  );
  if (current) {
    const clash = db.getFirstSync<{ id: number }>(
      'SELECT id FROM participants WHERE tournament_id = ? AND name = ? AND id != ?',
      current.tournamentId,
      clean,
      id
    );
    if (clash) throw new Error(`Player "${clean}" already exists in this tournament`);
  }
  db.runSync('UPDATE participants SET name = ? WHERE id = ?', clean, id);
}

// ─── Game Matches ───────────────────────────────────────────────────────

interface GameMatchCreateOptions {
  round?: number;
  bracketPosition?: number;
  feedsIntoMatchId?: number | null;
  feedsIntoSlot?: 'A' | 'B' | null;
}

interface BadmintonMatchCreateOptions extends GameMatchCreateOptions {
  poolId?: number | null;
}

interface CreatedGameMatch {
  id: number;
  tournamentId: number;
  participantAId: number | null;
  participantBId: number | null;
  gamePoint: number;
  bestOfGames: number;
  status: 'upcoming';
  winnerId: null;
  createdAt: number;
  round: number;
  bracketPosition: number;
  feedsIntoMatchId: number | null;
  feedsIntoSlot: 'A' | 'B' | null;
}

interface MatchStorage {
  matchTable: string;
  unitTable: string;
  matchColumns: string;
  unitColumns: string;
  matchOrder: string;
  unitNumberColumn: string;
  scoreAColumn: string;
  scoreBColumn: string;
  hasPoolId: boolean;
}

const MATCH_STORAGE: Record<SportType, MatchStorage> = {
  badminton: {
    matchTable: 'badminton_matches',
    unitTable: 'badminton_match_games',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, game_point as gamePoint, best_of_games as bestOfGames, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, pool_id as poolId, court',
    unitColumns: 'id, match_id as matchId, game_number as gameNumber, score_a as scoreA, score_b as scoreB',
    matchOrder: 'round, bracket_position, id',
    unitNumberColumn: 'game_number',
    scoreAColumn: 'score_a',
    scoreBColumn: 'score_b',
    hasPoolId: true,
  },
  tennis: {
    matchTable: 'tennis_matches',
    unitTable: 'tennis_match_sets',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, sets_to_win as setsToWin, games_to_win_per_set as gamesToWinPerSet, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, court',
    unitColumns: 'id, match_id as matchId, set_number as setNumber, games_a as gamesA, games_b as gamesB',
    matchOrder: 'round, bracket_position',
    unitNumberColumn: 'set_number',
    scoreAColumn: 'games_a',
    scoreBColumn: 'games_b',
    hasPoolId: false,
  },
  table_tennis: {
    matchTable: 'table_tennis_matches',
    unitTable: 'table_tennis_match_games',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, game_point as gamePoint, best_of_games as bestOfGames, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, court',
    unitColumns: 'id, match_id as matchId, game_number as gameNumber, score_a as scoreA, score_b as scoreB',
    matchOrder: 'round, bracket_position',
    unitNumberColumn: 'game_number',
    scoreAColumn: 'score_a',
    scoreBColumn: 'score_b',
    hasPoolId: false,
  },
  pickleball: {
    matchTable: 'pickleball_matches',
    unitTable: 'pickleball_match_games',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, game_point as gamePoint, best_of_games as bestOfGames, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, court',
    unitColumns: 'id, match_id as matchId, game_number as gameNumber, score_a as scoreA, score_b as scoreB',
    matchOrder: 'round, bracket_position',
    unitNumberColumn: 'game_number',
    scoreAColumn: 'score_a',
    scoreBColumn: 'score_b',
    hasPoolId: false,
  },
};

type GameMatchSport = Exclude<SportType, 'tennis'>;

function createGameMatch(
  sport: GameMatchSport,
  tournamentId: number,
  participantAId: number | null,
  participantBId: number | null,
  gamePoint: number,
  bestOfGames: number,
  options: GameMatchCreateOptions = {},
  poolId: number | null = null
): CreatedGameMatch {
  const db = getDatabase();
  const {
    round = 1,
    bracketPosition = 1,
    feedsIntoMatchId = null,
    feedsIntoSlot = null,
  } = options;
  const tables = MATCH_STORAGE[sport];
  const poolColumn = tables.hasPoolId ? ', pool_id' : '';
  const poolPlaceholder = tables.hasPoolId ? ', ?' : '';
  const result = db.runSync(
    `INSERT INTO ${tables.matchTable}
     (tournament_id, participant_a_id, participant_b_id, game_point, best_of_games,
      status, winner_id, round, bracket_position, feeds_into_match_id, feeds_into_slot${poolColumn})
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${poolPlaceholder})`,
    tournamentId,
    participantAId,
    participantBId,
    gamePoint,
    bestOfGames,
    'upcoming',
    null,
    round,
    bracketPosition,
    feedsIntoMatchId,
    feedsIntoSlot,
    ...(tables.hasPoolId ? [poolId] : [])
  );
  const matchId = Number(result.lastInsertRowId);

  if (participantAId !== null && participantBId !== null) {
    for (let gameNumber = 1; gameNumber <= bestOfGames; gameNumber++) {
      db.runSync(
        `INSERT INTO ${tables.unitTable} (match_id, game_number) VALUES (?, ?)`,
        matchId,
        gameNumber
      );
    }
  }

  return {
    id: matchId,
    tournamentId,
    participantAId,
    participantBId,
    gamePoint,
    bestOfGames,
    status: 'upcoming',
    winnerId: null,
    createdAt: Math.floor(Date.now() / 1000),
    round,
    bracketPosition,
    feedsIntoMatchId,
    feedsIntoSlot,
  };
}

export function createBadmintonMatch(
  tournamentId: number,
  participantAId: number | null,
  participantBId: number | null,
  gamePoint: number,
  bestOfGames: number,
  options: BadmintonMatchCreateOptions = {}
): BadmintonMatch {
  return {
    ...createGameMatch(
      'badminton',
      tournamentId,
      participantAId,
      participantBId,
      gamePoint,
      bestOfGames,
      options,
      options.poolId ?? null
    ),
    poolId: options.poolId ?? null,
  };
}

export function getMatchesBySport(sport: 'badminton', tournamentId: number): BadmintonMatch[];
export function getMatchesBySport(sport: 'tennis', tournamentId: number): TennisMatch[];
export function getMatchesBySport(sport: 'table_tennis', tournamentId: number): TableTennisMatch[];
export function getMatchesBySport(sport: 'pickleball', tournamentId: number): PickleballMatch[];
export function getMatchesBySport(sport: SportType, tournamentId: number): Match[];
export function getMatchesBySport(sport: SportType, tournamentId: number): Match[] {
  const { matchTable, matchColumns, matchOrder } = MATCH_STORAGE[sport];
  return getDatabase().getAllSync<Match>(
    `SELECT ${matchColumns} FROM ${matchTable} WHERE tournament_id = ? ORDER BY ${matchOrder}`,
    tournamentId
  );
}

type MatchScoringUnits = BadmintonGame[] | TennisSet[] | TableTennisGame[] | PickleballGame[];

export function getMatchUnitsBySport(sport: 'badminton', matchId: number): BadmintonGame[];
export function getMatchUnitsBySport(sport: 'tennis', matchId: number): TennisSet[];
export function getMatchUnitsBySport(sport: 'table_tennis', matchId: number): TableTennisGame[];
export function getMatchUnitsBySport(sport: 'pickleball', matchId: number): PickleballGame[];
export function getMatchUnitsBySport(sport: SportType, matchId: number): MatchScoringUnits;
export function getMatchUnitsBySport(sport: SportType, matchId: number): MatchScoringUnits {
  const { unitTable, unitColumns, unitNumberColumn } = MATCH_STORAGE[sport];
  return getDatabase().getAllSync<BadmintonGame | TennisSet | TableTennisGame | PickleballGame>(
    `SELECT ${unitColumns} FROM ${unitTable} WHERE match_id = ? ORDER BY ${unitNumberColumn}`,
    matchId
  ) as MatchScoringUnits;
}

export function updateMatchUnitBySport(
  sport: SportType,
  matchId: number,
  unitNumber: number,
  scoreA: number | null,
  scoreB: number | null
): void {
  const { unitTable, unitNumberColumn, scoreAColumn, scoreBColumn } = MATCH_STORAGE[sport];
  getDatabase().runSync(
    `UPDATE ${unitTable} SET ${scoreAColumn} = ?, ${scoreBColumn} = ? WHERE match_id = ? AND ${unitNumberColumn} = ?`,
    scoreA,
    scoreB,
    matchId,
    unitNumber
  );
}

export function updateMatchStatusBySport(
  sport: SportType,
  matchId: number,
  status: MatchStatus,
  winnerId: number | null
): void {
  getDatabase().runSync(
    `UPDATE ${MATCH_STORAGE[sport].matchTable} SET status = ?, winner_id = ?, court = NULL WHERE id = ?`,
    status,
    winnerId,
    matchId
  );
}

export function getBadmintonMatches(tournamentId: number): BadmintonMatch[] {
  return getMatchesBySport('badminton', tournamentId);
}

export function getBadmintonGames(matchId: number): BadmintonGame[] {
  return getMatchUnitsBySport('badminton', matchId);
}

export function updateBadmintonGame(
  matchId: number,
  gameNumber: number,
  scoreA: number | null,
  scoreB: number | null
) {
  updateMatchUnitBySport('badminton', matchId, gameNumber, scoreA, scoreB);
}

export function updateBadmintonMatchStatus(
  matchId: number,
  status: BadmintonMatch['status'],
  winnerId: number | null
) {
  updateMatchStatusBySport('badminton', matchId, status, winnerId);
}

// ─── Live flag ───────────────────────────────────────────────────────────────

// A Live match is one with status in_progress and an optional court number.
export function setMatchLive(sport: SportType, matchId: number, court: number | null) {
  const db = getDatabase();
  db.runSync(`UPDATE ${MATCH_STORAGE[sport].matchTable} SET status = ?, court = ? WHERE id = ?`, 'in_progress', court, matchId);
}

// ─── Tennis Matches ──────────────────────────────────────────────────────────

interface TennisMatchCreateOptions {
  round?: number;
  bracketPosition?: number;
  feedsIntoMatchId?: number | null;
  feedsIntoSlot?: 'A' | 'B' | null;
}

export function createTennisMatch(
  tournamentId: number,
  participantAId: number | null,
  participantBId: number | null,
  setsToWin: number,
  gamesToWinPerSet: number,
  options: TennisMatchCreateOptions = {}
): TennisMatch {
  const db = getDatabase();
  const {
    round = 1,
    bracketPosition = 1,
    feedsIntoMatchId = null,
    feedsIntoSlot = null,
  } = options;

  const result = db.runSync(
    `INSERT INTO tennis_matches 
     (tournament_id, participant_a_id, participant_b_id, sets_to_win, games_to_win_per_set, 
      status, winner_id, round, bracket_position, feeds_into_match_id, feeds_into_slot) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    tournamentId,
    participantAId,
    participantBId,
    setsToWin,
    gamesToWinPerSet,
    'upcoming',
    null,
    round,
    bracketPosition,
    feedsIntoMatchId,
    feedsIntoSlot
  );

  const matchId = Number(result.lastInsertRowId);
  const maxSets = setsToWin * 2 - 1;

  // Create empty sets (only if both participants are known)
  if (participantAId !== null && participantBId !== null) {
    for (let i = 1; i <= maxSets; i++) {
      db.runSync(
        'INSERT INTO tennis_match_sets (match_id, set_number) VALUES (?, ?)',
        matchId,
        i
      );
    }
  }

  return {
    id: matchId,
    tournamentId,
    participantAId,
    participantBId,
    setsToWin,
    gamesToWinPerSet,
    status: 'upcoming',
    winnerId: null,
    createdAt: Math.floor(Date.now() / 1000),
    round,
    bracketPosition,
    feedsIntoMatchId,
    feedsIntoSlot,
  };
}

export function getTennisMatches(tournamentId: number): TennisMatch[] {
  return getMatchesBySport('tennis', tournamentId);
}

export function getTennisSets(matchId: number): TennisSet[] {
  return getMatchUnitsBySport('tennis', matchId);
}

export function updateTennisSet(
  matchId: number,
  setNumber: number,
  gamesA: number | null,
  gamesB: number | null
) {
  updateMatchUnitBySport('tennis', matchId, setNumber, gamesA, gamesB);
}

export function updateTennisMatchStatus(
  matchId: number,
  status: TennisMatch['status'],
  winnerId: number | null
) {
  updateMatchStatusBySport('tennis', matchId, status, winnerId);
}

// ─── Table Tennis Matches ────────────────────────────────────────────────────

type TableTennisMatchCreateOptions = GameMatchCreateOptions;

export function createTableTennisMatch(
  tournamentId: number,
  participantAId: number | null,
  participantBId: number | null,
  gamePoint: number,
  bestOfGames: number,
  options: TableTennisMatchCreateOptions = {}
): TableTennisMatch {
  return createGameMatch(
    'table_tennis',
    tournamentId,
    participantAId,
    participantBId,
    gamePoint,
    bestOfGames,
    options
  );
}

export function getTableTennisMatches(tournamentId: number): TableTennisMatch[] {
  return getMatchesBySport('table_tennis', tournamentId);
}

export function getTableTennisGames(matchId: number): TableTennisGame[] {
  return getMatchUnitsBySport('table_tennis', matchId);
}

export function updateTableTennisGame(
  matchId: number,
  gameNumber: number,
  scoreA: number | null,
  scoreB: number | null
) {
  updateMatchUnitBySport('table_tennis', matchId, gameNumber, scoreA, scoreB);
}

export function updateTableTennisMatchStatus(
  matchId: number,
  status: TableTennisMatch['status'],
  winnerId: number | null
) {
  updateMatchStatusBySport('table_tennis', matchId, status, winnerId);
}

// ─── Knockout Tournament Operations ──────────────────────────────────────────

export function updateBadmintonMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  const db = getDatabase();
  const column = slot === 'A' ? 'participant_a_id' : 'participant_b_id';
  db.runSync(
    `UPDATE badminton_matches SET ${column} = ? WHERE id = ?`,
    participantId,
    matchId
  );

  // Create empty games if both participants are now known
  const match = db.getFirstSync<BadmintonMatch>(
    `SELECT id, participant_a_id as participantAId, participant_b_id as participantBId, best_of_games as bestOfGames
     FROM badminton_matches WHERE id = ?`,
    matchId
  );

  if (match && match.participantAId !== null && match.participantBId !== null) {
    // Check if games already exist
    const existingGames = db.getAllSync(
      'SELECT id FROM badminton_match_games WHERE match_id = ?',
      matchId
    );

    if (existingGames.length === 0) {
      // Create empty games
      for (let i = 1; i <= match.bestOfGames; i++) {
        db.runSync(
          'INSERT INTO badminton_match_games (match_id, game_number) VALUES (?, ?)',
          matchId,
          i
        );
      }
    }
  }
}

export function updateTennisMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  const db = getDatabase();
  const column = slot === 'A' ? 'participant_a_id' : 'participant_b_id';
  db.runSync(
    `UPDATE tennis_matches SET ${column} = ? WHERE id = ?`,
    participantId,
    matchId
  );

  // Create empty sets if both participants are now known
  const match = db.getFirstSync<TennisMatch>(
    `SELECT id, participant_a_id as participantAId, participant_b_id as participantBId, sets_to_win as setsToWin
     FROM tennis_matches WHERE id = ?`,
    matchId
  );

  if (match && match.participantAId !== null && match.participantBId !== null) {
    // Check if sets already exist
    const existingSets = db.getAllSync(
      'SELECT id FROM tennis_match_sets WHERE match_id = ?',
      matchId
    );

    if (existingSets.length === 0) {
      // Create empty sets
      const maxSets = match.setsToWin * 2 - 1;
      for (let i = 1; i <= maxSets; i++) {
        db.runSync(
          'INSERT INTO tennis_match_sets (match_id, set_number) VALUES (?, ?)',
          matchId,
          i
        );
      }
    }
  }
}

export function updateBadmintonMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  const db = getDatabase();
  db.runSync(
    'UPDATE badminton_matches SET feeds_into_match_id = ?, feeds_into_slot = ? WHERE id = ?',
    feedsIntoMatchId,
    feedsIntoSlot,
    matchId
  );
}

export function updateTennisMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  const db = getDatabase();
  db.runSync(
    'UPDATE tennis_matches SET feeds_into_match_id = ?, feeds_into_slot = ? WHERE id = ?',
    feedsIntoMatchId,
    feedsIntoSlot,
    matchId
  );
}

export function updateTableTennisMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  const db = getDatabase();
  const column = slot === 'A' ? 'participant_a_id' : 'participant_b_id';
  db.runSync(
    `UPDATE table_tennis_matches SET ${column} = ? WHERE id = ?`,
    participantId,
    matchId
  );

  const match = db.getFirstSync<TableTennisMatch>(
    `SELECT id, participant_a_id as participantAId, participant_b_id as participantBId, best_of_games as bestOfGames
     FROM table_tennis_matches WHERE id = ?`,
    matchId
  );

  if (match && match.participantAId !== null && match.participantBId !== null) {
    const existingGames = db.getAllSync(
      'SELECT id FROM table_tennis_match_games WHERE match_id = ?',
      matchId
    );

    if (existingGames.length === 0) {
      for (let i = 1; i <= match.bestOfGames; i++) {
        db.runSync(
          'INSERT INTO table_tennis_match_games (match_id, game_number) VALUES (?, ?)',
          matchId,
          i
        );
      }
    }
  }
}

export function updateTableTennisMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  const db = getDatabase();
  db.runSync(
    'UPDATE table_tennis_matches SET feeds_into_match_id = ?, feeds_into_slot = ? WHERE id = ?',
    feedsIntoMatchId,
    feedsIntoSlot,
    matchId
  );
}

// ─── Pickleball Matches ──────────────────────────────────────────────────────

type PickleballMatchCreateOptions = GameMatchCreateOptions;

export function createPickleballMatch(
  tournamentId: number,
  participantAId: number | null,
  participantBId: number | null,
  gamePoint: number,
  bestOfGames: number,
  options: PickleballMatchCreateOptions = {}
): PickleballMatch {
  return createGameMatch(
    'pickleball',
    tournamentId,
    participantAId,
    participantBId,
    gamePoint,
    bestOfGames,
    options
  );
}

export function getPickleballMatches(tournamentId: number): PickleballMatch[] {
  return getMatchesBySport('pickleball', tournamentId);
}

export function getPickleballGames(matchId: number): PickleballGame[] {
  return getMatchUnitsBySport('pickleball', matchId);
}

export function updatePickleballGame(
  matchId: number,
  gameNumber: number,
  scoreA: number | null,
  scoreB: number | null
) {
  updateMatchUnitBySport('pickleball', matchId, gameNumber, scoreA, scoreB);
}

export function updatePickleballMatchStatus(
  matchId: number,
  status: PickleballMatch['status'],
  winnerId: number | null
) {
  updateMatchStatusBySport('pickleball', matchId, status, winnerId);
}

export function updatePickleballMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  const db = getDatabase();
  const column = slot === 'A' ? 'participant_a_id' : 'participant_b_id';
  db.runSync(
    `UPDATE pickleball_matches SET ${column} = ? WHERE id = ?`,
    participantId,
    matchId
  );

  const match = db.getFirstSync<PickleballMatch>(
    `SELECT id, participant_a_id as participantAId, participant_b_id as participantBId, best_of_games as bestOfGames
     FROM pickleball_matches WHERE id = ?`,
    matchId
  );

  if (match && match.participantAId !== null && match.participantBId !== null) {
    const existingGames = db.getAllSync(
      'SELECT id FROM pickleball_match_games WHERE match_id = ?',
      matchId
    );

    if (existingGames.length === 0) {
      for (let i = 1; i <= match.bestOfGames; i++) {
        db.runSync(
          'INSERT INTO pickleball_match_games (match_id, game_number) VALUES (?, ?)',
          matchId,
          i
        );
      }
    }
  }
}

export function updatePickleballMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  const db = getDatabase();
  db.runSync(
    'UPDATE pickleball_matches SET feeds_into_match_id = ?, feeds_into_slot = ? WHERE id = ?',
    feedsIntoMatchId,
    feedsIntoSlot,
    matchId
  );
}

// ─── Tournament Format & Score Reset Operations ────────────────────────────

export function hasTournamentScores(tournamentId: number, sport: SportType): boolean {
  if (sport === 'badminton') {
    const matches = getBadmintonMatches(tournamentId);
    for (const match of matches) {
      const games = getBadmintonGames(match.id);
      if (games.some((g) => g.scoreA !== null || g.scoreB !== null)) return true;
    }
    return false;
  } else if (sport === 'tennis') {
    const matches = getTennisMatches(tournamentId);
    for (const match of matches) {
      const sets = getTennisSets(match.id);
      if (sets.some((s) => s.gamesA !== null || s.gamesB !== null)) return true;
    }
    return false;
  } else if (sport === 'table_tennis') {
    const matches = getTableTennisMatches(tournamentId);
    for (const match of matches) {
      const games = getTableTennisGames(match.id);
      if (games.some((g) => g.scoreA !== null || g.scoreB !== null)) return true;
    }
    return false;
  } else {
    const matches = getPickleballMatches(tournamentId);
    for (const match of matches) {
      const games = getPickleballGames(match.id);
      if (games.some((g) => g.scoreA !== null || g.scoreB !== null)) return true;
    }
    return false;
  }
}

export function getTournamentMaxScore(tournamentId: number, sport: SportType): number {
  if (sport === 'badminton') {
    const matches = getBadmintonMatches(tournamentId);
    return matches.length > 0 ? matches[0].gamePoint : 21;
  } else if (sport === 'tennis') {
    const matches = getTennisMatches(tournamentId);
    return matches.length > 0 ? matches[0].gamesToWinPerSet : 6;
  } else if (sport === 'table_tennis') {
    const matches = getTableTennisMatches(tournamentId);
    return matches.length > 0 ? matches[0].gamePoint : 11;
  } else {
    const matches = getPickleballMatches(tournamentId);
    return matches.length > 0 ? matches[0].gamePoint : 11;
  }
}

function resetTournamentScores(
  tournamentId: number,
  sport: SportType,
  tournamentType: TournamentType
): void {
  if (sport === 'badminton') {
    const matches = getBadmintonMatches(tournamentId);
    for (const match of matches) {
      const games = getBadmintonGames(match.id);
      for (const game of games) {
        if (game.scoreA !== null || game.scoreB !== null) {
          updateBadmintonGame(match.id, game.gameNumber, null, null);
        }
      }
      if (tournamentType === 'round_robin') {
        updateBadmintonMatchStatus(match.id, 'upcoming', null);
      } else {
        if (match.round === 1 && match.participantBId === null) {
          updateBadmintonMatchStatus(match.id, 'completed', match.participantAId);
        } else {
          updateBadmintonMatchStatus(match.id, 'upcoming', null);
        }
      }
    }

    if (tournamentType === 'knockout') {
      const byeWinnersByConsumer = new Map<number, { slot: 'A' | 'B'; winnerId: number }>();
      for (const m of matches) {
        if (m.round === 1 && m.participantBId === null && m.participantAId !== null) {
          if (m.feedsIntoMatchId != null && m.feedsIntoSlot != null) {
            byeWinnersByConsumer.set(m.feedsIntoMatchId, {
              slot: m.feedsIntoSlot,
              winnerId: m.participantAId,
            });
          }
        }
      }
      for (const m of matches) {
        if ((m.round || 1) > 1) {
          const byeAdv = byeWinnersByConsumer.get(m.id);
          const slotA = byeAdv?.slot === 'A' ? byeAdv.winnerId : null;
          const slotB = byeAdv?.slot === 'B' ? byeAdv.winnerId : null;
          updateBadmintonMatchParticipant(m.id, 'A', slotA);
          updateBadmintonMatchParticipant(m.id, 'B', slotB);
        }
      }
    } else if (tournamentType === 'round_robin') {
      // Pool knockouts keep round one; later rounds refill from results.
      for (const m of matches) {
        if ((m.round || 1) > 1) {
          updateBadmintonMatchParticipant(m.id, 'A', null);
          updateBadmintonMatchParticipant(m.id, 'B', null);
        }
      }
    }
  } else if (sport === 'tennis') {
    const matches = getTennisMatches(tournamentId);
    for (const match of matches) {
      const sets = getTennisSets(match.id);
      for (const set of sets) {
        if (set.gamesA !== null || set.gamesB !== null) {
          updateTennisSet(match.id, set.setNumber, null, null);
        }
      }
      if (tournamentType === 'round_robin') {
        updateTennisMatchStatus(match.id, 'upcoming', null);
      } else {
        if (match.round === 1 && match.participantBId === null) {
          updateTennisMatchStatus(match.id, 'completed', match.participantAId);
        } else {
          updateTennisMatchStatus(match.id, 'upcoming', null);
        }
      }
    }

    if (tournamentType === 'knockout') {
      const byeWinnersByConsumer = new Map<number, { slot: 'A' | 'B'; winnerId: number }>();
      for (const m of matches) {
        if (m.round === 1 && m.participantBId === null && m.participantAId !== null) {
          if (m.feedsIntoMatchId != null && m.feedsIntoSlot != null) {
            byeWinnersByConsumer.set(m.feedsIntoMatchId, {
              slot: m.feedsIntoSlot,
              winnerId: m.participantAId,
            });
          }
        }
      }
      for (const m of matches) {
        if ((m.round || 1) > 1) {
          const byeAdv = byeWinnersByConsumer.get(m.id);
          const slotA = byeAdv?.slot === 'A' ? byeAdv.winnerId : null;
          const slotB = byeAdv?.slot === 'B' ? byeAdv.winnerId : null;
          updateTennisMatchParticipant(m.id, 'A', slotA);
          updateTennisMatchParticipant(m.id, 'B', slotB);
        }
      }
    }
  } else if (sport === 'table_tennis') {
    const matches = getTableTennisMatches(tournamentId);
    for (const match of matches) {
      const games = getTableTennisGames(match.id);
      for (const game of games) {
        if (game.scoreA !== null || game.scoreB !== null) {
          updateTableTennisGame(match.id, game.gameNumber, null, null);
        }
      }
      if (tournamentType === 'round_robin') {
        updateTableTennisMatchStatus(match.id, 'upcoming', null);
      } else {
        if (match.round === 1 && match.participantBId === null) {
          updateTableTennisMatchStatus(match.id, 'completed', match.participantAId);
        } else {
          updateTableTennisMatchStatus(match.id, 'upcoming', null);
        }
      }
    }

    if (tournamentType === 'knockout') {
      const byeWinnersByConsumer = new Map<number, { slot: 'A' | 'B'; winnerId: number }>();
      for (const m of matches) {
        if (m.round === 1 && m.participantBId === null && m.participantAId !== null) {
          if (m.feedsIntoMatchId != null && m.feedsIntoSlot != null) {
            byeWinnersByConsumer.set(m.feedsIntoMatchId, {
              slot: m.feedsIntoSlot,
              winnerId: m.participantAId,
            });
          }
        }
      }
      for (const m of matches) {
        if ((m.round || 1) > 1) {
          const byeAdv = byeWinnersByConsumer.get(m.id);
          const slotA = byeAdv?.slot === 'A' ? byeAdv.winnerId : null;
          const slotB = byeAdv?.slot === 'B' ? byeAdv.winnerId : null;
          updateTableTennisMatchParticipant(m.id, 'A', slotA);
          updateTableTennisMatchParticipant(m.id, 'B', slotB);
        }
      }
    }
  } else {
    const matches = getPickleballMatches(tournamentId);
    for (const match of matches) {
      const games = getPickleballGames(match.id);
      for (const game of games) {
        if (game.scoreA !== null || game.scoreB !== null) {
          updatePickleballGame(match.id, game.gameNumber, null, null);
        }
      }
      if (tournamentType === 'round_robin') {
        updatePickleballMatchStatus(match.id, 'upcoming', null);
      } else {
        if (match.round === 1 && match.participantBId === null) {
          updatePickleballMatchStatus(match.id, 'completed', match.participantAId);
        } else {
          updatePickleballMatchStatus(match.id, 'upcoming', null);
        }
      }
    }

    if (tournamentType === 'knockout') {
      const byeWinnersByConsumer = new Map<number, { slot: 'A' | 'B'; winnerId: number }>();
      for (const m of matches) {
        if (m.round === 1 && m.participantBId === null && m.participantAId !== null) {
          if (m.feedsIntoMatchId != null && m.feedsIntoSlot != null) {
            byeWinnersByConsumer.set(m.feedsIntoMatchId, {
              slot: m.feedsIntoSlot,
              winnerId: m.participantAId,
            });
          }
        }
      }
      for (const m of matches) {
        if ((m.round || 1) > 1) {
          const byeAdv = byeWinnersByConsumer.get(m.id);
          const slotA = byeAdv?.slot === 'A' ? byeAdv.winnerId : null;
          const slotB = byeAdv?.slot === 'B' ? byeAdv.winnerId : null;
          updatePickleballMatchParticipant(m.id, 'A', slotA);
          updatePickleballMatchParticipant(m.id, 'B', slotB);
        }
      }
    }
  }

  updateTournamentStatus(tournamentId, 'upcoming');
}

export function updateTournamentMaxScore(
  tournamentId: number,
  sport: SportType,
  tournamentType: TournamentType,
  newMaxScore: number,
  resetScores: boolean
): void {
  const db = getDatabase();

  if (sport === 'badminton') {
    db.runSync(
      'UPDATE badminton_matches SET game_point = ? WHERE tournament_id = ?',
      newMaxScore,
      tournamentId
    );
  } else if (sport === 'tennis') {
    db.runSync(
      'UPDATE tennis_matches SET games_to_win_per_set = ? WHERE tournament_id = ?',
      newMaxScore,
      tournamentId
    );
  } else if (sport === 'table_tennis') {
    db.runSync(
      'UPDATE table_tennis_matches SET game_point = ? WHERE tournament_id = ?',
      newMaxScore,
      tournamentId
    );
  } else {
    db.runSync(
      'UPDATE pickleball_matches SET game_point = ? WHERE tournament_id = ?',
      newMaxScore,
      tournamentId
    );
  }

  if (resetScores) {
    resetTournamentScores(tournamentId, sport, tournamentType);
  } else {
    db.runSync(
      "UPDATE tournaments SET updated_at = strftime('%s', 'now') WHERE id = ?",
      tournamentId
    );
  }
}
