import { useCallback, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Plus, ChevronRight } from 'lucide-react-native';
import { useTournaments } from '@/hooks/use-tournaments';
import { ContentContainer } from '@/components/shared/content-container';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SPORT_LABELS, playFormatLabel } from '@/lib/tournament/tournament-labels';
import { tournamentProgress } from '@/lib/tournament/tournament-progress';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';
import type { Tournament } from '@/types';

const LIST_MAX_WIDTH = 720;

function InPlayRow({ tournament, onPress }: { tournament: Tournament; onPress: () => void }) {
  const p = tournamentProgress(tournament.id, tournament.sport);
  const pct = p.total > 0 ? Math.round((p.played / p.total) * 100) : 0;
  return (
    <PressableScale
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${tournament.name}${p.live > 0 ? ', live' : ''}`}
    >
      <View style={styles.cardBody}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{tournament.name}</Text>
          {p.live > 0 && <Text style={styles.liveTag}>Live</Text>}
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {SPORT_LABELS[tournament.sport]} · {p.players} players · {p.played} of {p.total} played
        </Text>
        <View style={styles.bar}><View style={[styles.barFill, { width: `${pct}%` }]} /></View>
      </View>
      <ChevronRight size={20} color={Colors.textMuted} />
    </PressableScale>
  );
}

function FinishedRow({ tournament, onPress }: { tournament: Tournament; onPress: () => void }) {
  const p = tournamentProgress(tournament.id, tournament.sport);
  return (
    <TouchableOpacity style={styles.finished} onPress={onPress} activeOpacity={0.6} accessibilityRole="button" accessibilityLabel={`Open ${tournament.name}`}>
      <View style={styles.cardBody}>
        <Text style={styles.name} numberOfLines={1}>{tournament.name}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {SPORT_LABELS[tournament.sport]} · {playFormatLabel(tournament)} · {p.players} players
        </Text>
      </View>
      <ChevronRight size={20} color={Colors.textMuted} />
    </TouchableOpacity>
  );
}

export default function TournamentListScreen() {
  const router = useRouter();
  const { tournaments, refresh } = useTournaments();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const inPlay = useMemo(() => tournaments.filter((t) => t.status !== 'completed'), [tournaments]);
  const finished = useMemo(() => tournaments.filter((t) => t.status === 'completed'), [tournaments]);
  const handleCreate = useCallback(() => { router.push('/create'); }, [router]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <ContentContainer maxWidth={LIST_MAX_WIDTH} style={styles.fill}>
        <View style={styles.header}>
          <Text style={styles.brand}>Scorebook</Text>
          <TouchableOpacity style={styles.addBtn} onPress={handleCreate} accessibilityRole="button" accessibilityLabel="New tournament" hitSlop={8}>
            <Plus size={20} color={Colors.text} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>

        {tournaments.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No tournaments yet</Text>
            <Text style={styles.emptyBody}>Add the players and Scorebook makes the fixtures, keeps the scores and the table.</Text>
            <TouchableOpacity style={styles.primary} onPress={handleCreate} accessibilityRole="button">
              <Text style={styles.primaryText}>New tournament</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {inPlay.map((t) => (
              <InPlayRow key={t.id} tournament={t} onPress={() => router.push(`/tournament/${t.id}`)} />
            ))}
            {finished.length > 0 && <Text style={styles.heading}>Finished</Text>}
            {finished.map((t) => (
              <FinishedRow key={t.id} tournament={t} onPress={() => router.push(`/tournament/${t.id}`)} />
            ))}
          </ScrollView>
        )}
      </ContentContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  fill: { flex: 1, paddingHorizontal: Spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Spacing.md, paddingBottom: Spacing.lg },
  brand: { fontFamily: Font.bold, fontSize: 28, color: Colors.text },
  addBtn: {
    width: 40, height: 40, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bgElevated,
  },
  list: { paddingBottom: 48 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.bgElevated,
    borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.primary, padding: Spacing.lg, marginBottom: Spacing.md,
  },
  finished: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  cardBody: { flex: 1, minWidth: 0, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: { flexShrink: 1, fontFamily: Font.bold, fontSize: 17, color: Colors.text },
  liveTag: {
    fontFamily: Font.bold, fontSize: 13, color: Colors.primary, backgroundColor: Colors.primaryMuted,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: Radius.xs, overflow: 'hidden',
  },
  meta: { fontFamily: Font.regular, fontSize: 13, color: Colors.textSecondary },
  bar: { height: 4, borderRadius: 2, backgroundColor: Colors.border, overflow: 'hidden', marginTop: Spacing.sm },
  barFill: { height: 4, backgroundColor: Colors.primary },
  heading: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textMuted, marginTop: Spacing.xl, marginBottom: Spacing.xs },
  empty: { paddingTop: Spacing.xxl, gap: Spacing.md },
  emptyTitle: { fontFamily: Font.bold, fontSize: 17, color: Colors.text },
  emptyBody: { fontFamily: Font.regular, fontSize: 15, color: Colors.textSecondary, lineHeight: 22 },
  primary: { minHeight: 48, borderRadius: Radius.sm, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.sm },
  primaryText: { fontFamily: Font.bold, fontSize: 15, color: Colors.textInverse },
});
