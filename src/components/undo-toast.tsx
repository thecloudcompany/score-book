import { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';

const SHOW_MS = 5000;

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
}

// Replaces confirm dialogs: a saved score can be undone for a few seconds.
export function UndoToast({ message, onUndo, onDismiss }: UndoToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, SHOW_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.toast} accessibilityLiveRegion="polite">
        <Text style={styles.message} numberOfLines={1}>{message}</Text>
        <TouchableOpacity onPress={onUndo} accessibilityRole="button" accessibilityLabel="Undo save" hitSlop={8}>
          <Text style={styles.undo}>Undo</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 16, alignItems: 'center', paddingHorizontal: Spacing.lg },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, maxWidth: 480, width: '100%',
    backgroundColor: Colors.text, borderRadius: Radius.sm, paddingVertical: 12, paddingHorizontal: Spacing.lg,
  },
  message: { flex: 1, fontFamily: Font.semibold, fontSize: 15, color: '#FFFFFF' },
  undo: { fontFamily: Font.bold, fontSize: 15, color: '#9DB2FF' },
});
