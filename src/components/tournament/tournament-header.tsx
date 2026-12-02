import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Settings } from 'lucide-react-native';
import { ContentContainer } from '@/components/shared/content-container';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Colors, Font, Radius, Spacing, Type } from '@/constants/theme';
import type { Tournament } from '@/types';

interface TournamentHeaderProps {
  tournament: Tournament;
  meta: string;
  onBack: () => void;
  onSettings: () => void;
}

// Compact: the name and one meta line. The sport is said once, in the meta line.
export function TournamentHeader({ tournament, meta, onBack, onSettings }: TournamentHeaderProps) {
  return (
    <View style={styles.wrap}>
      <SafeAreaView edges={['top', 'left', 'right']}>
        <ContentContainer>
          <View style={styles.row}>
            <PressableScale style={styles.iconBtn} onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to tournaments" hitSlop={8}>
              <ChevronLeft size={24} color={Colors.text} strokeWidth={2.2} />
            </PressableScale>
            <View style={styles.titleWrap}>
              <Text style={styles.title} numberOfLines={1}>{tournament.name}</Text>
              <Text style={styles.meta} numberOfLines={1}>{meta}</Text>
            </View>
            <PressableScale style={styles.iconBtn} onPress={onSettings} accessibilityRole="button" accessibilityLabel="Tournament settings">
              <Settings size={20} color={Colors.text} strokeWidth={2} />
            </PressableScale>
          </View>
        </ContentContainer>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: Colors.bg, paddingHorizontal: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.xs, paddingBottom: Spacing.sm },
  iconBtn: {
    width: 40, height: 40, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bgElevated,
  },
  titleWrap: { flex: 1, minWidth: 0, alignItems: 'center' },
  title: { fontFamily: Font.bold, fontSize: Type.section, color: Colors.text },
  meta: { fontFamily: Font.regular, fontSize: Type.meta, color: Colors.textSecondary, marginTop: 1 },
});
