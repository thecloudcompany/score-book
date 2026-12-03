import { getDatabase } from './database';
import { updateTournamentStatus } from './tournament-operations';
import type {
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
} from '@/types';
// ─── Game Matches ───────────────────────────────────────────────────────

export function deleteBadmintonFixtures(tournamentId: number) {
  const db = getDatabase();
  for (const match of getBadmintonMatches(tournamentId)) {
    db.runSync('DELETE FROM badminton_match_games WHERE match_id = ?', match.id);
  }
  db.runSync('DELETE FROM badminton_matches WHERE tournament_id = ?', tournamentId);
}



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
  unitCountColumn: string;
  unitNumberColumn: string;
  scoreAColumn: string;
  scoreBColumn: string;
  maxScoreColumn: string;
  defaultMaxScore: number;
  hasPoolId: boolean;
}

const MATCH_STORAGE: Record<SportType, MatchStorage> = {
  badminton: {
    matchTable: 'badminton_matches',
    unitTable: 'badminton_match_games',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, game_point as gamePoint, best_of_games as bestOfGames, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, pool_id as poolId, court',
    unitColumns: 'id, match_id as matchId, game_number as gameNumber, score_a as scoreA, score_b as scoreB',
    matchOrder: 'round, bracket_position, id',
    unitCountColumn: 'best_of_games',
    unitNumberColumn: 'game_number',
    scoreAColumn: 'score_a',
    scoreBColumn: 'score_b',
    maxScoreColumn: 'game_point',
    defaultMaxScore: 21,
    hasPoolId: true,
  },
  tennis: {
    matchTable: 'tennis_matches',
    unitTable: 'tennis_match_sets',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, sets_to_win as setsToWin, games_to_win_per_set as gamesToWinPerSet, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, court',
    unitColumns: 'id, match_id as matchId, set_number as setNumber, games_a as gamesA, games_b as gamesB',
    matchOrder: 'round, bracket_position',
    unitCountColumn: 'sets_to_win',
    unitNumberColumn: 'set_number',
    scoreAColumn: 'games_a',
    scoreBColumn: 'games_b',
    maxScoreColumn: 'games_to_win_per_set',
    defaultMaxScore: 6,
    hasPoolId: false,
  },
  table_tennis: {
    matchTable: 'table_tennis_matches',
    unitTable: 'table_tennis_match_games',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, game_point as gamePoint, best_of_games as bestOfGames, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, court',
    unitColumns: 'id, match_id as matchId, game_number as gameNumber, score_a as scoreA, score_b as scoreB',
    matchOrder: 'round, bracket_position',
    unitCountColumn: 'best_of_games',
    unitNumberColumn: 'game_number',
    scoreAColumn: 'score_a',
    scoreBColumn: 'score_b',
    maxScoreColumn: 'game_point',
    defaultMaxScore: 11,
    hasPoolId: false,
  },
  pickleball: {
    matchTable: 'pickleball_matches',
    unitTable: 'pickleball_match_games',
    matchColumns: 'id, tournament_id as tournamentId, participant_a_id as participantAId, participant_b_id as participantBId, game_point as gamePoint, best_of_games as bestOfGames, status, winner_id as winnerId, created_at as createdAt, round, bracket_position as bracketPosition, feeds_into_match_id as feedsIntoMatchId, feeds_into_slot as feedsIntoSlot, court',
    unitColumns: 'id, match_id as matchId, game_number as gameNumber, score_a as scoreA, score_b as scoreB',
    matchOrder: 'round, bracket_position',
    unitCountColumn: 'best_of_games',
    unitNumberColumn: 'game_number',
    scoreAColumn: 'score_a',
    scoreBColumn: 'score_b',
    maxScoreColumn: 'game_point',
    defaultMaxScore: 11,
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

interface MatchUnitScore {
  unitNumber: number;
  scoreA: number | null;
  scoreB: number | null;
}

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

function updateMatchParticipantBySport(
  sport: SportType,
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  const db = getDatabase();
  const tables = MATCH_STORAGE[sport];
  const column = slot === 'A' ? 'participant_a_id' : 'participant_b_id';
  db.runSync(
    `UPDATE ${tables.matchTable} SET ${column} = ? WHERE id = ?`,
    participantId,
    matchId
  );

  const match = db.getFirstSync<{
    participantAId: number | null;
    participantBId: number | null;
    unitCount: number;
  }>(
    `SELECT participant_a_id as participantAId, participant_b_id as participantBId,
            ${tables.unitCountColumn} as unitCount
     FROM ${tables.matchTable} WHERE id = ?`,
    matchId
  );

  if (!match || match.participantAId === null || match.participantBId === null) return;

  const existingUnits = db.getAllSync(
    `SELECT id FROM ${tables.unitTable} WHERE match_id = ?`,
    matchId
  );
  if (existingUnits.length > 0) return;

  const unitCount = sport === 'tennis' ? match.unitCount * 2 - 1 : match.unitCount;
  for (let unitNumber = 1; unitNumber <= unitCount; unitNumber++) {
    db.runSync(
      `INSERT INTO ${tables.unitTable} (match_id, ${tables.unitNumberColumn}) VALUES (?, ?)`,
      matchId,
      unitNumber
    );
  }
}

export function updateBadmintonMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  updateMatchParticipantBySport('badminton', matchId, slot, participantId);
}

export function updateTennisMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  updateMatchParticipantBySport('tennis', matchId, slot, participantId);
}

export function updateTableTennisMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  updateMatchParticipantBySport('table_tennis', matchId, slot, participantId);
}

export function updatePickleballMatchParticipant(
  matchId: number,
  slot: 'A' | 'B',
  participantId: number | null
) {
  updateMatchParticipantBySport('pickleball', matchId, slot, participantId);
}

function updateMatchBracketLinkBySport(
  sport: SportType,
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  const db = getDatabase();
  db.runSync(
    `UPDATE ${MATCH_STORAGE[sport].matchTable}
     SET feeds_into_match_id = ?, feeds_into_slot = ? WHERE id = ?`,
    feedsIntoMatchId,
    feedsIntoSlot,
    matchId
  );
}

export function updateBadmintonMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  updateMatchBracketLinkBySport('badminton', matchId, feedsIntoMatchId, feedsIntoSlot);
}

export function updateTennisMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  updateMatchBracketLinkBySport('tennis', matchId, feedsIntoMatchId, feedsIntoSlot);
}

export function updateTableTennisMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  updateMatchBracketLinkBySport('table_tennis', matchId, feedsIntoMatchId, feedsIntoSlot);
}

export function updatePickleballMatchBracketLink(
  matchId: number,
  feedsIntoMatchId: number,
  feedsIntoSlot: 'A' | 'B'
) {
  updateMatchBracketLinkBySport('pickleball', matchId, feedsIntoMatchId, feedsIntoSlot);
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

// ─── Tournament Format & Score Reset Operations ────────────────────────────

export function hasTournamentScores(tournamentId: number, sport: SportType): boolean {
  const tables = MATCH_STORAGE[sport];
  const db = getDatabase();

  for (const match of getMatchesBySport(sport, tournamentId)) {
    const units = db.getAllSync<{ scoreA: number | null; scoreB: number | null }>(
      `SELECT ${tables.scoreAColumn} as scoreA, ${tables.scoreBColumn} as scoreB
       FROM ${tables.unitTable} WHERE match_id = ?`,
      match.id
    );
    if (units.some((unit) => unit.scoreA !== null || unit.scoreB !== null)) return true;
  }

  return false;
}

export function getTournamentMaxScore(tournamentId: number, sport: SportType): number {
  const tables = MATCH_STORAGE[sport];
  const match = getDatabase().getFirstSync<{ maxScore: number }>(
    `SELECT ${tables.maxScoreColumn} as maxScore FROM ${tables.matchTable}
     WHERE tournament_id = ? ORDER BY ${tables.matchOrder}`,
    tournamentId
  );
  return match?.maxScore ?? tables.defaultMaxScore;
}

function resetTournamentScores(
  tournamentId: number,
  sport: SportType,
  tournamentType: TournamentType
): void {
  const tables = MATCH_STORAGE[sport];
  const db = getDatabase();
  const matches = getMatchesBySport(sport, tournamentId);

  for (const match of matches) {
    const units = db.getAllSync<MatchUnitScore>(
      `SELECT ${tables.unitNumberColumn} as unitNumber, ${tables.scoreAColumn} as scoreA,
              ${tables.scoreBColumn} as scoreB
       FROM ${tables.unitTable} WHERE match_id = ? ORDER BY ${tables.unitNumberColumn}`,
      match.id
    );
    for (const unit of units) {
      if (unit.scoreA !== null || unit.scoreB !== null) {
        updateMatchUnitBySport(sport, match.id, unit.unitNumber, null, null);
      }
    }

    const isBye =
      tournamentType !== 'round_robin' &&
      match.round === 1 &&
      match.participantBId === null;
    updateMatchStatusBySport(
      sport,
      match.id,
      isBye ? 'completed' : 'upcoming',
      isBye ? match.participantAId : null
    );
  }

  if (tournamentType === 'knockout') {
    const byeWinnersByConsumer = new Map<number, { slot: 'A' | 'B'; winnerId: number }>();
    for (const match of matches) {
      if (
        match.round === 1 &&
        match.participantBId === null &&
        match.participantAId !== null &&
        match.feedsIntoMatchId != null &&
        match.feedsIntoSlot != null
      ) {
        byeWinnersByConsumer.set(match.feedsIntoMatchId, {
          slot: match.feedsIntoSlot,
          winnerId: match.participantAId,
        });
      }
    }

    for (const match of matches) {
      if ((match.round || 1) > 1) {
        const byeAdvance = byeWinnersByConsumer.get(match.id);
        const participantAId = byeAdvance?.slot === 'A' ? byeAdvance.winnerId : null;
        const participantBId = byeAdvance?.slot === 'B' ? byeAdvance.winnerId : null;
        updateMatchParticipantBySport(sport, match.id, 'A', participantAId);
        updateMatchParticipantBySport(sport, match.id, 'B', participantBId);
      }
    }
  } else if (sport === 'badminton' && tournamentType === 'round_robin') {
    for (const match of matches) {
      if ((match.round || 1) > 1) {
        updateMatchParticipantBySport(sport, match.id, 'A', null);
        updateMatchParticipantBySport(sport, match.id, 'B', null);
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
  const tables = MATCH_STORAGE[sport];
  db.runSync(
    `UPDATE ${tables.matchTable} SET ${tables.maxScoreColumn} = ? WHERE tournament_id = ?`,
    newMaxScore,
    tournamentId
  );

  if (resetScores) {
    resetTournamentScores(tournamentId, sport, tournamentType);
  } else {
    db.runSync(
      "UPDATE tournaments SET updated_at = strftime('%s', 'now') WHERE id = ?",
      tournamentId
    );
  }
}
