import { getDatabase } from './database';
import type { Tournament, SportType, TournamentType, Pool, QualifierRecord, WildcardMetric } from '@/types';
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

