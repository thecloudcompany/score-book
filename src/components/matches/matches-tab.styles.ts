import { StyleSheet } from 'react-native';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';

export const s = StyleSheet.create({
  listContent: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 120 },
  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontFamily: Font.semibold, fontSize: 13, color: Colors.textMuted, marginBottom: Spacing.xs },
  search: {
    height: 40, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgElevated,
    paddingHorizontal: Spacing.md, fontFamily: Font.regular, fontSize: 15, color: Colors.text, marginBottom: Spacing.md,
  },
  emptyText: { fontFamily: Font.regular, fontSize: 15, color: Colors.textMuted, textAlign: 'center', marginTop: Spacing.xxxl },
});
