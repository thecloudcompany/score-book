import { View, Text } from 'react-native';
import { Crown } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { calculateKnockoutStandings } from '@/lib/standings/knockout-standings';
import { getRoundName } from '@/lib/tournament/bracket-generator';
import type { PoolView } from '@/lib/pools/pool-operations';
import { StandingsTable } from './standings-table';
import { StandingsCapture, type StandingsCaptureRef } from './standings-capture';
import { s } from './standings-tab.styles';
import type { Participant, Match, TournamentType, LeaderboardEntry, QualifierRecord } from '@/types';

interface StandingsTabProps {
  tournamentType: TournamentType;
  tournamentName: string;
  participants: Participant[];
  matches: Match[];
  standings: LeaderboardEntry[];
  poolViews: PoolView[];
  qualifiers: QualifierRecord[];
  captureRef: React.RefObject<StandingsCaptureRef | null>;
  getParticipantName: (id: number) => string;
  qualifiersPerPool?: number | null;
  // The name header is only part of the shared image, not of the on-screen table.
  showHeader?: boolean;
}

export function StandingsTab({
  tournamentType,
  tournamentName,
  participants,
  matches,
  standings,
  poolViews,
  qualifiers,
  captureRef,
  getParticipantName,
  qualifiersPerPool,
  showHeader = false,
}: StandingsTabProps) {
  const shareHeader = showHeader ? (
    <View style={s.shareHeader}>
      <Text style={s.shareTitle}>{tournamentName}</Text>
      <Text style={s.shareSubtitle}>Standings</Text>
    </View>
  ) : null;

  const renderKnockout = (knockoutMatches: Match[], knockoutParticipants: Participant[], compact = false) => {
    const knockoutStandings = calculateKnockoutStandings(knockoutParticipants, knockoutMatches);
    const totalRounds = Math.max(...knockoutMatches.map((m) => m.round || 1), 1);
    const runnerUp = knockoutStandings.champion !== null
      ? knockoutStandings.eliminatedByRound.get(totalRounds)?.[0]
      : undefined;

    return (
      <>
        {knockoutStandings.champion !== null && (
          <View style={s.championCard}>
            <View style={s.championHead}>
              <View style={s.crown}><Crown size={22} color={Colors.gold} strokeWidth={2.2} /></View>
              <Text style={s.championLabel}>Champion</Text>
            </View>
            <Text style={s.championName}>{getParticipantName(knockoutStandings.champion)}</Text>
            {runnerUp && (
              <View style={s.runnerUp}>
                <Text style={s.runnerUpLabel}>Runner-up</Text>
                <Text style={s.runnerUpName}>{runnerUp.name}</Text>
              </View>
            )}
          </View>
        )}

        {!compact && knockoutStandings.stillCompeting.length > 0 && (
          <View style={s.knockoutSection}>
            <Text style={s.knockoutSectionTitle}>
              In play ({knockoutStandings.stillCompeting.length})
            </Text>
            <Text style={s.knockoutParticipantName}>{knockoutStandings.stillCompeting.map((p) => p.name).join(', ')}</Text>
          </View>
        )}

        {(!compact || knockoutStandings.champion !== null) && Array.from(knockoutStandings.eliminatedByRound.entries())
          .filter(([round]) => !runnerUp || round !== totalRounds)
          .sort((a, b) => b[0] - a[0])
          .map(([round, eliminatedParticipants]) => (
            <View key={round} style={s.knockoutSection}>
              <Text style={s.knockoutSectionTitle}>
                Out in {getRoundName(round, totalRounds).toLowerCase()}
              </Text>
              {eliminatedParticipants.map((participant) => (
                <Text key={participant.id} style={s.resultName}>{participant.name}</Text>
              ))}
            </View>
          ))}
      </>
    );
  };

  if (tournamentType === 'knockout') {
    return (
      <StandingsCapture ref={captureRef}>
        {shareHeader}
        {renderKnockout(matches, participants)}
      </StandingsCapture>
    );
  }

  if (poolViews.length > 0) {
    const knockoutMatches = matches.filter((m) => m.poolId == null);
    const qualifiedIds = new Set(qualifiers.map((q) => q.participantId));
    const qualifiedParticipants = participants.filter((p) => qualifiedIds.has(p.id));
    const isLocked = qualifiers.length > 0;

    return (
      <StandingsCapture ref={captureRef}>
        {shareHeader}
        {knockoutMatches.length > 0 && renderKnockout(knockoutMatches, qualifiedParticipants, true)}
        {poolViews.map(({ pool, rows }) => (
          <View key={pool.id} style={s.poolSection}>
            <Text style={s.poolTitle}>{pool.name}</Text>
            <StandingsTable
              cutAfter={isLocked ? undefined : qualifiersPerPool ?? undefined}
              label={`${pool.name} standings`}
              rows={rows.map((row) => ({
                ...row,
                name: getParticipantName(row.participantId),
                qualified: isLocked ? qualifiedIds.has(row.participantId) : undefined,
              }))}
            />
          </View>
        ))}
      </StandingsCapture>
    );
  }

  if (standings.length === 0) {
    return (
      <View style={s.empty}>
        <Text style={s.emptyText}>No completed matches yet</Text>
      </View>
    );
  }

  return (
    <StandingsCapture ref={captureRef}>
      {shareHeader}
      <StandingsTable
        label="Standings"
        rows={standings.map((entry) => ({
          ...entry,
          rank: entry.tiedWith.length > 0 ? `T${entry.rank}` : entry.rank,
        }))}
      />
    </StandingsCapture>
  );
}
