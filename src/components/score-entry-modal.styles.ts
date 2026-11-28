import { StyleSheet } from 'react-native';
import { Font, Colors, Radius, Spacing, Numeric } from '@/constants/theme';

export const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: Colors.overlay },
  sheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: Colors.bgElevated,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
    maxHeight: '90%',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  liveFlag: {
    fontFamily: Font.bold, fontSize: 13, color: Colors.primary, paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: Radius.xs, backgroundColor: Colors.primaryMuted, overflow: 'hidden',
  },
  headerMeta: { fontFamily: Font.regular, fontSize: 13, color: Colors.textSecondary },
  closeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  units: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm },
  unitChip: { height: 30, paddingHorizontal: 10, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center' },
  unitChipOn: { borderColor: Colors.primary, backgroundColor: Colors.primaryMuted },
  unitText: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textSecondary },
  unitTextOn: { color: Colors.primary },
  scores: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  side: {
    flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: Spacing.md, paddingHorizontal: Spacing.sm,
    borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border,
  },
  sideLead: { borderColor: Colors.primary, backgroundColor: Colors.primaryMuted },
  sideName: { fontFamily: Font.semibold, fontSize: 15, color: Colors.textSecondary, maxWidth: '100%' },
  sideNameLead: { color: Colors.text },
  bigScore: { fontFamily: Font.bold, fontSize: 56, lineHeight: 62, color: Colors.text, marginVertical: 2, ...Numeric },
  bigScoreLead: { color: Colors.text },
  bigInput: {
    fontFamily: Font.bold, fontSize: 56, lineHeight: 62, color: Colors.text, minWidth: 110, textAlign: 'center',
    marginVertical: 2, borderBottomWidth: 2, borderBottomColor: Colors.primary, padding: 0, ...Numeric,
  },
  steppers: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
  stepBtn: {
    width: 56, height: 46, borderRadius: Radius.sm, backgroundColor: Colors.bg,
    alignItems: 'center', justifyContent: 'center',
  },
  quickRow: { flexDirection: 'row', gap: 8, marginTop: Spacing.md },
  quickChip: {
    flex: 1, minHeight: 40, paddingHorizontal: 10, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  quickText: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textSecondary },
  error: { fontFamily: Font.semibold, fontSize: 13, color: Colors.danger, marginTop: Spacing.sm, textAlign: 'center' },
  save: {
    minHeight: 52, marginTop: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.lg,
  },
  saveText: { fontFamily: Font.bold, fontSize: 17, color: Colors.textInverse },
});
