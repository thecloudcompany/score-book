import { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { AppInput } from '@/components/shared/app-input';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PoolSettingsSection } from '@/components/settings/pool-settings-section';
import { SPORT_LABELS } from '@/lib/tournament/tournament-labels';
import { Font, Colors, Radius, Spacing, Numeric } from '@/constants/theme';
import type { PoolAdvancement } from '@/lib/pools/pool-rules';
import type { Tournament } from '@/types';

export interface PoolSettingsActions {
  onUpdateAdvancement: (patch: Omit<PoolAdvancement, 'poolCount'>) => string | null;
}

interface SettingsScreenProps {
  tournament: Tournament;
  playerCount: number;
  matchCount: number;
  maxScore: number;
  hasScores: boolean;
  poolSettings: PoolSettingsActions | null;
  onRenameTournament: (name: string) => void;
  onUpdateMaxScore: (newScore: number, resetScores: boolean) => void;
  onDelete: () => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Field({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  const body = (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}{onPress ? ' ›' : ''}</Text>
    </View>
  );
  return onPress ? <TouchableOpacity onPress={onPress} activeOpacity={0.6} accessibilityRole="button" accessibilityLabel={`${label}, ${value}. Change`}>{body}</TouchableOpacity> : body;
}

export function SettingsScreen({
  tournament,
  playerCount,
  matchCount,
  maxScore,
  hasScores,
  poolSettings,
  onRenameTournament,
  onUpdateMaxScore,
  onDelete,
}: SettingsScreenProps) {
  const isTennis = tournament.sport === 'tennis';
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(tournament.name);
  const [editingScore, setEditingScore] = useState(false);
  const [scoreDraft, setScoreDraft] = useState(String(maxScore));
  const [scoreError, setScoreError] = useState('');
  const [pendingScore, setPendingScore] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const poolsStarted = tournament.stage === 'pools' || tournament.stage === 'knockout';

  const commitName = () => {
    const clean = nameDraft.trim();
    if (clean && clean !== tournament.name) onRenameTournament(clean);
    setNameDraft(clean || tournament.name);
    setEditingName(false);
  };

  const commitScore = () => {
    const parsed = parseInt(scoreDraft.trim(), 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 99) {
      setScoreError('Enter a number from 1 to 99');
      return;
    }
    if (parsed === maxScore) {
      setEditingScore(false);
      return;
    }
    if (hasScores) {
      setPendingScore(parsed);
      return;
    }
    onUpdateMaxScore(parsed, false);
    setEditingScore(false);
    setScoreError('');
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Section title="Tournament">
        {editingName ? (
          <View style={styles.editRow}>
            <AppInput
              style={styles.input}
              value={nameDraft}
              onChangeText={setNameDraft}
              autoFocus
              selectTextOnFocus
              onSubmitEditing={commitName}
              onBlur={commitName}
              returnKeyType="done"
              selectionColor={Colors.primary}
              accessibilityLabel="Tournament name"
            />
          </View>
        ) : (
          <Field label="Name" value={tournament.name} onPress={() => { setNameDraft(tournament.name); setEditingName(true); }} />
        )}

        {editingScore ? (
          <View style={styles.editCol}>
            <Text style={styles.hint}>{isTennis ? 'Games needed to win a set' : 'Points needed to win a game'}</Text>
            <View style={styles.editRow}>
              <AppInput
                style={[styles.input, styles.numInput]}
                value={scoreDraft}
                onChangeText={(t) => { setScoreDraft(t.replace(/[^0-9]/g, '')); setScoreError(''); }}
                keyboardType="number-pad"
                maxLength={2}
                autoFocus
                selectTextOnFocus
                onSubmitEditing={commitScore}
                returnKeyType="done"
                selectionColor={Colors.primary}
                accessibilityLabel={isTennis ? 'Games per set' : 'Points to win'}
              />
              <TouchableOpacity style={styles.smallBtn} onPress={commitScore} accessibilityRole="button"><Text style={styles.smallBtnText}>Save</Text></TouchableOpacity>
            </View>
            {scoreError !== '' && <Text style={styles.error}>{scoreError}</Text>}
          </View>
        ) : (
          <Field
            label="Scoring"
            value={`${maxScore} ${isTennis ? 'games' : 'points'} per ${isTennis ? 'set' : 'game'}`}
            onPress={() => { setScoreDraft(String(maxScore)); setScoreError(''); setEditingScore(true); }}
          />
        )}

        <Field label="Sport" value={SPORT_LABELS[tournament.sport]} />
      </Section>

      {poolSettings && poolsStarted && (
        <Section title="Knockout">
          <PoolSettingsSection tournament={tournament} playerCount={playerCount} onUpdateAdvancement={poolSettings.onUpdateAdvancement} />
        </Section>
      )}

      <TouchableOpacity style={styles.deleteBtn} onPress={() => setConfirmDelete(true)} activeOpacity={0.7} accessibilityRole="button">
        <Text style={styles.deleteText}>Delete tournament</Text>
      </TouchableOpacity>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete tournament?"
        message={`Delete ${tournament.name} and its ${matchCount} ${matchCount === 1 ? 'match' : 'matches'}?`}
        confirmText="Delete"
        cancelText="Cancel"
        destructive
        onConfirm={onDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      <ConfirmDialog
        visible={pendingScore !== null}
        title="Reset scores?"
        message="Changing scoring clears all results. This cannot be undone."
        confirmText="Reset and update"
        cancelText="Cancel"
        destructive
        onConfirm={() => {
          if (pendingScore !== null) onUpdateMaxScore(pendingScore, true);
          setPendingScore(null);
          setEditingScore(false);
        }}
        onCancel={() => setPendingScore(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.xxxl },
  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textMuted, marginBottom: Spacing.xs },
  field: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  fieldLabel: { fontFamily: Font.regular, fontSize: 15, color: Colors.text },
  fieldValue: { flexShrink: 1, fontFamily: Font.regular, fontSize: 15, color: Colors.textSecondary, textAlign: 'right', ...Numeric },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm },
  editCol: { paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border },
  input: {
    flex: 1, height: 44, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md,
    fontFamily: Font.semibold, fontSize: 15, color: Colors.text, backgroundColor: Colors.bgElevated,
  },
  numInput: { flex: 0, width: 96 },
  smallBtn: { height: 44, paddingHorizontal: Spacing.lg, borderRadius: Radius.sm, backgroundColor: Colors.primary, justifyContent: 'center' },
  smallBtnText: { fontFamily: Font.bold, fontSize: 15, color: Colors.textInverse },
  hint: { fontFamily: Font.regular, fontSize: 13, color: Colors.textMuted, marginBottom: Spacing.xs },
  error: { fontFamily: Font.semibold, fontSize: 13, color: Colors.danger, marginTop: Spacing.xs },
  deleteBtn: {
    minHeight: 52, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.danger,
    alignItems: 'center', justifyContent: 'center', marginTop: Spacing.lg,
  },
  deleteText: { fontFamily: Font.bold, fontSize: 15, color: Colors.danger },
});
