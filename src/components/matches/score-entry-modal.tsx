import { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, Modal, TextInput, ScrollView } from 'react-native';
import { Minus, Plus, X } from 'lucide-react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ModalSafeArea } from '@/components/shared/modal-safe-area';
import { Colors } from '@/constants/theme';
import { s } from './score-entry-modal.styles';
import type { Sport, MatchFormat } from '@/types';

interface ScoreUnit {
  unitNumber: number;
  scoreA: number | null;
  scoreB: number | null;
}

interface ScoreEntryModalProps {
  playerA: string;
  playerB: string;
  unitLabel: string;
  units: ScoreUnit[];
  sport: Sport;
  format: MatchFormat;
  liveLabel: string | null;
  onSave: (unitNumber: number, scoreA: number, scoreB: number) => void;
  onClose: () => void;
}

const MAX_SCORE = 30;

// Units after the clincher are not playable, so they are not offered.
function playableUnitsOf(units: ScoreUnit[], format: MatchFormat): ScoreUnit[] {
  const ordered = [...units].sort((x, y) => x.unitNumber - y.unitNumber);
  const winsNeeded = 'bestOfGames' in format
    ? Math.ceil(((format.bestOfGames ?? 3) as number) / 2)
    : ((format.setsToWin ?? 2) as number);
  let aWins = 0;
  let bWins = 0;
  for (let i = 0; i < ordered.length; i++) {
    const u = ordered[i];
    if (u.scoreA !== null && u.scoreB !== null) {
      if (u.scoreA > u.scoreB) aWins++;
      else if (u.scoreB > u.scoreA) bWins++;
      if (aWins >= winsNeeded || bWins >= winsNeeded) return ordered.slice(0, i + 1);
    }
  }
  return ordered;
}

export default function ScoreEntryModal({
  playerA,
  playerB,
  unitLabel,
  units,
  sport,
  format,
  liveLabel,
  onSave,
  onClose,
}: ScoreEntryModalProps) {
  const playable = playableUnitsOf(units, format);
  const firstOpen = playable.find((u) => u.scoreA === null || u.scoreB === null) ?? playable[playable.length - 1];
  const [unitNumber, setUnitNumber] = useState(firstOpen?.unitNumber ?? 1);
  const current = playable.find((u) => u.unitNumber === unitNumber) ?? firstOpen;
  const [scores, setScores] = useState<[number, number]>(() => [current?.scoreA ?? 0, current?.scoreB ?? 0]);
  const [editing, setEditing] = useState<'a' | 'b' | null>(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');

  const [scoreA, scoreB] = scores;
  const winnerIsA = scoreA > scoreB;
  const winnerName = winnerIsA ? playerA : playerB;
  const hi = Math.max(scoreA, scoreB);
  const lo = Math.min(scoreA, scoreB);
  const target = 'gamePoint' in format ? (format.gamePoint as number) : (format.gamesToWinPerSet as number);
  const saveLabel = scoreA === scoreB
    ? `Save · ${scoreA}–${scoreB}`
    : `Save · ${winnerName} wins ${hi}–${lo}`;

  const selectUnit = (u: ScoreUnit) => {
    setUnitNumber(u.unitNumber);
    setScores([u.scoreA ?? 0, u.scoreB ?? 0]);
    setEditing(null);
    setError('');
  };

  const setSide = useCallback((side: 'a' | 'b', value: number) => {
    const clamped = Math.max(0, Math.min(MAX_SCORE, value));
    setScores(([a, b]) => (side === 'a' ? [clamped, b] : [a, clamped]));
    setError('');
  }, []);

  const startTyping = (side: 'a' | 'b') => {
    setEditing(side);
    setTyped(String(side === 'a' ? scoreA : scoreB));
  };

  const commitTyped = () => {
    if (editing) {
      const parsed = parseInt(typed, 10);
      if (!Number.isNaN(parsed)) setSide(editing, parsed);
    }
    setEditing(null);
  };

  // Quick fill: the named side reaches the target; the other side keeps its value.
  const quickFill = (side: 'a' | 'b') => {
    setScores(([a, b]) => (side === 'a' ? [target, b] : [a, target]));
    setError('');
  };

  const handleSave = () => {
    const validation = sport.validateUnitScore(scoreA, scoreB, format);
    if (!validation.valid) {
      setError(validation.error ?? 'Invalid score');
      return;
    }
    if (current) onSave(current.unitNumber, scoreA, scoreB);
    onClose();
  };

  const renderSide = (side: 'a' | 'b', name: string, value: number, leading: boolean) => (
    <View style={[s.side, leading && s.sideLead]} key={side}>
      <Text style={[s.sideName, leading && s.sideNameLead]} numberOfLines={1}>{name}</Text>
      {editing === side ? (
        <TextInput
          style={s.bigInput}
          value={typed}
          onChangeText={(text) => setTyped(text.replace(/[^0-9]/g, '').slice(0, 2))}
          onBlur={commitTyped}
          onSubmitEditing={commitTyped}
          keyboardType="number-pad"
          returnKeyType="done"
          maxLength={2}
          autoFocus
          selectTextOnFocus
          selectionColor={Colors.primary}
          accessibilityLabel={`${name} score`}
        />
      ) : (
        <TouchableOpacity onPress={() => startTyping(side)} accessibilityRole="button" accessibilityLabel={`Type ${name}'s score`} activeOpacity={0.6}>
          <Text style={[s.bigScore, leading && s.bigScoreLead]}>{value}</Text>
        </TouchableOpacity>
      )}
      <View style={s.steppers}>
        <PressableScale style={s.stepBtn} onPress={() => setSide(side, value - 1)} disabled={value <= 0} accessibilityRole="button" accessibilityLabel={`Minus one for ${name}`}>
          <Minus size={22} color={Colors.text} strokeWidth={2.4} />
        </PressableScale>
        <PressableScale style={s.stepBtn} onPress={() => setSide(side, value + 1)} disabled={value >= MAX_SCORE} accessibilityRole="button" accessibilityLabel={`Plus one for ${name}`}>
          <Plus size={22} color={Colors.text} strokeWidth={2.4} />
        </PressableScale>
      </View>
    </View>
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} accessibilityLabel="Match score" aria-label="Match score">
      <ModalSafeArea style={s.overlay}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} accessibilityLabel="Close score" />
        <View style={s.sheet}>
          <View style={s.header}>
            {liveLabel ? <Text style={s.liveFlag}>{liveLabel}</Text> : <Text style={s.headerMeta}>{unitLabel} · to {target}</Text>}
            <TouchableOpacity onPress={onClose} style={s.closeBtn} accessibilityRole="button" accessibilityLabel="Close score entry" hitSlop={8}>
              <X size={20} color={Colors.textSecondary} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {playable.length > 1 && (
            <View style={s.units}>
              {playable.map((u) => {
                const active = u.unitNumber === current?.unitNumber;
                const filled = u.scoreA !== null && u.scoreB !== null;
                return (
                  <TouchableOpacity key={u.unitNumber} style={[s.unitChip, active && s.unitChipOn]} onPress={() => selectUnit(u)} accessibilityRole="button" accessibilityState={{ selected: active }}>
                    <Text style={[s.unitText, active && s.unitTextOn]}>
                      {unitLabel} {u.unitNumber} {filled ? `${u.scoreA}–${u.scoreB}` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={s.scores}>
            {renderSide('a', playerA, scoreA, winnerIsA && scoreA !== scoreB)}
            {renderSide('b', playerB, scoreB, !winnerIsA && scoreA !== scoreB)}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={s.quickRow}>
              <TouchableOpacity style={s.quickChip} onPress={() => quickFill('a')} accessibilityRole="button">
                <Text style={s.quickText} numberOfLines={1}>{playerA} won {target}–?</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.quickChip} onPress={() => quickFill('b')} accessibilityRole="button">
                <Text style={s.quickText} numberOfLines={1}>{playerB} won {target}–?</Text>
              </TouchableOpacity>
            </View>

            {error !== '' && <Text style={s.error} accessibilityRole="alert">{error}</Text>}

            <PressableScale style={s.save} onPress={handleSave} accessibilityRole="button" accessibilityLabel={saveLabel}>
              <Text style={s.saveText} numberOfLines={1}>{saveLabel}</Text>
            </PressableScale>
          </ScrollView>
        </View>
      </ModalSafeArea>
    </Modal>
  );
}
