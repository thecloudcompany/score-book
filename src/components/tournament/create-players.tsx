import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { AppInput } from '@/components/shared/app-input';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';

interface CreatePlayersProps {
  players: string[];
  recent: string[]; // names from earlier tournaments
  error?: string;
  onAdd: (name: string) => void;
  onRemove: (index: number) => void;
}

// Players are typed inline. Return adds the name and keeps the field ready for the next one.
export function CreatePlayers({ players, recent, error, onAdd, onRemove }: CreatePlayersProps) {
  const [draft, setDraft] = useState('');
  const lower = players.map((p) => p.toLowerCase());
  const suggestions = recent.filter((n) => !lower.includes(n.toLowerCase())).slice(0, 8);

  const submit = () => {
    const clean = draft.trim();
    if (!clean) return;
    onAdd(clean);
    setDraft('');
  };

  return (
    <View>
      <Text style={styles.label}>Players · {players.length}</Text>
      {players.map((name, index) => (
        <View key={`${name}-${index}`} style={styles.row}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <TouchableOpacity onPress={() => onRemove(index)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${name}`}>
            <X size={16} color={Colors.textMuted} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>
      ))}
      <AppInput
        style={styles.input}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={submit}
        onBlur={submit}
        placeholder="Add a player"
        placeholderTextColor={Colors.textMuted}
        returnKeyType="done"
        blurOnSubmit={false}
        autoCorrect={false}
        selectionColor={Colors.primary}
        accessibilityLabel="Add a player"
      />
      {suggestions.length > 0 && (
        <View style={styles.chips}>
          {suggestions.map((name) => (
            <TouchableOpacity key={name} style={styles.chip} onPress={() => onAdd(name)} accessibilityRole="button" accessibilityLabel={`Add ${name}`}>
              <Text style={styles.chipText}>+ {name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textMuted, marginBottom: Spacing.xs },
  row: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  name: { flex: 1, fontFamily: Font.semibold, fontSize: 15, color: Colors.text },
  input: {
    height: 44, marginTop: Spacing.sm, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, fontFamily: Font.regular, fontSize: 15, color: Colors.text, backgroundColor: Colors.bgElevated,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: Spacing.sm },
  chip: { minHeight: 34, paddingHorizontal: 10, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center' },
  chipText: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textSecondary },
  error: { fontFamily: Font.semibold, fontSize: 13, color: Colors.danger, marginTop: Spacing.sm },
});
