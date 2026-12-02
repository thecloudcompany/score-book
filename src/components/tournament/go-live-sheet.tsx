import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { ModalSafeArea } from '@/components/shared/modal-safe-area';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';

const COURTS = [1, 2, 3, 4, 5, 6, 7, 8];

interface GoLiveSheetProps {
  matchLabel: string;
  onPick: (court: number | null) => void;
  onClose: () => void;
}

// Asks for an optional court before a match is marked Live.
export function GoLiveSheet({ matchLabel, onPick, onClose }: GoLiveSheetProps) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} accessibilityLabel="Go live">
      <ModalSafeArea style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Cancel" />
        <View style={styles.sheet}>
          <Text style={styles.title}>Go live</Text>
          <Text style={styles.match} numberOfLines={2}>{matchLabel}</Text>
          <Text style={styles.label}>Which court?</Text>
          <View style={styles.grid}>
            {COURTS.map((court) => (
              <TouchableOpacity
                key={court}
                style={styles.courtBtn}
                onPress={() => onPick(court)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Court ${court}`}
              >
                <Text style={styles.courtText}>{court}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.noCourt} onPress={() => onPick(null)} activeOpacity={0.7} accessibilityRole="button">
            <Text style={styles.noCourtText}>No court</Text>
          </TouchableOpacity>
        </View>
      </ModalSafeArea>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%', maxWidth: 480, backgroundColor: Colors.bgElevated, padding: Spacing.lg, paddingBottom: Spacing.xl,
    borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg,
  },
  title: { fontFamily: Font.bold, fontSize: 17, color: Colors.text },
  match: { fontFamily: Font.regular, fontSize: 15, color: Colors.textSecondary, marginTop: 2 },
  label: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textMuted, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  courtBtn: {
    width: '23%', flexGrow: 1, minHeight: 52, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  courtText: { fontFamily: Font.bold, fontSize: 17, color: Colors.text },
  noCourt: {
    minHeight: 48, marginTop: Spacing.md, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.border,
  },
  noCourtText: { fontFamily: Font.semibold, fontSize: 15, color: Colors.textSecondary },
});
