import { StyleSheet } from 'react-native';
import { Font, Colors, Radius, Spacing, Numeric } from '@/constants/theme';

export const s = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  rowDim: { opacity: 0.45 },
  liveRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: 12, paddingHorizontal: 12, marginBottom: 8, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.primary, backgroundColor: Colors.bgElevated,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  flag: { fontFamily: Font.bold, fontSize: 13, color: Colors.primary },
  names: { fontFamily: Font.semibold, fontSize: 15, color: Colors.text },
  vs: { fontFamily: Font.regular, color: Colors.textMuted },
  meta: { fontFamily: Font.regular, fontSize: 13, color: Colors.textMuted },
  goLive: {
    minHeight: 36, paddingHorizontal: 12, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  goLiveText: { fontFamily: Font.bold, fontSize: 13, color: Colors.primary },
  scoreLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  scoreName: { flex: 1, minWidth: 0, fontFamily: Font.regular, fontSize: 15 },
  scoreCols: { flexDirection: 'row', gap: 14 },
  scoreNum: { minWidth: 24, textAlign: 'right', fontFamily: Font.regular, fontSize: 15, ...Numeric },
  won: { fontFamily: Font.bold, color: Colors.text },
  lost: { color: Colors.textMuted },
});
