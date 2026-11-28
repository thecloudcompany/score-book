import { useState, useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { X, ChevronRight } from 'lucide-react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { AppInput } from '@/components/app-input';
import { CreatePlayers } from '@/components/create-players';
import { SportPickerSheet } from '@/components/sport-picker-sheet';
import { ByeSection } from '@/components/bye-section';
import { GroupFormatFields } from '@/components/group-format-fields';
import { ContentContainer } from '@/components/content-container';
import { useTournaments } from '@/hooks/use-tournaments';
import { getAllParticipantNames } from '@/lib/db-operations';
import { startPools } from '@/lib/pool-operations';
import { advancementForGroups, maxGroupCount, poolSizes, recommendedPoolCount, settingsProblem, startingRoundLabel } from '@/lib/pool-rules';
import { badmintonSport } from '@/lib/sports/badminton';
import { tennisSport } from '@/lib/sports/tennis';
import { tableTennisSport } from '@/lib/sports/table-tennis';
import { pickleballSport } from '@/lib/sports/pickleball';
import { SPORT_LABELS } from '@/lib/tournament-labels';
import { Colors } from '@/constants/theme';
import { s } from '@/components/create-tournament.styles';
import type { SportType, ByeConfig } from '@/types';

export type PlayMode = 'round_robin' | 'knockout' | 'groups';

const FORMATS: { value: PlayMode; label: string }[] = [
  { value: 'round_robin', label: 'Everyone' },
  { value: 'knockout', label: 'Knockout' },
  { value: 'groups', label: 'Groups' },
];

const MINUTES_PER_MATCH = 10;

const defaultFormatFor = (sport: SportType): Record<string, number> =>
  sport === 'badminton' ? { gamePoint: badmintonSport.defaultFormat.gamePoint, bestOfGames: 1 }
    : sport === 'table_tennis' ? { gamePoint: tableTennisSport.defaultFormat.gamePoint, bestOfGames: 1 }
      : sport === 'pickleball' ? { gamePoint: pickleballSport.defaultFormat.gamePoint, bestOfGames: 1 }
        : { setsToWin: 1, gamesToWinPerSet: tennisSport.defaultFormat.gamesToWinPerSet };

const suggestedName = (sport: SportType) =>
  `${SPORT_LABELS[sport]} · ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;

export default function CreateTournamentScreen() {
  const router = useRouter();
  const { createTournament } = useTournaments();

  const [name, setName] = useState(() => suggestedName('badminton'));
  const [sport, setSport] = useState<SportType>('badminton');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [players, setPlayers] = useState<string[]>([]);
  const [playMode, setPlayMode] = useState<PlayMode>('round_robin');
  const [format, setFormat] = useState<Record<string, number>>(() => defaultFormatFor('badminton'));
  const [scoringOpen, setScoringOpen] = useState(false);
  const [byeMethod, setByeMethod] = useState<'random' | 'manual'>('random');
  const [selectedByeNames, setSelectedByeNames] = useState<string[]>([]);
  const [groupCount, setGroupCount] = useState<number | null>(null);
  const [startingSlots, setStartingSlots] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const recent = useMemo(() => getAllParticipantNames().map((p) => p.name), []);

  // Groups exist only for badminton; other sports fall back to everyone-plays-everyone.
  const effectiveMode: PlayMode = sport === 'badminton' ? playMode : playMode === 'groups' ? 'round_robin' : playMode;
  const tournamentType = effectiveMode === 'knockout' ? 'knockout' : 'round_robin';

  const count = players.length;
  const nextPowerOf2 = Math.pow(2, Math.ceil(Math.log2(count || 1)));
  const byesNeeded = nextPowerOf2 - count;
  const groupsShown = Math.min(groupCount ?? recommendedPoolCount(count), maxGroupCount(count));
  const groupSettings = advancementForGroups(count, groupsShown, startingSlots);

  const matchCount = (() => {
    if (effectiveMode === 'groups') {
      const pools = count >= 4 ? poolSizes(count, groupsShown).reduce((sum, n) => sum + (n * (n - 1)) / 2, 0) : 0;
      return pools + Math.max(groupSettings.startingSlots - 1, 0);
    }
    if (tournamentType === 'knockout') return Math.max(count - 1, 0);
    return (count * (count - 1)) / 2;
  })();

  const handlePickSport = useCallback((next: SportType) => {
    // Keep the suggested name in step with the sport until the user types their own.
    setName((current) => (current === suggestedName(sport) ? suggestedName(next) : current));
    setSport(next);
    setFormat(defaultFormatFor(next));
    setScoringOpen(false);
  }, [sport]);

  const addPlayer = useCallback((raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setPlayers((prev) => (prev.some((p) => p.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]));
    setErrors((e) => ({ ...e, participants: '' }));
  }, []);

  const removePlayer = useCallback((index: number) => {
    setPlayers((prev) => {
      const removed = prev[index];
      const next = prev.filter((_, i) => i !== index);
      setSelectedByeNames((names) => names.filter((n) => n !== removed && next.includes(n)));
      return next;
    });
  }, []);

  const validate = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};
    if (count < 2) newErrors.participants = 'Add at least 2 players';
    if (effectiveMode === 'groups' && count < 4) newErrors.participants = 'Groups need at least 4 players';
    if (effectiveMode === 'groups' && count >= 4) {
      const problem = settingsProblem(count, advancementForGroups(count, groupsShown, startingSlots));
      if (problem) newErrors.groups = problem;
    }
    if (tournamentType === 'knockout' && byeMethod === 'manual' && byesNeeded > 0 && selectedByeNames.length !== byesNeeded) {
      newErrors.byes = `Choose ${byesNeeded} player${byesNeeded === 1 ? '' : 's'} to skip the first round`;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [count, effectiveMode, tournamentType, byeMethod, byesNeeded, selectedByeNames, groupsShown, startingSlots]);

  const handleCreate = useCallback(() => {
    if (!validate()) return;
    let byeConfig: ByeConfig | undefined;
    if (tournamentType === 'knockout') {
      byeConfig = byeMethod === 'manual'
        ? { method: 'manual', manualIds: selectedByeNames.map((n) => players.indexOf(n)).filter((i) => i >= 0) }
        : { method: 'random' };
    }
    try {
      const tournament = createTournament(
        name.trim() || suggestedName(sport),
        sport,
        tournamentType,
        players,
        { ...defaultFormatFor(sport), ...format },
        byeConfig
      );
      if (effectiveMode === 'groups') {
        startPools(tournament.id, advancementForGroups(count, groupsShown, startingSlots));
      }
      router.replace(`/tournament/${tournament.id}`);
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : 'Could not create tournament' });
    }
  }, [validate, tournamentType, byeMethod, selectedByeNames, players, name, sport, format, effectiveMode, count, groupsShown, startingSlots, createTournament, router]);

  const isTennis = sport === 'tennis';
  const formatKey = isTennis ? 'setsToWin' : 'bestOfGames';
  const scoringLabel = isTennis
    ? `Best of ${format.setsToWin ?? 1} sets · ${format.gamesToWinPerSet ?? 6} games a set`
    : `${format.gamePoint ?? 21} points · ${(format[formatKey] ?? 1) === 1 ? 'one game' : `best of ${format[formatKey]}`}`;

  return (
    <SafeAreaView style={s.root} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.header}>
          <PressableScale style={s.closeBtn} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Close">
            <X size={20} color={Colors.text} strokeWidth={2.2} />
          </PressableScale>
          <Text style={s.headerTitle}>New tournament</Text>
          <View style={s.closeBtn} />
        </View>

        <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <ContentContainer>
            <Text style={s.label}>Name</Text>
            <AppInput
              style={s.nameInput}
              value={name}
              onChangeText={setName}
              selectTextOnFocus
              returnKeyType="done"
              selectionColor={Colors.primary}
              accessibilityLabel="Tournament name"
            />

            <TouchableOpacity style={s.navRow} onPress={() => setPickerOpen(true)} activeOpacity={0.6} accessibilityRole="button" accessibilityLabel={`Sport, ${SPORT_LABELS[sport]}. Change`}>
              <Text style={s.navLabel}>Sport</Text>
              <View style={s.navValue}>
                <Text style={s.navValueText}>{SPORT_LABELS[sport]}</Text>
                <ChevronRight size={18} color={Colors.textMuted} />
              </View>
            </TouchableOpacity>

            <View style={s.section}>
              <CreatePlayers
                players={players}
                recent={recent}
                error={errors.participants}
                onAdd={addPlayer}
                onRemove={removePlayer}
              />
            </View>

            <Text style={s.label}>Format</Text>
            <View style={s.segment} accessibilityRole="radiogroup">
              {FORMATS.map((f) => {
                const on = effectiveMode === f.value;
                const disabled = f.value === 'groups' && sport !== 'badminton';
                return (
                  <TouchableOpacity
                    key={f.value}
                    style={[s.segBtn, on && s.segBtnOn, disabled && s.segBtnDisabled]}
                    onPress={() => !disabled && setPlayMode(f.value)}
                    disabled={disabled}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled }}
                    accessibilityLabel={disabled ? `${f.label}, badminton only` : f.label}
                  >
                    <Text style={[s.segText, on && s.segTextOn]}>{f.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {effectiveMode === 'groups' && count >= 4 && (
              <View style={s.section}>
                <GroupFormatFields
                  playerCount={count}
                  groupCount={groupsShown}
                  startingSlots={groupSettings.startingSlots}
                  onGroupCountChange={setGroupCount}
                  onSlotsChange={setStartingSlots}
                />
                {errors.groups ? <Text style={s.error}>{errors.groups}</Text> : null}
              </View>
            )}

            {tournamentType === 'knockout' && byesNeeded > 0 && (
              <View style={s.section}>
                <ByeSection
                  validParticipantCount={count}
                  nextPowerOf2={nextPowerOf2}
                  byesNeeded={byesNeeded}
                  participants={players}
                  byeMethod={byeMethod}
                  selectedByeNames={selectedByeNames}
                  onMethodChange={setByeMethod}
                  onSelectedNamesChange={setSelectedByeNames}
                />
                {errors.byes ? <Text style={s.error}>{errors.byes}</Text> : null}
              </View>
            )}

            <TouchableOpacity style={s.navRow} onPress={() => setScoringOpen((o) => !o)} activeOpacity={0.6} accessibilityRole="button" accessibilityState={{ expanded: scoringOpen }}>
              <Text style={s.navLabel}>Scoring</Text>
              <View style={s.navValue}>
                <Text style={s.navValueText}>{scoringLabel}</Text>
                <ChevronRight size={18} color={Colors.textMuted} style={scoringOpen ? { transform: [{ rotate: '90deg' }] } : undefined} />
              </View>
            </TouchableOpacity>
            {scoringOpen && (
              <View style={s.scoringBox}>
                <Text style={s.hint}>{isTennis ? 'Sets to win' : 'Games in a match'}</Text>
                <View style={s.chipRow}>
                  {[1, 3, 5].map((n) => {
                    const on = (format[formatKey] ?? 1) === n;
                    return (
                      <TouchableOpacity key={n} style={[s.optChip, on && s.optChipOn]} onPress={() => setFormat({ ...format, [formatKey]: n })} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                        <Text style={[s.optText, on && s.optTextOn]}>{n === 1 ? 'One' : n === 3 ? 'Best of 3' : 'Best of 5'}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={s.hint}>{isTennis ? 'Games per set' : 'Points per game'}</Text>
                <View style={s.chipRow}>
                  {(isTennis ? [4, 6] : sport === 'badminton' ? [15, 21] : [11, 15]).map((n) => {
                    const key = isTennis ? 'gamesToWinPerSet' : 'gamePoint';
                    const on = (format[key] ?? 0) === n;
                    return (
                      <TouchableOpacity key={n} style={[s.optChip, on && s.optChipOn]} onPress={() => setFormat({ ...format, [key]: n })} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                        <Text style={[s.optText, on && s.optTextOn]}>{n}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {errors.form ? <Text style={s.error}>{errors.form}</Text> : null}
          </ContentContainer>
        </ScrollView>

        <View style={s.footer}>
          <ContentContainer>
            <Text style={s.estimate}>
              {matchCount} {matchCount === 1 ? 'match' : 'matches'}
              {matchCount > 0 ? ` · about ${matchCount * MINUTES_PER_MATCH} min` : ''}
              {effectiveMode === 'groups' && matchCount > 0 ? ` · ${startingRoundLabel(groupSettings.startingSlots)} after groups` : ''}
            </Text>
            <PressableScale style={s.start} onPress={handleCreate} accessibilityRole="button" accessibilityLabel="Start tournament">
              <Text style={s.startText}>Start tournament</Text>
            </PressableScale>
          </ContentContainer>
        </View>
      </KeyboardAvoidingView>

      {pickerOpen && (
        <SportPickerSheet selected={sport} onPick={handlePickSport} onClose={() => setPickerOpen(false)} />
      )}
    </SafeAreaView>
  );
}

