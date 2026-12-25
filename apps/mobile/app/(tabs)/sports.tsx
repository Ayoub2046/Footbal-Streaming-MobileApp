import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { GradientButton } from '@/src/components/GradientButton';
import { MatchCard } from '@/src/components/MatchCard';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SectionHeader } from '@/src/components/SectionHeader';
import { APP_IMAGES } from '@/src/data/assets';
import { MOCK_HIGHLIGHTS, MOCK_MATCHES } from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { SportType } from '@/src/types/domain';

const SPORT_TABS: SportType[] = ['Football', 'Basketball', 'Tennis', 'Other'];
const MATCH_FILTERS = ['All', 'Live', 'Upcoming', 'Finished'] as const;

export default function SportsScreen() {
  const router = useRouter();
  const { reminderMatchIds, toggleMatchReminder } = useApp();
  const { colors } = useAppTheme();

  const [selectedSport, setSelectedSport] = useState<SportType>('Football');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const featuredMatch = MOCK_MATCHES[0];

  const matches = useMemo(() => {
    return MOCK_MATCHES.filter((m) => {
      const sportOk = m.sport === selectedSport;
      const statusOk =
        statusFilter === 'All' || m.status === statusFilter.toUpperCase();
      return sportOk && statusOk;
    });
  }, [selectedSport, statusFilter]);

  return (
    <ScreenWrapper edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Sports</Text>
        <Pressable
          onPress={() => router.push('/search')}
          style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={20} color={colors.text} />
        </Pressable>
      </View>

      {/* Sport Type Pills */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sportTabsRow}>
          {SPORT_TABS.map((sport) => {
            const active = selectedSport === sport;
            return (
              <Pressable
                key={sport}
                onPress={() => setSelectedSport(sport)}
                style={[
                  styles.sportPill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.sportPillText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}>
                  {sport}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        {/* Featured Live Arena Hero */}
        <Pressable
          onPress={() => router.push(`/match/${featuredMatch.id}`)}
          style={[styles.featuredCard, { borderColor: colors.borderAccent }]}>
          <Image
            source={APP_IMAGES.sportsArena}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(8,11,24,0.2)', 'rgba(8,11,24,0.65)', '#080B18']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.featuredTop}>
            <View style={[styles.liveBadge, { backgroundColor: colors.live }]}>
              <Text style={styles.liveBadgeText}>{featuredMatch.minuteOrTime}</Text>
            </View>
            <Text style={styles.featuredComp}>{featuredMatch.competition}</Text>
          </View>
          <View style={styles.featuredBottom}>
            <Text style={styles.featuredTeams}>
              {featuredMatch.homeTeam.name} {featuredMatch.homeScore} - {featuredMatch.awayScore}{' '}
              {featuredMatch.awayTeam.name}
            </Text>
            <View style={styles.featuredActions}>
              <GradientButton
                title="Watch Live Stream"
                compact
                onPress={() =>
                  router.push({
                    pathname: '/player',
                    params: {
                      type: 'channel',
                      id: featuredMatch.licensedChannelId ?? 'ch_somsport_1',
                    },
                  })
                }
              />
              <GradientButton
                title="Match Center"
                variant="secondary"
                compact
                onPress={() => router.push(`/match/${featuredMatch.id}`)}
              />
            </View>
          </View>
        </Pressable>

        {/* Status Filter Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.statusRow}>
          {MATCH_FILTERS.map((st) => {
            const active = statusFilter === st;
            return (
              <Pressable
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: active ? 'rgba(124, 58, 237, 0.22)' : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.statusChipText,
                    { color: active ? colors.primaryLight : colors.textSecondary },
                  ]}>
                  {st}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <SectionHeader title={`${selectedSport} Matches`} />

        <View style={styles.matchesList}>
          {matches.length === 0 ? (
            <EmptyState
              iconName="trophy-outline"
              title="No Matches Scheduled"
              description={`No ${statusFilter.toLowerCase()} matches found for ${selectedSport}.`}
              actionLabel="Show All Statuses"
              onActionPress={() => setStatusFilter('All')}
            />
          ) : (
            matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                hasReminder={reminderMatchIds.includes(match.id)}
                onToggleReminder={() => toggleMatchReminder(match.id)}
                onPress={() => router.push(`/match/${match.id}`)}
              />
            ))
          )}
        </View>

        {/* Sports Highlights */}
        <SectionHeader title="Match Highlights" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hlRow}>
          {MOCK_HIGHLIGHTS.map((clip) => (
            <Pressable
              key={clip.id}
              onPress={() =>
                router.push({ pathname: '/player', params: { type: 'highlight', id: clip.id } })
              }
              style={[
                styles.hlCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.hlThumb}>
                <Image source={clip.thumbnail} style={StyleSheet.absoluteFill} contentFit="cover" />
                <View style={styles.hlPlay}>
                  <Ionicons name="play" size={16} color="#FFFFFF" />
                </View>
                <View style={styles.hlTime}>
                  <Text style={styles.hlTimeText}>{clip.durationLabel}</Text>
                </View>
              </View>
              <View style={styles.hlInfo}>
                <Text style={[styles.hlTitle, { color: colors.text }]} numberOfLines={2}>
                  {clip.title}
                </Text>
                <Text style={[styles.hlMeta, { color: colors.textSecondary }]}>
                  {clip.competition}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* Licensing Notice */}
        <View
          style={[
            styles.noticeBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primaryLight} />
          <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
            Live scores & statistics are separated from broadcast rights. Video playback is strictly
            routed through licensed streaming channels and requires an internet connection.
          </Text>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sportTabsRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  sportPill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  sportPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  scrollBody: {
    paddingBottom: 28,
  },
  featuredCard: {
    margin: 16,
    height: 204,
    borderRadius: RADII.xl,
    overflow: 'hidden',
    borderWidth: 1,
    justifyContent: 'space-between',
    padding: 16,
  },
  featuredTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  featuredComp: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
  },
  featuredBottom: {
    gap: 10,
  },
  featuredTeams: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  featuredActions: {
    flexDirection: 'row',
    gap: 10,
  },
  statusRow: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  statusChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  matchesList: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 22,
  },
  hlRow: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 20,
  },
  hlCard: {
    width: 228,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hlThumb: {
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hlPlay: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(124, 58, 237, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hlTime: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: 'rgba(8, 11, 24, 0.85)',
  },
  hlTimeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  hlInfo: {
    padding: 10,
    gap: 4,
  },
  hlTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  hlMeta: {
    fontSize: 11,
  },
  noticeBox: {
    marginHorizontal: 16,
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
