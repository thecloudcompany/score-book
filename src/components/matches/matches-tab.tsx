import { useMemo, useCallback, useState, type ReactNode } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { AppInput } from '@/components/shared/app-input';
import { LiveRow, ToPlayRow, PlayedRow } from './match-row';
import { getRoundName } from '@/lib/tournament/bracket-generator';
import { isByeMatch } from '@/lib/standings/knockout-standings';
import { Colors } from '@/constants/theme';
import { s } from './matches-tab.styles';
import type { Match, BadmintonMatch, TennisMatch, TableTennisMatch, PickleballMatch, BadmintonGame, TennisSet, TableTennisGame, PickleballGame, Pool, SportType, TournamentType } from '@/types';

type AnyMatch = BadmintonMatch | TennisMatch | TableTennisMatch | PickleballMatch;
type AnyUnit = BadmintonGame | TennisSet | TableTennisGame | PickleballGame;

const SEARCH_THRESHOLD = 12;

const courtOf = (m: Match) => (m as Match & { court?: number | null }).court ?? 99;

interface MatchesTabProps {
  tournamentType: TournamentType;
  matches: AnyMatch[];
  units: Record<number, AnyUnit[]>;
  sport: SportType;
  pools: Pool[];
  getParticipantName: (id: number) => string;
  onMatchPress: (matchId: number) => void;
  onGoLive: (match: Match) => void;
  banner?: ReactNode;
}

export function MatchesTab({
  tournamentType,
  matches,
  units,
  sport,
  pools,
  getParticipantName,
  onMatchPress,
  onGoLive,
  banner,
}: MatchesTabProps) {
  const isScoreSport = sport !== 'tennis';
  const [query, setQuery] = useState('');

  // Knockout later rounds show "Winner of Match n" until the feeder is decided.
  const feederByConsumer = useMemo(() => {
    const map = new Map<number, Match[]>();
    for (const match of matches) {
      if (match.feedsIntoMatchId != null) {
        const list = map.get(match.feedsIntoMatchId) ?? [];
        list.push(match);
        map.set(match.feedsIntoMatchId, list);
      }
    }
    return map;
  }, [matches]);

  const slotLabel = useCallback(
    (match: Match, slot: 'A' | 'B'): string => {
      const id = slot === 'A' ? match.participantAId : match.participantBId;
      if (id !== null && id !== undefined) return getParticipantName(id);
      const feeders = feederByConsumer.get(match.id) ?? [];
      if (feeders.length === 1) return `Winner of Match ${feeders[0].bracketPosition}`;
      return 'TBD';
    },
    [getParticipantName, feederByConsumer]
  );

  const gamesOf = (matchId: number): [number[], number[]] => {
    const list = (units[matchId] ?? []) as any[];
    const a: number[] = [];
    const b: number[] = [];
    for (const u of list) {
      const x = isScoreSport ? u.scoreA : u.gamesA;
      const y = isScoreSport ? u.scoreB : u.gamesB;
      if (x !== null && y !== null) {
        a.push(x);
        b.push(y);
      }
    }
    return [a, b];
  };

  const winnerOf = (match: Match): 'a' | 'b' | null => {
    if (match.winnerId == null) return null;
    return match.winnerId === match.participantAId ? 'a' : 'b';
  };

  const totalRounds = Math.max(...matches.filter((m) => m.poolId == null).map((m) => m.round || 1), 1);
  const poolName = (poolId: number | null | undefined) => pools.find((p) => p.id === poolId)?.name ?? null;
  const metaOf = (match: Match): string | null => {
    if (match.poolId != null) return poolName(match.poolId);
    // Round numbers only mean something in a bracket; round robin rows default to round 1.
    if (tournamentType === 'knockout' || pools.length > 0) return getRoundName(match.round || 1, totalRounds);
    return null;
  };

  // Byes are not played, so they stay out of every list.
  const real = matches.filter((m) => !isByeMatch(m));
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visible = tokens.length === 0
    ? real
    : real.filter((m) => {
        const haystack = `${slotLabel(m, 'A')} ${slotLabel(m, 'B')}`.toLowerCase();
        return tokens.every((t) => haystack.includes(t));
      });

  const live = visible
    .filter((m) => m.status === 'in_progress')
    .sort((x, y) => courtOf(x) - courtOf(y) || x.id - y.id);

  // Players currently on court; their other matches are dimmed.
  const onCourt = new Set<number>();
  for (const m of real) {
    if (m.status === 'in_progress') {
      if (m.participantAId != null) onCourt.add(m.participantAId);
      if (m.participantBId != null) onCourt.add(m.participantBId);
    }
  }

  // Most recent match each player was in; the longest-waiting pairs go first.
  const lastPlayed = new Map<number, number>();
  for (const m of real) {
    if (m.status === 'upcoming') continue;
    for (const pid of [m.participantAId, m.participantBId]) {
      if (pid != null) lastPlayed.set(pid, Math.max(lastPlayed.get(pid) ?? 0, m.id));
    }
  }
  const waitKey = (m: Match) =>
    Math.max(lastPlayed.get(m.participantAId ?? -1) ?? 0, lastPlayed.get(m.participantBId ?? -1) ?? 0);

  const toPlay = visible
    .filter((m) => m.status === 'upcoming')
    .sort((x, y) => {
      const xw = x.participantAId == null || x.participantBId == null ? 1 : 0;
      const yw = y.participantAId == null || y.participantBId == null ? 1 : 0;
      return xw - yw || waitKey(x) - waitKey(y) || x.id - y.id;
    });

  const played = visible
    .filter((m) => m.status === 'completed')
    .sort((x, y) => y.id - x.id);

  const renderSection = (title: string, count: number, children: ReactNode) => (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title} · {count}</Text>
      {children}
    </View>
  );

  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.listContent}>
      {banner}
      {real.length > SEARCH_THRESHOLD && (
        <AppInput
          style={s.search}
          value={query}
          onChangeText={setQuery}
          placeholder="Find a player"
          placeholderTextColor={Colors.textMuted}
          selectionColor={Colors.primary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Find a player"
        />
      )}
      {real.length === 0 && <Text style={s.emptyText}>No matches yet</Text>}
      {real.length > 0 && visible.length === 0 && <Text style={s.emptyText}>No matches for “{query.trim()}”</Text>}

      {live.length > 0 && renderSection('Live', live.length, live.map((match) => (
        <LiveRow
          key={match.id}
          match={match}
          nameA={slotLabel(match, 'A')}
          nameB={slotLabel(match, 'B')}
          meta={metaOf(match)}
          onPress={onMatchPress}
        />
      )))}

      {toPlay.length > 0 && renderSection('To play', toPlay.length, toPlay.map((match) => (
        <ToPlayRow
          key={match.id}
          match={match}
          nameA={slotLabel(match, 'A')}
          nameB={slotLabel(match, 'B')}
          meta={metaOf(match)}
          busy={[match.participantAId, match.participantBId].some((pid) => pid != null && onCourt.has(pid))}
          waiting={match.participantAId == null || match.participantBId == null}
          onPress={onMatchPress}
          onGoLive={onGoLive}
        />
      )))}

      {played.length > 0 && renderSection('Played', played.length, played.map((match) => {
        const [scoresA, scoresB] = gamesOf(match.id);
        return (
          <PlayedRow
            key={match.id}
            match={match}
            nameA={slotLabel(match, 'A')}
            nameB={slotLabel(match, 'B')}
            meta={metaOf(match)}
            scoresA={scoresA}
            scoresB={scoresB}
            winner={winnerOf(match)}
            onPress={onMatchPress}
          />
        );
      }))}
    </ScrollView>
  );
}
