import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { View, Text, TouchableOpacity, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import type { StandingsCaptureRef } from '@/components/standings/standings-capture';
import * as Sharing from 'expo-sharing';
import ScoreEntryModal from '@/components/matches/score-entry-modal';
import { MatchesTab } from '@/components/matches/matches-tab';
import { StandingsTab } from '@/components/standings/standings-tab';
import { PlayersTab } from '@/components/tournament/players-tab';
import { GoLiveSheet } from '@/components/tournament/go-live-sheet';
import { UndoToast } from '@/components/shared/undo-toast';
import { GroupsFinishedStrip } from '@/components/tournament/groups-finished-strip';
import { TournamentHeader } from '@/components/tournament/tournament-header';
import { UnderlineTabs } from '@/components/ui/underline-tabs';
import { ContentContainer } from '@/components/shared/content-container';
import { nextStepFor } from '@/lib/tournament/next-step';
import { startingRoundLabel } from '@/lib/pools/pool-rules';
import { SPORT_LABELS } from '@/lib/tournament/tournament-labels';
import { isByeMatch } from '@/lib/standings/knockout-standings';
import { getTournament, getParticipants, updateParticipantName, getTournamentMaxScore } from '@/lib/database/db-operations';
import { addLateParticipant, lateAdditionsOpen, lockKnockout, previewKnockout, startPools } from '@/lib/pools/pool-operations';
import { useTournamentActions } from '@/hooks/use-tournaments';
import { randomSeed } from '@/lib/tournament/rng';
import { useMatches } from '@/hooks/use-matches';
import { useStandings } from '@/hooks/use-standings';
import { badmintonSport } from '@/lib/sports/badminton';
import { tennisSport } from '@/lib/sports/tennis';
import { tableTennisSport } from '@/lib/sports/table-tennis';
import { pickleballSport } from '@/lib/sports/pickleball';
import { Colors, Font, Spacing } from '@/constants/theme';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { FinishedCard } from '@/components/tournament/finished-card';
import { calculateKnockoutStandings } from '@/lib/standings/knockout-standings';
import { advancementForGroups } from '@/lib/pools/pool-rules';
import type { Tournament, Sport, MatchFormat, Match } from '@/types';

type TabType = 'matches' | 'table' | 'players';

const TABS: { key: TabType; label: string }[] = [
  { key: 'matches', label: 'Matches' },
  { key: 'table', label: 'Table' },
  { key: 'players', label: 'Players' },
];

// The last save, kept so it can be undone from the toast.
interface UndoState {
  matchId: number;
  unitNumber: number;
  prevA: number | null;
  prevB: number | null;
  wasLive: boolean;
  court: number | null;
}

const sportFor = (sport: Tournament['sport']): Sport =>
  sport === 'badminton' ? badmintonSport
    : sport === 'table_tennis' ? tableTennisSport
      : sport === 'pickleball' ? pickleballSport
        : tennisSport;

export default function TournamentDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const tournamentId = Number(id);

  const [tournament, setTournament] = useState<Tournament | null>(() => getTournament(tournamentId));
  const [activeTab, setActiveTab] = useState<TabType>('matches');
  const [scoreMatchId, setScoreMatchId] = useState<number | null>(null);
  const [liveMatch, setLiveMatch] = useState<Match | null>(null);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [participantsVersion, setParticipantsVersion] = useState(0);
  const [shareError, setShareError] = useState('');
  const [sharing, setSharing] = useState(false);
  // True only while the share image is being captured, so the name header appears in it alone.
  const [captureHeader, setCaptureHeader] = useState(false);
  const sharingRef = useRef(false);
  const standingsRef = useRef<StandingsCaptureRef | null>(null);

  const [drawPreview, setDrawPreview] = useState<{ seed: number; order: number[]; canShuffle: boolean; signature: string } | null>(null);
  const [actionError, setActionError] = useState('');

  const { matches, units, updateScore, setLive, refresh: refreshMatches } = useMatches(
    tournamentId,
    tournament?.sport ?? 'badminton',
    tournament?.stage ?? null
  );
  const { standings, poolViews, qualifiers, refresh: refreshStandings } = useStandings(
    tournamentId,
    tournament?.sport ?? 'badminton'
  );
  const { createTournament } = useTournamentActions();

  // The screen stays awake while any match is Live, so the phone does not lock between rallies.
  const hasLive = matches.some((m) => m.status === 'in_progress');
  useEffect(() => {
    if (!hasLive) return;
    activateKeepAwakeAsync('live-match').catch(() => {});
    return () => { deactivateKeepAwake('live-match').catch(() => {}); };
  }, [hasLive]);

  const maxScore = useMemo(
    () => (tournament ? getTournamentMaxScore(tournamentId, tournament.sport) : 21),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tournamentId, tournament?.sport, matches]
  );

  const fullParticipants = useMemo(
    () => getParticipants(tournamentId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tournamentId, participantsVersion]
  );

  const refreshAll = useCallback(() => {
    setTournament(getTournament(tournamentId));
    setParticipantsVersion((v) => v + 1);
    refreshMatches();
    refreshStandings();
  }, [tournamentId, refreshMatches, refreshStandings]);

  // Settings is its own screen: pick up any change made there when coming back.
  useFocusEffect(useCallback(() => { refreshAll(); }, [refreshAll]));

  useEffect(() => {
    if (tournament) {
      refreshMatches();
      refreshStandings();
    }
  }, [tournament, refreshMatches, refreshStandings]);

  const getParticipantName = useCallback(
    (pid: number) => fullParticipants.find((p) => p.id === pid)?.name ?? 'Unknown',
    [fullParticipants]
  );

  const poolMatches = matches.filter((m) => m.poolId != null);
  // A draw is only valid for the pool results it was made from.
  const knockoutSettings = [tournament?.startingSlots, tournament?.qualifiersPerPool, tournament?.wildcardMetric].join('/');
  const poolSignature = knockoutSettings + '#' + poolMatches
    .map((m) => {
      const scores = (units[m.id] ?? []).map((u: any) => `${u.scoreA}-${u.scoreB}`).join('|');
      return `${m.id}:${m.winnerId ?? ''}:${scores}`;
    })
    .join(',');
  const drawActive = drawPreview !== null && drawPreview.signature === poolSignature ? drawPreview : null;
  const drawPairs = drawActive
    ? Array.from({ length: drawActive.order.length / 2 }, (_, i) => [
        getParticipantName(drawActive.order[2 * i]),
        getParticipantName(drawActive.order[2 * i + 1]),
      ] as [string, string])
    : null;

  const drawKnockoutPreview = useCallback(
    (seed: number) => {
      try {
        const preview = previewKnockout(tournamentId, seed);
        setDrawPreview({ seed, order: preview.order, canShuffle: preview.canShuffle, signature: poolSignature });
        setActionError('');
      } catch (e) {
        setActionError(e instanceof Error ? e.message : 'Could not draw the knockout');
      }
    },
    [tournamentId, poolSignature]
  );

  const handleLockKnockout = useCallback(() => {
    if (!drawActive) return;
    try {
      lockKnockout(tournamentId, drawActive.seed);
      setDrawPreview(null);
      setActionError('');
      refreshAll();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not lock the bracket');
    }
  }, [tournamentId, drawActive, refreshAll]);

  const handleAddLatePlayers = useCallback(
    (names: string[]): string | null => {
      try {
        for (const name of names) addLateParticipant(tournamentId, name);
        refreshAll();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : 'Could not add player';
      }
    },
    [tournamentId, refreshAll]
  );

  const canAddPlayers =
    !!tournament &&
    tournament.type === 'round_robin' &&
    tournament.sport === 'badminton' &&
    lateAdditionsOpen(tournament);

  const handleRenameParticipant = useCallback(
    (pid: number, newName: string) => {
      updateParticipantName(pid, newName);
      refreshAll();
    },
    [refreshAll]
  );

  const scoreMatch = scoreMatchId != null ? matches.find((m) => m.id === scoreMatchId) ?? null : null;

  // Save from the score sheet: remember the previous state so the toast can undo it.
  const handleSaveScore = useCallback(
    (unitNumber: number, scoreA: number, scoreB: number) => {
      if (!scoreMatch) return;
      const prev = (units[scoreMatch.id] as any[] | undefined)?.find((u) => (u.gameNumber ?? u.setNumber) === unitNumber);
      const isScoreSport = tournament?.sport !== 'tennis';
      setUndo({
        matchId: scoreMatch.id,
        unitNumber,
        prevA: prev ? (isScoreSport ? prev.scoreA : prev.gamesA) : null,
        prevB: prev ? (isScoreSport ? prev.scoreB : prev.gamesB) : null,
        wasLive: scoreMatch.status === 'in_progress',
        court: (scoreMatch as Match & { court?: number | null }).court ?? null,
      });
      updateScore(scoreMatch.id, unitNumber, scoreA, scoreB);
      refreshStandings();
      // The last save finishes the tournament: open the table, winner on top.
      if (getTournament(tournamentId)?.status === 'completed') {
        setActiveTab('table');
        setTournament(getTournament(tournamentId));
      }
    },
    [scoreMatch, units, tournament?.sport, updateScore, refreshStandings, tournamentId]
  );

  const handleUndo = useCallback(() => {
    if (!undo) return;
    updateScore(undo.matchId, undo.unitNumber, undo.prevA, undo.prevB);
    if (undo.wasLive) setLive(undo.matchId, undo.court);
    refreshStandings();
    setUndo(null);
  }, [undo, updateScore, setLive, refreshStandings]);

  const handleDismissUndo = useCallback(() => setUndo(null), []);

  const handleGoLive = useCallback((court: number | null) => {
    if (!liveMatch) return;
    setLive(liveMatch.id, court);
    setLiveMatch(null);
  }, [liveMatch, setLive]);

  const handleShare = useCallback(async () => {
    const target = standingsRef.current;
    if (!target || !tournament || sharingRef.current) return;
    sharingRef.current = true;
    setSharing(true);
    setShareError('');
    setCaptureHeader(true);
    try {
      if (Platform.OS !== 'web' && !(await Sharing.isAvailableAsync())) {
        setShareError('Sharing is unavailable in this app build.');
        return;
      }
      // Let the header render into the capture before the snapshot is taken.
      await new Promise((done) => setTimeout(done, 150));
      const uri = await target.capture();
      const name = tournament.name;

      if (Platform.OS === 'web') {
        const response = await fetch(uri);
        const blob = await response.blob();
        const file = new File([blob], `${name}-table.png`, { type: 'image/png' });
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: `${name} Table` });
        } else {
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = `${name}-table.png`;
          link.click();
          URL.revokeObjectURL(link.href);
        }
      } else {
        await Sharing.shareAsync(uri.startsWith('file://') ? uri : `file://${uri}`, {
          dialogTitle: `${name} Table`,
          mimeType: 'image/png',
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error('Share failed:', err);
      setShareError('Could not share the table. Try again.');
    } finally {
      sharingRef.current = false;
      setSharing(false);
      setCaptureHeader(false);
    }
  }, [tournament]);

  // The champion: the knockout final, or the sole leader of a round robin.
  const championId = (() => {
    if (!tournament || tournament.status !== 'completed') return null;
    if (poolViews.length > 0 || tournament.type === 'knockout') {
      const ko = poolViews.length > 0 ? matches.filter((m) => m.poolId == null) : matches;
      return calculateKnockoutStandings(fullParticipants, ko).champion;
    }
    const top = standings[0];
    return top && top.tiedWith.length === 0 ? top.participantId : null;
  })();

  const handlePlayAgain = useCallback(() => {
    if (!tournament) return;
    const first = matches[0] as any;
    const format: Record<string, number> = first && 'gamePoint' in first
      ? { gamePoint: first.gamePoint, bestOfGames: first.bestOfGames }
      : { setsToWin: first?.setsToWin ?? 1, gamesToWinPerSet: first?.gamesToWinPerSet ?? 6 };
    const names = fullParticipants.map((p) => p.name);
    const groups = tournament.poolCount != null;
    try {
      const next = createTournament(
        tournament.name,
        tournament.sport,
        groups ? 'round_robin' : tournament.type,
        names,
        format,
        tournament.type === 'knockout' && !groups ? { method: 'random' } : undefined
      );
      if (groups) {
        startPools(next.id, advancementForGroups(names.length, tournament.poolCount ?? 2, tournament.startingSlots));
      }
      router.replace(`/tournament/${next.id}`);
    } catch (e) {
      setShareError(e instanceof Error ? e.message : 'Could not start a new tournament');
    }
  }, [tournament, matches, fullParticipants, createTournament, router]);

  const nextStep = tournament
    ? nextStepFor({
        tournamentType: tournament.type ?? 'round_robin',
        stage: tournament.stage,
        matches,
        drawPairs,
        canShuffleDraw: drawActive?.canShuffle ?? false,
        getName: getParticipantName,
        onDraw: () => drawKnockoutPreview(randomSeed()),
        onLock: handleLockKnockout,
      })
    : null;

  if (!tournament) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.centered}>
          <Text style={styles.notFoundTitle}>Tournament not found</Text>
          <Text style={styles.notFoundHint}>It may have been deleted in another tab.</Text>
          <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} activeOpacity={0.7} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back to tournaments</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isTennis = tournament.sport === 'tennis';
  const real = matches.filter((m) => !isByeMatch(m));
  const doneCount = real.filter((m) => m.status === 'completed').length;
  // The name can already carry the sport ("Badminton · Nov 28"); don't say it twice.
  const sportLabel = SPORT_LABELS[tournament.sport];
  const sportInName = tournament.name.toLowerCase().includes(sportLabel.toLowerCase());
  const metaLine = [
    sportInName ? null : sportLabel,
    `${maxScore} ${isTennis ? 'games' : 'points'}`,
    `${doneCount} of ${real.length} played`,
  ].filter(Boolean).join(' · ');

  // Once the last group match is saved, the knockout is the next step.
  const groupsDone = tournament.stage === 'pools' && poolMatches.length > 0 && poolMatches.every((m) => m.status === 'completed');
  const roundLabel = startingRoundLabel(tournament.startingSlots ?? 2);
  const groupsBanner = groupsDone && nextStep ? (
    <GroupsFinishedStrip
      roundLabel={roundLabel === 'Final' ? 'final' : roundLabel.replace('Semifinals', 'semi-finals').replace('Quarterfinals', 'quarter-finals').toLowerCase()}
      step={nextStep}
    />
  ) : null;

  const renderTab = () => {
    if (activeTab === 'matches') {
      return (
        <MatchesTab
          tournamentType={tournament.type ?? 'round_robin'}
          matches={matches}
          units={units}
          sport={tournament.sport}
          pools={poolViews.map((view) => view.pool)}
          getParticipantName={getParticipantName}
          onMatchPress={(matchId) => setScoreMatchId(matchId)}
          onGoLive={(match) => setLiveMatch(match)}
          banner={groupsBanner}
        />
      );
    }
    if (activeTab === 'table') {
      return (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollPad}>
          {championId != null && (
            <FinishedCard
              winner={getParticipantName(championId)}
              sharing={sharing}
              onShare={handleShare}
              onPlayAgain={handlePlayAgain}
            />
          )}
          <StandingsTab
            tournamentType={tournament.type ?? 'round_robin'}
            tournamentName={tournament.name}
            participants={fullParticipants}
            matches={matches}
            standings={standings}
            poolViews={poolViews}
            qualifiers={qualifiers}
            captureRef={standingsRef}
            getParticipantName={getParticipantName}
            qualifiersPerPool={tournament.qualifiersPerPool}
            showHeader={captureHeader}
          />
          {championId == null && (standings.length > 0 || poolViews.length > 0) && (
            <TouchableOpacity style={styles.shareBtn} onPress={handleShare} disabled={sharing} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Share table">
              <Text style={styles.shareBtnText}>{sharing ? 'Preparing…' : 'Share table as image'}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      );
    }
    return (
      <PlayersTab
        participants={fullParticipants}
        matches={matches}
        pools={poolViews.map((view) => view.pool)}
        canAddPlayers={canAddPlayers}
        onRenameParticipant={handleRenameParticipant}
        onAddPlayers={handleAddLatePlayers}
      />
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <TournamentHeader
        tournament={tournament}
        meta={metaLine}
        onBack={() => router.replace('/')}
        onSettings={() => router.push(`/tournament/settings/${tournament.id}`)}
      />
      <ContentContainer style={styles.fill}>
        <View style={styles.tabWrap}>
          <UnderlineTabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
        </View>
        {(shareError || actionError) !== '' && <Text style={styles.error}>{shareError || actionError}</Text>}
        <View style={styles.fill}>{renderTab()}</View>
      </ContentContainer>

      {scoreMatch && (() => {
        const pA = scoreMatch.participantAId != null ? getParticipantName(scoreMatch.participantAId) : 'TBD';
        const pB = scoreMatch.participantBId != null ? getParticipantName(scoreMatch.participantBId) : 'TBD';
        const matchUnits = (units[scoreMatch.id] ?? []) as any[];
        const modalUnits = matchUnits.map((u: any) => ({
          unitNumber: u.gameNumber ?? u.setNumber,
          scoreA: isTennis ? u.gamesA : u.scoreA,
          scoreB: isTennis ? u.gamesB : u.scoreB,
        }));
        const format: MatchFormat = 'gamePoint' in scoreMatch
          ? { gamePoint: scoreMatch.gamePoint, bestOfGames: scoreMatch.bestOfGames }
          : { setsToWin: scoreMatch.setsToWin, gamesToWinPerSet: scoreMatch.gamesToWinPerSet };
        const court = (scoreMatch as Match & { court?: number | null }).court;
        const liveLabel = scoreMatch.status === 'in_progress' ? (court ? `Live · Court ${court}` : 'Live') : null;
        return (
          <ScoreEntryModal
            key={scoreMatch.id}
            playerA={pA}
            playerB={pB}
            unitLabel={isTennis ? 'Set' : 'Game'}
            units={modalUnits}
            sport={sportFor(tournament.sport)}
            format={format}
            liveLabel={liveLabel}
            onSave={handleSaveScore}
            onClose={() => setScoreMatchId(null)}
          />
        );
      })()}

      {liveMatch && (
        <GoLiveSheet
          matchLabel={`${liveMatch.participantAId != null ? getParticipantName(liveMatch.participantAId) : 'TBD'} vs ${liveMatch.participantBId != null ? getParticipantName(liveMatch.participantBId) : 'TBD'}`}
          onPick={handleGoLive}
          onClose={() => setLiveMatch(null)}
        />
      )}

      {undo && <UndoToast message="Score saved" onUndo={handleUndo} onDismiss={handleDismissUndo} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  fill: { flex: 1 },
  tabWrap: { marginTop: Spacing.xs },
  scrollPad: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 120 },
  error: { fontFamily: Font.semibold, fontSize: 13, color: Colors.danger, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  shareBtn: {
    minHeight: 48, marginTop: Spacing.xl, borderRadius: 6, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bgElevated,
  },
  shareBtnText: { fontFamily: Font.semibold, fontSize: 15, color: Colors.text },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.sm },
  notFoundTitle: { fontFamily: Font.bold, fontSize: 17, color: Colors.text },
  notFoundHint: { fontFamily: Font.regular, fontSize: 15, color: Colors.textSecondary },
  backBtn: { marginTop: Spacing.md, minHeight: 44, justifyContent: 'center' },
  backBtnText: { fontFamily: Font.semibold, fontSize: 15, color: Colors.primary },
});
