import { useState, useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { X, ChevronRight } from 'lucide-react-native';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { PressableScale } from '@/components/ui/pressable-scale';
import { AppInput } from '@/components/shared/app-input';
import { CreatePlayers } from '@/components/tournament/create-players';
import { SportPickerSheet } from '@/components/settings/sport-picker-sheet';
import { ByeSection } from '@/components/tournament/bye-section';
import { GroupFormatFields } from '@/components/settings/group-format-fields';
import { ContentContainer } from '@/components/shared/content-container';
import { useTournamentActions } from '@/hooks/use-tournaments';
import { getAllParticipantNames } from '@/lib/database/db-operations';
import { startPools } from '@/lib/pools/pool-operations';
import { advancementForGroups, maxGroupCount, poolSizes, recommendedPoolCount, settingsProblem, startingRoundLabel } from '@/lib/pools/pool-rules';
import { badmintonSport } from '@/lib/sports/badminton';
import { tennisSport } from '@/lib/sports/tennis';
import { tableTennisSport } from '@/lib/sports/table-tennis';
import { pickleballSport } from '@/lib/sports/pickleball';
import { SPORT_LABELS } from '@/lib/tournament/tournament-labels';
import { Colors } from '@/constants/theme';
import { s } from '@/components/tournament/create-tournament.styles';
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

interface CreateTournamentForm {
  name: string;
  sport: SportType;
  players: { name: string }[];
  playMode: PlayMode;
  format: Record<string, number>;
  byeMethod: 'random' | 'manual';
  selectedByeNames: string[];
  groupCount: number | null;
  startingSlots: number | null;
}

export default function CreateTournamentScreen() {
  const router = useRouter();
  const { createTournament } = useTournamentActions();

  const { control, getValues, handleSubmit, setValue, setError, clearErrors, formState: { errors } } = useForm<CreateTournamentForm>({
    defaultValues: {
      name: suggestedName('badminton'),
      sport: 'badminton',
      players: [],
      playMode: 'round_robin',
      format: defaultFormatFor('badminton'),
      byeMethod: 'random',
      selectedByeNames: [],
      groupCount: null,
      startingSlots: null,
    },
  });
  const { append, remove } = useFieldArray({ control, name: 'players' });
  const playerEntries = useWatch({ control, name: 'players' }) ?? [];
  const players = playerEntries.map((player) => player.name);
  const sport = useWatch({ control, name: 'sport' });
  const [pickerOpen, setPickerOpen] = useState(false);
  const playMode = useWatch({ control, name: 'playMode' });
  const format = useWatch({ control, name: 'format' });
  const [scoringOpen, setScoringOpen] = useState(false);
  const byeMethod = useWatch({ control, name: 'byeMethod' });
  const selectedByeNames = useWatch({ control, name: 'selectedByeNames' });
  const groupCount = useWatch({ control, name: 'groupCount' });
  const startingSlots = useWatch({ control, name: 'startingSlots' });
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
    const currentName = getValues('name');
    if (currentName === suggestedName(sport)) setValue('name', suggestedName(next));
    setValue('sport', next);
    setValue('format', defaultFormatFor(next));
    setScoringOpen(false);
  }, [sport, getValues, setValue]);

  const addPlayer = useCallback((raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const currentPlayers = getValues('players').map((player) => player.name);
    if (currentPlayers.some((player) => player.toLowerCase() === clean.toLowerCase())) return;
    append({ name: clean });
    clearErrors('players');
  }, [getValues, append, clearErrors]);

  const removePlayer = useCallback((index: number) => {
    const currentPlayers = getValues('players').map((player) => player.name);
    const removed = currentPlayers[index];
    const next = currentPlayers.filter((_, i) => i !== index);
    remove(index);
    setValue('selectedByeNames', getValues('selectedByeNames').filter((n) => n !== removed && next.includes(n)));
  }, [getValues, remove, setValue]);

  const validate = useCallback((data: CreateTournamentForm): boolean => {
    clearErrors();
    const dataCount = data.players.length;
    const dataMode: PlayMode = data.sport === 'badminton' ? data.playMode : data.playMode === 'groups' ? 'round_robin' : data.playMode;
    const dataTournamentType = dataMode === 'knockout' ? 'knockout' : 'round_robin';
    const dataGroupsShown = Math.min(data.groupCount ?? recommendedPoolCount(dataCount), maxGroupCount(dataCount));
    const dataByesNeeded = Math.pow(2, Math.ceil(Math.log2(dataCount || 1))) - dataCount;
    let valid = true;

    if (dataCount < 2) {
      setError('players', { type: 'validate', message: 'Add at least 2 players' });
      valid = false;
    }
    if (dataMode === 'groups' && dataCount < 4) {
      setError('players', { type: 'validate', message: 'Groups need at least 4 players' });
      valid = false;
    }
    if (dataMode === 'groups' && dataCount >= 4) {
      const problem = settingsProblem(dataCount, advancementForGroups(dataCount, dataGroupsShown, data.startingSlots));
      if (problem) {
        setError('groupCount', { type: 'validate', message: problem });
        valid = false;
      }
    }
    if (dataTournamentType === 'knockout' && data.byeMethod === 'manual' && dataByesNeeded > 0 && data.selectedByeNames.length !== dataByesNeeded) {
      setError('selectedByeNames', {
        type: 'validate',
        message: `Choose ${dataByesNeeded} player${dataByesNeeded === 1 ? '' : 's'} to skip the first round`,
      });
      valid = false;
    }
    return valid;
  }, [clearErrors, setError]);

  const handleCreate = useCallback((data: CreateTournamentForm) => {
    if (!validate(data)) return;
    const dataCount = data.players.length;
    const dataMode: PlayMode = data.sport === 'badminton' ? data.playMode : data.playMode === 'groups' ? 'round_robin' : data.playMode;
    const dataTournamentType = dataMode === 'knockout' ? 'knockout' : 'round_robin';
    const dataGroupsShown = Math.min(data.groupCount ?? recommendedPoolCount(dataCount), maxGroupCount(dataCount));
    let byeConfig: ByeConfig | undefined;
    if (dataTournamentType === 'knockout') {
      byeConfig = data.byeMethod === 'manual'
        ? { method: 'manual', manualIds: data.selectedByeNames.map((n) => data.players.findIndex((player) => player.name === n)).filter((i) => i >= 0) }
        : { method: 'random' };
    }
    try {
      const tournament = createTournament(
        data.name.trim() || suggestedName(data.sport),
        data.sport,
        dataTournamentType,
        data.players.map((player) => player.name),
        { ...defaultFormatFor(data.sport), ...data.format },
        byeConfig
      );
      if (dataMode === 'groups') {
        startPools(tournament.id, advancementForGroups(dataCount, dataGroupsShown, data.startingSlots));
      }
      router.replace(`/tournament/${tournament.id}`);
    } catch (e) {
      setError('root', { type: 'server', message: e instanceof Error ? e.message : 'Could not create tournament' });
    }
  }, [validate, createTournament, router, setError]);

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
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  style={s.nameInput}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  selectTextOnFocus
                  returnKeyType="done"
                  selectionColor={Colors.primary}
                  accessibilityLabel="Tournament name"
                />
              )}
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
                error={errors.players?.message}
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
                    onPress={() => !disabled && setValue('playMode', f.value)}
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
                  onGroupCountChange={(value) => setValue('groupCount', value)}
                  onSlotsChange={(value) => setValue('startingSlots', value)}
                />
                {errors.groupCount?.message ? <Text style={s.error}>{errors.groupCount.message}</Text> : null}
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
                  onMethodChange={(value) => setValue('byeMethod', value)}
                  onSelectedNamesChange={(value) => setValue('selectedByeNames', value)}
                />
                {errors.selectedByeNames?.message ? <Text style={s.error}>{errors.selectedByeNames.message}</Text> : null}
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
                      <TouchableOpacity key={n} style={[s.optChip, on && s.optChipOn]} onPress={() => setValue('format', { ...format, [formatKey]: n })} accessibilityRole="radio" accessibilityState={{ checked: on }}>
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
                      <TouchableOpacity key={n} style={[s.optChip, on && s.optChipOn]} onPress={() => setValue('format', { ...format, [key]: n })} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                        <Text style={[s.optText, on && s.optTextOn]}>{n}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {errors.root?.message ? <Text style={s.error}>{errors.root.message}</Text> : null}
          </ContentContainer>
        </ScrollView>

        <View style={s.footer}>
          <ContentContainer>
            <Text style={s.estimate}>
              {matchCount} {matchCount === 1 ? 'match' : 'matches'}
              {matchCount > 0 ? ` · about ${matchCount * MINUTES_PER_MATCH} min` : ''}
              {effectiveMode === 'groups' && matchCount > 0 ? ` · ${startingRoundLabel(groupSettings.startingSlots)} after groups` : ''}
            </Text>
            <PressableScale
              style={s.start}
              onPress={() => { void handleSubmit(handleCreate)(); }}
              accessibilityRole="button"
              accessibilityLabel="Start tournament"
            >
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

