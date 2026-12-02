import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Font, Colors, Radius, Spacing } from '@/constants/theme';
import type { NextStep, NextStepAction } from '@/lib/tournament/next-step';

interface GroupsFinishedStripProps {
  roundLabel: string; // e.g. "semi-finals"
  step: NextStep;
}

// Shown once every group match is saved: draw the knockout, shuffle, then confirm.
export function GroupsFinishedStrip({ roundLabel, step }: GroupsFinishedStripProps) {
  const [pending, setPending] = useState<NextStepAction | null>(null);
  const { pairs, primary, secondary } = step;

  const run = (action: NextStepAction) => {
    if (action.confirm) setPending(action);
    else action.onPress();
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Groups finished · Draw the {roundLabel}</Text>
      {pairs && pairs.length > 0 && (
        <View style={styles.pairs}>
          {pairs.map(([a, b], i) => (
            <Text key={i} style={styles.pair} numberOfLines={1}>
              {a} <Text style={styles.vs}>vs</Text> {b}
            </Text>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        {secondary && (
          <TouchableOpacity style={styles.ghost} onPress={() => run(secondary)} accessibilityRole="button">
            <Text style={styles.ghostText}>{secondary.label}</Text>
          </TouchableOpacity>
        )}
        {primary && (
          <PressableScale style={styles.primary} onPress={() => run(primary)} accessibilityRole="button" accessibilityLabel={primary.label}>
            <Text style={styles.primaryText}>{pairs ? 'Confirm' : 'Draw'}</Text>
          </PressableScale>
        )}
      </View>
      <ConfirmDialog
        visible={pending !== null}
        title={pending?.confirm?.title ?? ''}
        message={pending?.confirm?.message ?? ''}
        confirmText="Confirm"
        cancelText="Cancel"
        onConfirm={() => { pending?.onPress(); setPending(null); }}
        onCancel={() => setPending(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: Spacing.lg, marginTop: Spacing.md, marginBottom: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.primary, backgroundColor: Colors.bgElevated, gap: Spacing.sm,
  },
  title: { fontFamily: Font.bold, fontSize: 15, color: Colors.text },
  pairs: { gap: 4 },
  pair: { fontFamily: Font.semibold, fontSize: 15, color: Colors.textSecondary },
  vs: { fontFamily: Font.regular, color: Colors.textMuted },
  actions: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'flex-end' },
  ghost: { minHeight: 40, paddingHorizontal: Spacing.md, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, justifyContent: 'center' },
  ghostText: { fontFamily: Font.semibold, fontSize: 15, color: Colors.text },
  primary: { minHeight: 40, paddingHorizontal: Spacing.lg, borderRadius: Radius.sm, backgroundColor: Colors.primary, justifyContent: 'center' },
  primaryText: { fontFamily: Font.bold, fontSize: 15, color: Colors.textInverse },
});
