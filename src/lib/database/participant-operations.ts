import { getDatabase } from './database';
import type { Participant } from '@/types';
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

