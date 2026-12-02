import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';

interface FinishedCardProps {
  winner: string;
  sharing: boolean;
  onShare: () => void;
  onPlayAgain: () => void;
}

// Shown on the table once the last match is saved: the winner, then what to do next.
export function FinishedCard({ winner, sharing, onShare, onPlayAgain }: FinishedCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.badge}><Text style={styles.badgeText}>1</Text></View>
        <Text style={styles.label}>Winner</Text>
      </View>
      <Text style={styles.name} numberOfLines={2}>{winner}</Text>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.ghost} onPress={onShare} disabled={sharing} accessibilityRole="button" accessibilityLabel="Share table">
          <Text style={styles.ghostText}>{sharing ? 'Preparing…' : 'Share'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.primary} onPress={onPlayAgain} accessibilityRole="button" accessibilityLabel="Play again with the same players">
          <Text style={styles.primaryText}>Play again</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgElevated, padding: Spacing.lg, gap: Spacing.sm, marginBottom: Spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  badge: { width: 22, height: 22, borderRadius: 4, backgroundColor: Colors.gold, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: Font.bold, fontSize: 13, color: '#FFFFFF' },
  label: { fontFamily: Font.semibold, fontSize: 13, color: Colors.goldText },
  name: { fontFamily: Font.bold, fontSize: 28, color: Colors.text },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  ghost: { flex: 1, minHeight: 44, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  ghostText: { fontFamily: Font.semibold, fontSize: 15, color: Colors.text },
  primary: { flex: 1, minHeight: 44, borderRadius: Radius.sm, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: Font.bold, fontSize: 15, color: Colors.textInverse },
});
