import { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Modal, StyleSheet } from 'react-native';
import { Check } from 'lucide-react-native';
import { AppInput } from '@/components/shared/app-input';
import { ModalSafeArea } from '@/components/shared/modal-safe-area';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';
import { SPORT_LABELS } from '@/lib/tournament/tournament-labels';
import type { SportType } from '@/types';

// Each sport says its default scoring so the choice is made with the rule in view.
// Adding a sport here is the only change the picker needs.
export const SPORT_OPTIONS: { id: SportType; scoring: string }[] = [
  { id: 'badminton', scoring: '21 points · best of 3' },
  { id: 'table_tennis', scoring: '11 points · best of 3' },
  { id: 'pickleball', scoring: '11 points · best of 3' },
  { id: 'tennis', scoring: 'Sets · games' },
];

interface SportPickerSheetProps {
  selected: SportType;
  onPick: (sport: SportType) => void;
  onClose: () => void;
}

export function SportPickerSheet({ selected, onPick, onClose }: SportPickerSheetProps) {
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SPORT_OPTIONS;
    return SPORT_OPTIONS.filter((o) => SPORT_LABELS[o.id].toLowerCase().includes(q) || o.scoring.toLowerCase().includes(q));
  }, [query]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} accessibilityLabel="Choose a sport">
      <ModalSafeArea style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Close sport picker" />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={styles.title}>Sport</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.done}>Done</Text>
            </TouchableOpacity>
          </View>
          <AppInput
            style={styles.search}
            value={query}
            onChangeText={setQuery}
            placeholder="Search sports"
            placeholderTextColor={Colors.textMuted}
            autoCorrect={false}
            selectionColor={Colors.primary}
            accessibilityLabel="Search sports"
          />
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.list}>
            {shown.map((o) => {
              const on = o.id === selected;
              return (
                <TouchableOpacity
                  key={o.id}
                  style={styles.row}
                  onPress={() => { onPick(o.id); onClose(); }}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <View style={styles.rowText}>
                    <Text style={[styles.name, on && styles.nameOn]}>{SPORT_LABELS[o.id]}</Text>
                    <Text style={styles.scoring}>{o.scoring}</Text>
                  </View>
                  {on && <Check size={18} color={Colors.primary} strokeWidth={2.6} />}
                </TouchableOpacity>
              );
            })}
            {shown.length === 0 && <Text style={styles.none}>No sport matches “{query.trim()}”</Text>}
          </ScrollView>
        </View>
      </ModalSafeArea>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%', maxWidth: 480, maxHeight: '80%', backgroundColor: Colors.bgElevated, padding: Spacing.lg,
    paddingBottom: Spacing.xl, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.md },
  title: { fontFamily: Font.bold, fontSize: 17, color: Colors.text },
  done: { fontFamily: Font.bold, fontSize: 15, color: Colors.primary },
  search: {
    height: 40, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md,
    fontFamily: Font.regular, fontSize: 15, color: Colors.text,
  },
  list: { marginTop: Spacing.sm },
  row: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  rowText: { gap: 2 },
  name: { fontFamily: Font.semibold, fontSize: 15, color: Colors.text },
  nameOn: { color: Colors.primary },
  scoring: { fontFamily: Font.regular, fontSize: 13, color: Colors.textMuted },
  none: { fontFamily: Font.regular, fontSize: 15, color: Colors.textMuted, paddingVertical: Spacing.xl, textAlign: 'center' },
});
