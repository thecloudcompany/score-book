import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { SettingsScreen, type PoolSettingsActions } from '@/components/settings/settings-tab';
import { ContentContainer } from '@/components/shared/content-container';
import { PressableScale } from '@/components/ui/pressable-scale';
import {
  getTournament,
  deleteTournament,
  updateTournamentName,
  updateTournamentMaxScore,
  getTournamentMaxScore,
  hasTournamentScores,
} from '@/lib/database/db-operations';
import { updatePoolAdvancement } from '@/lib/pools/pool-operations';
import { tournamentProgress } from '@/lib/tournament/tournament-progress';
import { useTournamentStore } from '@/stores/tournament-store';
import { Colors, Font, Spacing } from '@/constants/theme';
import type { Tournament } from '@/types';

export default function TournamentSettingsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const tournamentId = Number(id);
  const clearTournamentData = useTournamentStore((state) => state.clearTournamentData);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [version, setVersion] = useState(0);

  useFocusEffect(useCallback(() => {
    setTournament(getTournament(tournamentId));
    setVersion((v) => v + 1);
  }, [tournamentId]));

  const details = useMemo(() => {
    if (!tournament) return null;
    return {
      progress: tournamentProgress(tournamentId, tournament.sport),
      maxScore: getTournamentMaxScore(tournamentId, tournament.sport),
      hasScores: hasTournamentScores(tournamentId, tournament.sport),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournament, tournamentId, version]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!tournament || !details) {
    return <SafeAreaView style={styles.root}><Text style={styles.missing}>Tournament not found</Text></SafeAreaView>;
  }

  const poolSettings: PoolSettingsActions | null = tournament.poolCount != null
    ? {
        onUpdateAdvancement: (patch) => {
          try {
            updatePoolAdvancement(tournamentId, patch);
            setVersion((v) => v + 1);
            setTournament(getTournament(tournamentId));
            return null;
          } catch (e) {
            return e instanceof Error ? e.message : 'Could not update the knockout';
          }
        },
      }
    : null;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <ContentContainer style={styles.fill}>
        <View style={styles.header}>
          <PressableScale style={styles.iconBtn} onPress={back} accessibilityRole="button" accessibilityLabel="Back to tournament" hitSlop={8}>
            <ChevronLeft size={24} color={Colors.text} strokeWidth={2.2} />
          </PressableScale>
          <Text style={styles.title}>Settings</Text>
          <View style={styles.iconBtn} />
        </View>
        <SettingsScreen
          tournament={tournament}
          playerCount={details.progress.players}
          matchCount={details.progress.total}
          maxScore={details.maxScore}
          hasScores={details.hasScores}
          poolSettings={poolSettings}
          onRenameTournament={(name) => {
            updateTournamentName(tournamentId, name);
            setTournament(getTournament(tournamentId));
          }}
          onUpdateMaxScore={(score, reset) => {
            updateTournamentMaxScore(tournamentId, tournament.sport, tournament.type, score, reset);
            setTournament(getTournament(tournamentId));
            setVersion((v) => v + 1);
          }}
          onDelete={() => {
            deleteTournament(tournamentId);
            clearTournamentData(tournamentId);
            router.replace('/');
          }}
        />
      </ContentContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  fill: { flex: 1, paddingTop: Spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm },
  iconBtn: {
    width: 40, height: 40, borderRadius: 6, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bgElevated,
  },
  title: { fontFamily: Font.bold, fontSize: 17, color: Colors.text },
  missing: { fontFamily: Font.semibold, fontSize: 17, color: Colors.text, padding: Spacing.xl },
});
