import { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { AppInput } from '@/components/shared/app-input';
import { AddPlayersModal } from '@/components/tournament/add-players-modal';
import { isByeMatch } from '@/lib/standings/knockout-standings';
import { Font, Colors, Radius, Spacing, Numeric } from '@/constants/theme';
import type { Match, Participant, Pool } from '@/types';

interface PlayersTabProps {
  participants: Participant[];
  matches: Match[];
  pools: Pool[];
  canAddPlayers: boolean;
  onRenameParticipant: (id: number, name: string) => void;
  onAddPlayers: (names: string[]) => string | null;
}

// Players by group, with their record. Rename in place; add late arrivals where the rules allow.
export function PlayersTab({ participants, matches, pools, canAddPlayers, onRenameParticipant, onAddPlayers }: PlayersTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);

  const record = useMemo(() => {
    const map = new Map<number, { wins: number; losses: number }>();
    const get = (id: number) => {
      if (!map.has(id)) map.set(id, { wins: 0, losses: 0 });
      return map.get(id)!;
    };
    for (const m of matches) {
      if (m.status !== 'completed' || m.winnerId == null || isByeMatch(m)) continue;
      if (m.participantAId == null || m.participantBId == null) continue;
      const loserId = m.winnerId === m.participantAId ? m.participantBId : m.participantAId;
      get(m.winnerId).wins++;
      get(loserId).losses++;
    }
    return map;
  }, [matches]);

  const commitRename = (id: number) => {
    const clean = draft.trim();
    if (!clean) {
      setError('Name cannot be empty');
      return;
    }
    if (participants.some((p) => p.id !== id && p.name === clean)) {
      setError(`"${clean}" is already in the list`);
      return;
    }
    onRenameParticipant(id, clean);
    setEditingId(null);
    setError('');
  };

  const renderPlayer = (p: Participant) => {
    const r = record.get(p.id) ?? { wins: 0, losses: 0 };
    if (editingId === p.id) {
      return (
        <View key={p.id} style={styles.row}>
          <AppInput
            style={styles.editInput}
            value={draft}
            onChangeText={(t) => { setDraft(t); setError(''); }}
            autoFocus
            selectTextOnFocus
            onSubmitEditing={() => commitRename(p.id)}
            onBlur={() => commitRename(p.id)}
            returnKeyType="done"
            selectionColor={Colors.primary}
            accessibilityLabel="Player name"
          />
        </View>
      );
    }
    return (
      <TouchableOpacity
        key={p.id}
        style={styles.row}
        onPress={() => { setEditingId(p.id); setDraft(p.name); setError(''); }}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={`${p.name}, ${r.wins} wins, ${r.losses} losses. Tap to rename`}
      >
        <Text style={styles.name} numberOfLines={1}>{p.name}</Text>
        <Text style={styles.record}>{r.wins} W · {r.losses} L</Text>
      </TouchableOpacity>
    );
  };

  const groups: { key: string; title: string | null; players: Participant[] }[] = pools.length > 0
    ? pools.map((pool) => ({ key: `pool-${pool.id}`, title: pool.name, players: participants.filter((p) => p.poolId === pool.id) }))
    : [{ key: 'all', title: null, players: participants }];

  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {groups.map((group) => (
        <View key={group.key} style={styles.section}>
          {group.title && <Text style={styles.sectionTitle}>{group.title}</Text>}
          {group.players.map(renderPlayer)}
        </View>
      ))}

      {error !== '' && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}

      {canAddPlayers && (
        <TouchableOpacity style={styles.addRow} onPress={() => setAdding(true)} activeOpacity={0.7} accessibilityRole="button">
          <Text style={styles.addText}>+ Add player</Text>
          {pools.length > 0 && <Text style={styles.addHint}>Joins the smaller group</Text>}
        </TouchableOpacity>
      )}
      <Text style={styles.hint}>Tap a name to rename it.</Text>

      {adding && (
        <AddPlayersModal
          existingNames={participants.map((p) => p.name)}
          onSubmit={(names) => {
            const err = onAddPlayers(names);
            if (!err) setAdding(false);
            return err;
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 120 },
  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textMuted, marginBottom: Spacing.xs },
  row: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  name: { flex: 1, minWidth: 0, fontFamily: Font.semibold, fontSize: 15, color: Colors.text },
  record: { fontFamily: Font.regular, fontSize: 13, color: Colors.textSecondary, ...Numeric },
  editInput: { flex: 1, height: 40, fontFamily: Font.semibold, fontSize: 15, color: Colors.text, marginVertical: 6 },
  error: { fontFamily: Font.semibold, fontSize: 13, color: Colors.danger, marginBottom: Spacing.sm },
  addRow: {
    minHeight: 52, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.primary, paddingHorizontal: Spacing.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, marginTop: Spacing.sm,
  },
  addText: { fontFamily: Font.bold, fontSize: 15, color: Colors.primary },
  addHint: { fontFamily: Font.regular, fontSize: 13, color: Colors.textMuted },
  hint: { fontFamily: Font.regular, fontSize: 13, color: Colors.textMuted, marginTop: Spacing.md },
});
