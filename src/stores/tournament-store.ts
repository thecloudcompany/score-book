import { create } from 'zustand';
import type {
  BadmintonGame,
  BadmintonMatch,
  PickleballGame,
  PickleballMatch,
  TableTennisGame,
  TableTennisMatch,
  TennisMatch,
  TennisSet,
  Tournament,
} from '@/types';

type TournamentMatch = BadmintonMatch | TennisMatch | TableTennisMatch | PickleballMatch;
type MatchUnits = BadmintonGame[] | TennisSet[] | TableTennisGame[] | PickleballGame[];

interface TournamentMatchData {
  matches: TournamentMatch[];
  units: Record<number, MatchUnits>;
  participants: { id: number; name: string }[];
}

export const EMPTY_MATCH_DATA: TournamentMatchData = {
  matches: [],
  units: {},
  participants: [],
};

interface TournamentStore {
  tournaments: Tournament[];
  loading: boolean;
  matchDataByTournament: Record<number, TournamentMatchData>;
  setTournaments(tournaments: Tournament[]): void;
  setLoading(loading: boolean): void;
  setMatchData(tournamentId: number, data: Partial<TournamentMatchData>): void;
  setMatchUnits(tournamentId: number, matchId: number, units: MatchUnits): void;
  clearTournamentData(tournamentId: number): void;
  clearAllTournamentData(): void;
}

export const useTournamentStore = create<TournamentStore>((set) => ({
  tournaments: [],
  loading: false,
  matchDataByTournament: {},
  setTournaments: (tournaments) => set({ tournaments }),
  setLoading: (loading) => set({ loading }),
  setMatchData: (tournamentId, data) =>
    set((state) => ({
      matchDataByTournament: {
        ...state.matchDataByTournament,
        [tournamentId]: {
          ...(state.matchDataByTournament[tournamentId] ?? EMPTY_MATCH_DATA),
          ...data,
        },
      },
    })),
  setMatchUnits: (tournamentId, matchId, units) =>
    set((state) => {
      const current = state.matchDataByTournament[tournamentId] ?? EMPTY_MATCH_DATA;
      return {
        matchDataByTournament: {
          ...state.matchDataByTournament,
          [tournamentId]: {
            ...current,
            units: { ...current.units, [matchId]: units },
          },
        },
      };
    }),
  clearTournamentData: (tournamentId) =>
    set((state) => {
      const matchDataByTournament = { ...state.matchDataByTournament };
      delete matchDataByTournament[tournamentId];
      return { matchDataByTournament };
    }),
  clearAllTournamentData: () => set({ matchDataByTournament: {} }),
}));
