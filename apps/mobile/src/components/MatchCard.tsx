import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';
import { RADII } from '../theme/tokens';
import { SportsMatch } from '../types/domain';
import { TeamCrest } from './TeamCrest';

interface MatchCardProps {
  match: SportsMatch;
  hasReminder: boolean;
  onPress: () => void;
  onToggleReminder: () => void;
}

export function MatchCard({
  match,
  hasReminder,
  onPress,
  onToggleReminder,
}: MatchCardProps) {
  const { colors } = useAppTheme();
  const isLive = match.status === 'LIVE';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: isLive ? 'rgba(239, 68, 68, 0.35)' : colors.border,
        },
        pressed && { opacity: 0.9 },
      ]}>
      <View style={styles.topBar}>
        <Text style={[styles.competition, { color: colors.textSecondary }]} numberOfLines={1}>
          {match.competition} • {match.dateLabel}
        </Text>

        <View style={styles.rightMeta}>
          {match.hasLicensedVideoBroadcast && (
            <View style={[styles.tvChip, { backgroundColor: 'rgba(124, 58, 237, 0.16)' }]}>
              <Ionicons name="tv-outline" size={11} color={colors.primaryLight} />
              <Text style={[styles.tvChipText, { color: colors.primaryLight }]}>STREAM</Text>
            </View>
          )}
          <Pressable
            onPress={onToggleReminder}
            hitSlop={10}
            accessibilityLabel="Toggle match reminder">
            <Ionicons
              name={hasReminder ? 'notifications' : 'notifications-outline'}
              size={17}
              color={hasReminder ? colors.primaryLight : colors.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.teamsRow}>
        <View style={styles.teamSide}>
          <TeamCrest
            shortName={match.homeTeam.shortName}
            primaryColor={match.homeTeam.primaryColor}
            secondaryColor={match.homeTeam.secondaryColor}
            size={36}
          />
          <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={1}>
            {match.homeTeam.name}
          </Text>
        </View>

        <View style={styles.centerBox}>
          {isLive || match.status === 'FINISHED' ? (
            <>
              <Text style={[styles.scoreText, { color: colors.text }]}>
                {match.homeScore ?? 0} - {match.awayScore ?? 0}
              </Text>
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: isLive
                      ? 'rgba(239, 68, 68, 0.18)'
                      : 'rgba(156, 163, 175, 0.14)',
                  },
                ]}>
                {isLive && <View style={[styles.liveDot, { backgroundColor: colors.live }]} />}
                <Text
                  style={[
                    styles.statusText,
                    { color: isLive ? colors.live : colors.textSecondary },
                  ]}>
                  {match.minuteOrTime}
                </Text>
              </View>
            </>
          ) : (
            <>
              <Text style={[styles.vsText, { color: colors.textSecondary }]}>VS</Text>
              <Text style={[styles.timeText, { color: colors.text }]}>{match.minuteOrTime}</Text>
            </>
          )}
        </View>

        <View style={[styles.teamSide, styles.teamSideRight]}>
          <Text
            style={[styles.teamName, styles.teamNameRight, { color: colors.text }]}
            numberOfLines={1}>
            {match.awayTeam.name}
          </Text>
          <TeamCrest
            shortName={match.awayTeam.shortName}
            primaryColor={match.awayTeam.primaryColor}
            secondaryColor={match.awayTeam.secondaryColor}
            size={36}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  competition: {
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  rightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tvChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tvChipText: {
    fontSize: 9,
    fontWeight: '800',
  },
  teamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  teamSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  teamSideRight: {
    justifyContent: 'flex-end',
  },
  teamName: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  teamNameRight: {
    textAlign: 'right',
  },
  centerBox: {
    alignItems: 'center',
    minWidth: 74,
    gap: 4,
  },
  scoreText: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  vsText: {
    fontSize: 11,
    fontWeight: '700',
  },
  timeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
});
