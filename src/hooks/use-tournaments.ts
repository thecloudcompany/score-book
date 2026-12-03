import { useCallback } from 'react';
import {
  getTournaments,
  createTournament as dbCreateTournament,
  deleteTournament as dbDeleteTournament,
  deleteAllTournaments as dbDeleteAllTournaments,
  createParticipants,
  createBadmintonMatch,
  createTennisMatch,
  createTableTennisMatch,
  createPickleballMatch,
  updateBadmintonMatchBracketLink,
  updateTennisMatchBracketLink,
  updateTableTennisMatchBracketLink,
  updatePickleballMatchBracketLink,
  updateBadmintonMatchStatus,
  updateTennisMatchStatus,
  updateTableTennisMatchStatus,
  updatePickleballMatchStatus,
  updateBadmintonMatchParticipant,
  updateTennisMatchParticipant,
  updateTableTennisMatchParticipant,
  updatePickleballMatchParticipant,
} from '@/lib/database/db-operations';
import { generateRoundRobin } from '@/lib/pools/scheduler';
import { generateKnockoutBracket } from '@/lib/tournament/bracket-generator';
import { badmintonSport } from '@/lib/sports/badminton';
import { tennisSport } from '@/lib/sports/tennis';
import { tableTennisSport } from '@/lib/sports/table-tennis';
import { pickleballSport } from '@/lib/sports/pickleball';
import { useTournamentStore } from '@/stores/tournament-store';
import type { SportType, TournamentType, ByeConfig } from '@/types';

function createMatchForSport(
  sport: SportType,
  tournamentId: number,
  participantAId: number | null,
  participantBId: number | null,
  format: Record<string, number>,
  options: { round?: number; bracketPosition?: number } = {}
) {
  if (sport === 'tennis') {
    return createTennisMatch(
      tournamentId,
      participantAId,
      participantBId,
      Math.ceil((format.setsToWin ?? 3) / 2),
      format.gamesToWinPerSet ?? tennisSport.defaultFormat.gamesToWinPerSet,
      options
    );
  }

  const gamePoint = format.gamePoint ?? (
    sport === 'badminton' ? badmintonSport.defaultFormat.gamePoint
      : sport === 'table_tennis' ? tableTennisSport.defaultFormat.gamePoint
        : pickleballSport.defaultFormat.gamePoint
  );
  const bestOfGames = format.bestOfGames ?? (
    sport === 'badminton' ? badmintonSport.defaultFormat.bestOfGames
      : sport === 'table_tennis' ? tableTennisSport.defaultFormat.bestOfGames
        : pickleballSport.defaultFormat.bestOfGames
  );

  if (sport === 'badminton') {
    return createBadmintonMatch(tournamentId, participantAId, participantBId, gamePoint, bestOfGames, options);
  }
  if (sport === 'table_tennis') {
    return createTableTennisMatch(tournamentId, participantAId, participantBId, gamePoint, bestOfGames, options);
  }
  return createPickleballMatch(tournamentId, participantAId, participantBId, gamePoint, bestOfGames, options);
}

export function useTournamentActions() {
  const setTournaments = useTournamentStore((state) => state.setTournaments);
  const setLoading = useTournamentStore((state) => state.setLoading);
  const clearTournamentData = useTournamentStore((state) => state.clearTournamentData);
  const clearAllTournamentData = useTournamentStore((state) => state.clearAllTournamentData);

  const refresh = useCallback(() => {
    setLoading(true);
    const data = getTournaments();
    setTournaments(data);
    setLoading(false);
  }, [setLoading, setTournaments]);

  const createTournament = useCallback(
    (
      name: string,
      sport: SportType,
      tournamentType: TournamentType,
      participantNames: string[],
      format: Record<string, number>,
      byeConfig?: ByeConfig
    ) => {
      if (participantNames.length < 2) throw new Error('Need at least 2 players');
      // Validate before writing so a bad bye selection can't leave a partial tournament.
      if (tournamentType === 'knockout' && byeConfig?.method === 'manual') {
        const bracketSize = Math.pow(2, Math.ceil(Math.log2(participantNames.length)));
        const byesNeeded = bracketSize - participantNames.length;
        if ((byeConfig.manualIds?.length ?? 0) !== byesNeeded) {
          throw new Error(`Select ${byesNeeded} bye${byesNeeded === 1 ? '' : 's'}`);
        }
      }
      const tournament = dbCreateTournament(name, sport, tournamentType);

      try {
      // Create participants
      const participants = createParticipants(tournament.id, participantNames);

      const participantIds = participants.map((p) => p.id);

      if (tournamentType === 'round_robin') {
        // Generate round-robin pairings
        const pairings = generateRoundRobin(participantIds);

        // Create matches
        for (const [aId, bId] of pairings) {
          createMatchForSport(sport, tournament.id, aId, bId, format);
        }
      } else {
        // Generate knockout bracket
        // Convert bye indices to actual participant IDs
        let manualByeIds: number[] | undefined;
        if (byeConfig?.method === 'manual' && byeConfig.manualIds) {
          manualByeIds = byeConfig.manualIds.map(index => participantIds[index]);
        }

        const bracketMatches = generateKnockoutBracket({
          participantIds,
          byeMethod: byeConfig?.method ?? 'random',
          manualByeIds,
        });

        // Create all matches first (without bracket links)
        const createdMatchIds: number[] = [];
        for (const bracketMatch of bracketMatches) {
          const match = createMatchForSport(
            sport,
            tournament.id,
            bracketMatch.participantAId,
            bracketMatch.participantBId,
            format,
            { round: bracketMatch.round, bracketPosition: bracketMatch.bracketPosition }
          );
          createdMatchIds.push(match.id);
        }

        // Update bracket links now that all matches have IDs
        for (let i = 0; i < bracketMatches.length; i++) {
          const bracketMatch = bracketMatches[i];
          if (bracketMatch.feedsIntoMatchId !== null && bracketMatch.feedsIntoSlot !== null) {
            const targetMatchIndex = bracketMatch.feedsIntoMatchId;
            const targetMatchId = createdMatchIds[targetMatchIndex];
            
            if (sport === 'badminton') {
              updateBadmintonMatchBracketLink(
                createdMatchIds[i],
                targetMatchId,
                bracketMatch.feedsIntoSlot
              );
            } else if (sport === 'table_tennis') {
              updateTableTennisMatchBracketLink(
                createdMatchIds[i],
                targetMatchId,
                bracketMatch.feedsIntoSlot
              );
            } else if (sport === 'pickleball') {
              updatePickleballMatchBracketLink(
                createdMatchIds[i],
                targetMatchId,
                bracketMatch.feedsIntoSlot
              );
            } else {
              updateTennisMatchBracketLink(
                createdMatchIds[i],
                targetMatchId,
                bracketMatch.feedsIntoSlot
              );
            }
          }
        }

        // Auto-complete bye matches and advance winners
        // Done after bracket links are set so we know where to advance to
        for (let i = 0; i < bracketMatches.length; i++) {
          const bracketMatch = bracketMatches[i];
          if (bracketMatch.participantBId === null && bracketMatch.participantAId !== null) {
            const matchId = createdMatchIds[i];
            const winnerId = bracketMatch.participantAId;
            
            // Mark bye match as completed
            if (sport === 'badminton') {
              updateBadmintonMatchStatus(matchId, 'completed', winnerId);
            } else if (sport === 'table_tennis') {
              updateTableTennisMatchStatus(matchId, 'completed', winnerId);
            } else if (sport === 'pickleball') {
              updatePickleballMatchStatus(matchId, 'completed', winnerId);
            } else {
              updateTennisMatchStatus(matchId, 'completed', winnerId);
            }
            
            // Advance winner to next match
            if (bracketMatch.feedsIntoMatchId !== null && bracketMatch.feedsIntoSlot !== null) {
              const targetMatchId = createdMatchIds[bracketMatch.feedsIntoMatchId];
              if (sport === 'badminton') {
                updateBadmintonMatchParticipant(targetMatchId, bracketMatch.feedsIntoSlot, winnerId);
              } else if (sport === 'table_tennis') {
                updateTableTennisMatchParticipant(targetMatchId, bracketMatch.feedsIntoSlot, winnerId);
              } else if (sport === 'pickleball') {
                updatePickleballMatchParticipant(targetMatchId, bracketMatch.feedsIntoSlot, winnerId);
              } else {
                updateTennisMatchParticipant(targetMatchId, bracketMatch.feedsIntoSlot, winnerId);
              }
            }
          }
        }
      }

      refresh();
      return tournament;
      } catch (e) {
        try { dbDeleteTournament(tournament.id); } catch {}
        throw e;
      }
    },
    [refresh]
  );

  const deleteTournament = useCallback(
    (id: number) => {
      dbDeleteTournament(id);
      clearTournamentData(id);
      refresh();
    },
    [clearTournamentData, refresh]
  );

  const deleteAllTournaments = useCallback(() => {
    dbDeleteAllTournaments();
    clearAllTournamentData();
    refresh();
  }, [clearAllTournamentData, refresh]);

  return {
    refresh,
    createTournament,
    deleteTournament,
    deleteAllTournaments,
  };
}

export function useTournaments() {
  const tournaments = useTournamentStore((state) => state.tournaments);
  const loading = useTournamentStore((state) => state.loading);
  const actions = useTournamentActions();
  return { tournaments, loading, ...actions };
}
