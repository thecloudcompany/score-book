import { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { GroupFormatFields } from '@/components/settings/group-format-fields';
import {
  advancementForGroups,
  advancementLabel,
  knockoutPath,
  type PoolAdvancement,
} from '@/lib/pools/pool-rules';
import { s } from './pool-settings-section.styles';
import type { Tournament, WildcardMetric } from '@/types';

interface PoolSettingsSectionProps {
  tournament: Tournament;
  playerCount: number;
  onUpdateAdvancement: (patch: Omit<PoolAdvancement, 'poolCount'>) => string | null;
}

const SPARE_METRICS: { value: WildcardMetric; label: string }[] = [
  { value: 'win_rate', label: 'Best win rate' },
  { value: 'point_diff_per_match', label: 'Best points difference' },
];

const metricLabel = (metric: WildcardMetric) =>
  SPARE_METRICS.find((m) => m.value === metric)?.label ?? 'Best win rate';

export function PoolSettingsSection({
  tournament,
  playerCount,
  onUpdateAdvancement,
}: PoolSettingsSectionProps) {
  const [error, setError] = useState('');
  const groups = tournament.poolCount ?? 2;
  const settings = advancementForGroups(playerCount, groups, tournament.startingSlots);
  const metric = tournament.wildcardMetric ?? 'win_rate';
  // Places beyond one per group's qualifiers are filled by the best remaining players.
  const spare = settings.startingSlots - groups * settings.qualifiersPerPool;

  const changeSlots = (slots: number) => {
    const next = advancementForGroups(playerCount, groups, slots);
    setError(onUpdateAdvancement({
      startingSlots: next.startingSlots,
      qualifiersPerPool: next.qualifiersPerPool,
      wildcardMetric: tournament.wildcardMetric ?? next.wildcardMetric,
    }) ?? '');
  };

  const changeMetric = (next: WildcardMetric) => {
    setError(onUpdateAdvancement({
      startingSlots: settings.startingSlots,
      qualifiersPerPool: settings.qualifiersPerPool,
      wildcardMetric: next,
    }) ?? '');
  };

  const spareRow = (
    <View style={s.field}>
      <Text style={s.summaryLabel}>Spare places go to</Text>
      {spare > 0 && tournament.stage !== 'knockout' ? (
        <View style={s.chipRow} accessibilityRole="radiogroup" accessibilityLabel="Spare places go to">
          {SPARE_METRICS.map((option) => {
            const active = option.value === metric;
            return (
              <TouchableOpacity
                key={option.value}
                style={[s.chip, active && s.chipActive]}
                onPress={() => changeMetric(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                aria-checked={active}
              >
                <Text style={[s.chipText, active && s.chipTextActive]}>{option.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <Text style={s.summaryValue}>{spare > 0 ? metricLabel(metric) : 'None needed'}</Text>
      )}
    </View>
  );

  if (tournament.stage === 'knockout') {
    const saved = {
      poolCount: groups,
      startingSlots: tournament.startingSlots ?? 2,
      qualifiersPerPool: tournament.qualifiersPerPool ?? 1,
    };
    return (
      <View style={s.body}>
        <Text style={s.path}>{knockoutPath(saved.startingSlots)}</Text>
        <Text style={s.suggested}>{advancementLabel(saved)}</Text>
        {spareRow}
      </View>
    );
  }

  return (
    <View style={s.body}>
      <GroupFormatFields
        playerCount={playerCount}
        groupCount={groups}
        startingSlots={settings.startingSlots}
        onSlotsChange={changeSlots}
      />
      {spareRow}
      {error !== '' && <Text style={s.error}>{error}</Text>}
    </View>
  );
}
