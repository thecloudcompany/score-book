import { View, Text } from 'react-native';
import { s } from './standings-tab.styles';

const MEDAL = ['#E9A825', '#A8B3B0', '#C98A5B'];

function RankBadge({ rank, leader }: { rank: number | string; leader: boolean }) {
  const n = typeof rank === 'number' ? rank : NaN;
  if (leader && n === 1) {
    return (
      <View style={[s.colRank, s.rankBadge]} role="cell">
        <View style={s.firstBadge}><Text style={s.firstText}>1</Text></View>
      </View>
    );
  }
  const color = n >= 1 && n <= 3 ? MEDAL[n - 1] : null;
  return (
    <View style={[s.colRank, s.rankBadge, color && { backgroundColor: color + '33' }]} role="cell">
      <Text style={[s.rankText, color && { color: n === 1 ? '#9A7410' : n === 2 ? '#56615E' : '#8A5A33' }]}>{rank}</Text>
    </View>
  );
}

interface StandingRow {
  participantId: number;
  rank: number | string;
  name: string;
  wins: number;
  losses: number;
  pointDiff: number;
  qualified?: boolean;
}

// The leader's rank gets the amber 1st badge. cutAfter draws a dashed line below the
// rows that go through (group stage), so the qualifying cut is seen, not explained.
export function StandingsTable({ label, rows, cutAfter }: { label: string; rows: StandingRow[]; cutAfter?: number }) {
  return (
    <View style={s.tableCard} role="table" aria-label={label}>
      <View style={s.tableHeader} role="row">
        <Text style={[s.th, s.colRank, s.rankHead]} role="columnheader" aria-label="Rank">#</Text>
        <Text style={[s.th, s.colPlayer]} role="columnheader">Player</Text>
        <Text style={[s.th, s.colStat]} role="columnheader" aria-label="Played">P</Text>
        <Text style={[s.th, s.colStat]} role="columnheader" aria-label="Wins">W</Text>
        <Text style={[s.th, s.colStat]} role="columnheader" aria-label="Losses">L</Text>
        <Text style={[s.th, s.colDiff]} role="columnheader" aria-label="Point difference">+/−</Text>
      </View>
      {rows.map((row, index) => (
        <View key={row.participantId} style={[s.tableRow, row.qualified && s.qualifiedRow, cutAfter !== undefined && index === cutAfter - 1 && s.cutRow]} role="row">
          <RankBadge rank={row.rank} leader={index === 0} />
          <View style={s.colPlayer} role="cell">
            <Text style={[s.td, index === 0 && s.leaderName]} accessibilityLabel={row.name}>{row.name}</Text>
            {row.qualified !== undefined && (
              <Text style={[s.tagText, row.qualified && s.tagQualified]}>
                {row.qualified ? 'Qualified' : 'Out'}
              </Text>
            )}
          </View>
          <Text style={[s.td, s.colStat]} role="cell">{row.wins + row.losses}</Text>
          <Text style={[s.td, s.colStat]} role="cell">{row.wins}</Text>
          <Text style={[s.td, s.colStat]} role="cell">{row.losses}</Text>
          <Text style={[s.td, s.colDiff]} role="cell">
            {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
          </Text>
        </View>
      ))}
    </View>
  );
}
