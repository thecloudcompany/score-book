import { useCallback } from 'react';
import {
  getBadmintonMatches,
  getBadmintonGames,
  updateBadmintonGame,
  updateBadmintonMatchStatus,
  getTennisMatches,
  getTennisSets,
  updateTennisSet,
  updateTennisMatchStatus,
  getTableTennisMatches,
  getTableTennisGames,
  updateTableTennisGame,
  updateTableTennisMatchStatus,
  getPickleballMatches,
  getPickleballGames,
  updatePickleballGame,
  updatePickleballMatchStatus,
  getParticipants,
  updateTournamentStatus,
  updateBadmintonMatchParticipant,
  updateTennisMatchParticipant,
  updateTableTennisMatchParticipant,
  updatePickleballMatchParticipant,
  setMatchLive,
} from '@/lib/database/db-operations';
import { badmintonSport } from '@/lib/sports/badminton';
import { tennisSport } from '@/lib/sports/tennis';
import { tableTennisSport } from '@/lib/sports/table-tennis';
import { pickleballSport } from '@/lib/sports/pickleball';
import { EMPTY_MATCH_DATA, useTournamentStore } from '@/stores/tournament-store';
import type { BadmintonMatch, BadmintonGame, TennisMatch, TennisSet, TableTennisMatch, TableTennisGame, PickleballMatch, PickleballGame, MatchStatus, SportType, PoolStage } from '@/types';

export function useMatches(tournamentId: number, sport: SportType, stage: PoolStage | null = null) {
  const matches = useTournamentStore((state) => state.matchDataByTournament[tournamentId]?.matches ?? EMPTY_MATCH_DATA.matches);
  const units = useTournamentStore((state) => state.matchDataByTournament[tournamentId]?.units ?? EMPTY_MATCH_DATA.units);
  const participants = useTournamentStore((state) => state.matchDataByTournament[tournamentId]?.participants ?? EMPTY_MATCH_DATA.participants);
  const setMatchData = useTournamentStore((state) => state.setMatchData);
  const setMatchUnits = useTournamentStore((state) => state.setMatchUnits);

  const refresh = useCallback(() => {
    const participantList = getParticipants(tournamentId);
    const participants = participantList.map((p) => ({ id: p.id, name: p.name }));
    let matchList: (BadmintonMatch | TennisMatch | TableTennisMatch | PickleballMatch)[];
    let unitsMap: Record<number, BadmintonGame[] | TennisSet[] | TableTennisGame[] | PickleballGame[]>;

    if (sport === 'badminton') {
      matchList = getBadmintonMatches(tournamentId);

      const badmintonUnits: Record<number, BadmintonGame[]> = {};
      for (const match of matchList) {
        badmintonUnits[match.id] = getBadmintonGames(match.id);
      }
      unitsMap = badmintonUnits;
    } else if (sport === 'tennis') {
      matchList = getTennisMatches(tournamentId);

      const tennisUnits: Record<number, TennisSet[]> = {};
      for (const match of matchList) {
        tennisUnits[match.id] = getTennisSets(match.id);
      }
      unitsMap = tennisUnits;
    } else if (sport === 'table_tennis') {
      matchList = getTableTennisMatches(tournamentId);

      const tableTennisUnits: Record<number, TableTennisGame[]> = {};
      for (const match of matchList) {
        tableTennisUnits[match.id] = getTableTennisGames(match.id);
      }
      unitsMap = tableTennisUnits;
    } else {
      matchList = getPickleballMatches(tournamentId);

      const pickleballUnits: Record<number, PickleballGame[]> = {};
      for (const match of matchList) {
        pickleballUnits[match.id] = getPickleballGames(match.id);
      }
      unitsMap = pickleballUnits;
    }
    setMatchData(tournamentId, { matches: matchList, units: unitsMap, participants });
  }, [tournamentId, sport, setMatchData]);

  const updateScore = useCallback(
    (matchId: number, unitNumber: number, scoreA: number | null, scoreB: number | null) => {
      // Pool results are final once the knockout is set.
      if (stage === 'knockout' && matches.find((m) => m.id === matchId)?.poolId != null) return;

      if (sport === 'badminton') {
        updateBadmintonGame(matchId, unitNumber, scoreA, scoreB);
      } else if (sport === 'tennis') {
        updateTennisSet(matchId, unitNumber, scoreA, scoreB);
      } else if (sport === 'table_tennis') {
        updateTableTennisGame(matchId, unitNumber, scoreA, scoreB);
      } else {
        updatePickleballGame(matchId, unitNumber, scoreA, scoreB);
      }

      // Read the updated units once instead of mirroring state by hand.
      const freshUnits: any[] =
        sport === 'badminton' ? getBadmintonGames(matchId)
        : sport === 'tennis' ? getTennisSets(matchId)
        : sport === 'table_tennis' ? getTableTennisGames(matchId)
        : getPickleballGames(matchId);
      setMatchUnits(tournamentId, matchId, freshUnits as any);

      // Recalculate match state
      const currentMatch = matches.find((m) => m.id === matchId);
      if (!currentMatch) { refresh(); return; }
      const prevWinnerId = currentMatch.winnerId ?? null;

      const currentUnits = freshUnits;
      const filledUnits = currentUnits.filter((u: any) => {
        const a = sport !== 'tennis' ? u.scoreA : u.gamesA;
        const b = sport !== 'tennis' ? u.scoreB : u.gamesB;
        return a !== null && b !== null;
      });

      const hasAnyScore = filledUnits.length > 0;
      let matchFormat: Record<string, number>;
      if (sport === 'badminton') {
        matchFormat = {
          gamePoint: (currentMatch as BadmintonMatch).gamePoint,
          bestOfGames: (currentMatch as BadmintonMatch).bestOfGames,
        };
      } else if (sport === 'table_tennis') {
        matchFormat = {
          gamePoint: (currentMatch as TableTennisMatch).gamePoint,
          bestOfGames: (currentMatch as TableTennisMatch).bestOfGames,
        };
      } else if (sport === 'pickleball') {
        matchFormat = {
          gamePoint: (currentMatch as PickleballMatch).gamePoint,
          bestOfGames: (currentMatch as PickleballMatch).bestOfGames,
        };
      } else {
        matchFormat = {
          setsToWin: (currentMatch as TennisMatch).setsToWin,
          gamesToWinPerSet: (currentMatch as TennisMatch).gamesToWinPerSet,
        };
      }

      const scoringUnitsForCheck = filledUnits.map((u: any) => ({
        unitNumber: u.gameNumber || u.setNumber,
        scoreA: sport !== 'tennis' ? u.scoreA : u.gamesA,
        scoreB: sport !== 'tennis' ? u.scoreB : u.gamesB,
      }));

      const sportModule =
        sport === 'badminton' ? badmintonSport
        : sport === 'tennis' ? tennisSport
        : sport === 'table_tennis' ? tableTennisSport
        : pickleballSport;
      const isComplete = sportModule.isMatchComplete(scoringUnitsForCheck, matchFormat);
      const winner = isComplete
        ? sportModule.determineWinner(scoringUnitsForCheck, matchFormat)
        : null;

      // Saving always clears the Live flag: a match is only Live when someone marks it.
      const newStatus: MatchStatus = isComplete ? 'completed' : 'upcoming';

      let winnerId: number | null = null;
      if (isComplete) {
        winnerId = winner === 'a' ? currentMatch.participantAId : winner === 'b' ? currentMatch.participantBId : null;
      }

      if (sport === 'badminton') {
        updateBadmintonMatchStatus(matchId, newStatus, winnerId);
      } else if (sport === 'tennis') {
        updateTennisMatchStatus(matchId, newStatus, winnerId);
      } else if (sport === 'table_tennis') {
        updateTableTennisMatchStatus(matchId, newStatus, winnerId);
      } else {
        updatePickleballMatchStatus(matchId, newStatus, winnerId);
      }

      // Handle knockout progression — advance on completion, retract when the
      // upstream winner changes (including to no winner).
      if (currentMatch.feedsIntoMatchId != null) {
        const feedsIntoMatchId = currentMatch.feedsIntoMatchId;
        const feedsIntoSlot = currentMatch.feedsIntoSlot;

        if (feedsIntoMatchId && feedsIntoSlot) {
          const downstream = matches.find((m) => m.id === feedsIntoMatchId);
          // Never rewrite a finished downstream match; it stays locked instead.
          if (downstream && downstream.status !== 'completed') {
            const slotValue = feedsIntoSlot === 'A' ? downstream.participantAId : downstream.participantBId;
            if (isComplete && winnerId !== null) {
              if (slotValue !== winnerId) {
                if (sport === 'badminton') {
                  updateBadmintonMatchParticipant(feedsIntoMatchId, feedsIntoSlot, winnerId);
                } else if (sport === 'tennis') {
                  updateTennisMatchParticipant(feedsIntoMatchId, feedsIntoSlot, winnerId);
                } else if (sport === 'table_tennis') {
                  updateTableTennisMatchParticipant(feedsIntoMatchId, feedsIntoSlot, winnerId);
                } else {
                  updatePickleballMatchParticipant(feedsIntoMatchId, feedsIntoSlot, winnerId);
                }
              }
            } else if (prevWinnerId !== null && slotValue === prevWinnerId) {
              if (sport === 'badminton') {
                updateBadmintonMatchParticipant(feedsIntoMatchId, feedsIntoSlot, null);
              } else if (sport === 'tennis') {
                updateTennisMatchParticipant(feedsIntoMatchId, feedsIntoSlot, null);
              } else if (sport === 'table_tennis') {
                updateTableTennisMatchParticipant(feedsIntoMatchId, feedsIntoSlot, null);
              } else {
                updatePickleballMatchParticipant(feedsIntoMatchId, feedsIntoSlot, null);
              }
            }
          }
        }
      }

      // Update tournament status if needed
      if (hasAnyScore || newStatus !== 'upcoming') {
        updateTournamentStatus(tournamentId, 'active');
      }

      // Check if all knockout/round-robin matches are completed. Pool matches
      // don't finish the tournament: the knockout does.
      const scoped = matches.filter((m) => m.poolId == null);
      const allMatchStatuses = scoped.map((m) =>
        m.id === matchId ? newStatus : m.status
      );
      const allCompleted = allMatchStatuses.every((s) => s === 'completed');
      if (allCompleted && scoped.length > 0) {
        updateTournamentStatus(tournamentId, 'completed');
      }

      refresh();
    },
    [matches, sport, tournamentId, stage, refresh, setMatchUnits]
  );

  // Mark a match Live (optionally on a court). Several matches can be Live at once.
  const setLive = useCallback(
    (matchId: number, court: number | null) => {
      setMatchLive(sport, matchId, court);
      updateTournamentStatus(tournamentId, 'active');
      refresh();
    },
    [sport, tournamentId, refresh]
  );

  return { matches, units, participants, refresh, updateScore, setLive };
}
