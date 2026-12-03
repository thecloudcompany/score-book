import {
  getMatchesBySport,
  getParticipants,
} from '@/lib/database/db-operations';
import { isByeMatch } from '@/lib/standings/knockout-standings';
import type { SportType } from '@/types';

export interface TournamentProgress {
  players: number;
  total: number; // matches that are actually played (byes excluded)
  played: number;
  live: number;
}

// Counts for the home list and the settings screen. Reads only; no scoring logic here.
export function tournamentProgress(tournamentId: number, sport: SportType): TournamentProgress {
  const real = getMatchesBySport(sport, tournamentId).filter((m) => !isByeMatch(m));
  return {
    players: getParticipants(tournamentId).length,
    total: real.length,
    played: real.filter((m) => m.status === 'completed').length,
    live: real.filter((m) => m.status === 'in_progress').length,
  };
}
