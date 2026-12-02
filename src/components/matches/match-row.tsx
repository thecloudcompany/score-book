import { View, Text, TouchableOpacity } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Colors } from '@/constants/theme';
import { s } from './match-row.styles';
import type { Match } from '@/types';

// Players are shown as two stacked names so the pairing reads like a scoreboard.
interface RowBase {
  match: Match;
  nameA: string;
  nameB: string;
  meta?: string | null;
  onPress: (matchId: number) => void;
}

export function LiveRow({ match, nameA, nameB, meta, onPress }: RowBase) {
  const court = (match as Match & { court?: number | null }).court;
  return (
    <TouchableOpacity
      style={s.liveRow}
      onPress={() => onPress(match.id)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`Live: ${nameA} against ${nameB}${court ? `, court ${court}` : ''}. Enter score`}
    >
      <View style={s.body}>
        <Text style={s.flag}>{court ? `Live · Court ${court}` : 'Live'}</Text>
        <Text style={s.names} numberOfLines={1}>
          {nameA} <Text style={s.vs}>vs</Text> {nameB}
        </Text>
        {meta ? <Text style={s.meta} numberOfLines={1}>{meta}</Text> : null}
      </View>
      <ChevronRight size={20} color={Colors.textMuted} />
    </TouchableOpacity>
  );
}

interface ToPlayProps extends RowBase {
  busy: boolean; // a player is already on a live match
  waiting: boolean; // TBD: winners of earlier rounds not known yet
  onGoLive: (match: Match) => void;
}

export function ToPlayRow({ match, nameA, nameB, meta, busy, waiting, onGoLive }: ToPlayProps) {
  const disabled = busy || waiting;
  const note = waiting ? 'Awaiting winners' : busy ? 'On court' : null;
  return (
    <View style={[s.row, disabled && s.rowDim]}>
      <View style={s.body}>
        <Text style={s.names} numberOfLines={1}>
          {nameA} <Text style={s.vs}>vs</Text> {nameB}
        </Text>
        {meta || note ? (
          <Text style={s.meta} numberOfLines={1}>
            {[meta, note].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>
      {!disabled && (
        <PressableScale
          style={s.goLive}
          onPress={() => onGoLive(match)}
          accessibilityRole="button"
          accessibilityLabel={`Go live: ${nameA} against ${nameB}`}
        >
          <Text style={s.goLiveText}>Go live</Text>
        </PressableScale>
      )}
    </View>
  );
}

interface PlayedProps extends RowBase {
  scoresA: number[];
  scoresB: number[];
  winner: 'a' | 'b' | null;
}

// Scoreboard row: one line per player, one column per game. Winner in ink, loser greyed.
export function PlayedRow({ match, nameA, nameB, meta, scoresA, scoresB, winner, onPress }: PlayedProps) {
  const aWon = winner === 'a';
  const bWon = winner === 'b';
  return (
    <TouchableOpacity
      style={s.row}
      onPress={() => onPress(match.id)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${nameA} ${scoresA.join(' ')} against ${nameB} ${scoresB.join(' ')}. Tap to correct`}
    >
      <View style={s.body}>
        <View style={s.scoreLine}>
          <Text style={[s.scoreName, aWon ? s.won : s.lost]} numberOfLines={1}>{nameA}</Text>
          <View style={s.scoreCols}>
            {scoresA.map((v, i) => <Text key={i} style={[s.scoreNum, aWon ? s.won : s.lost]}>{v}</Text>)}
          </View>
        </View>
        <View style={s.scoreLine}>
          <Text style={[s.scoreName, bWon ? s.won : s.lost]} numberOfLines={1}>{nameB}</Text>
          <View style={s.scoreCols}>
            {scoresB.map((v, i) => <Text key={i} style={[s.scoreNum, bWon ? s.won : s.lost]}>{v}</Text>)}
          </View>
        </View>
        {meta ? <Text style={s.meta} numberOfLines={1}>{meta}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}
