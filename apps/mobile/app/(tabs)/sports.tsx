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
import { TeamCrest } from '@/src/components/TeamCrest';
import { APP_IMAGES } from '@/src/data/assets';
import { ENRICHED_FOOTBALL_MATCHES, FOOTBALL_TEAMS } from '@/src/data/footballTeams';
import { MOCK_HIGHLIGHTS, MOCK_MATCHES } from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { SportType } from '@/src/types/domain';

const SPORT_TABS: SportType[] = ['Football', 'Basketball', 'Tennis', 'Other'];
const MATCH_FILTERS = ['All', 'Live', 'Upcoming', 'Finished'] as const;
const CLUB_FILTERS = ['All Clubs', 'Europe & World', 'Somalia Regions'] as const;

export default function SportsScreen() {
  const router = useRouter();
  const { liveChannels, reminderMatchIds, toggleMatchReminder } = useApp();
  const { colors } = useAppTheme();

  const [selectedSport, setSelectedSport] = useState<SportType>('Football');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [clubRegion, setClubRegion] = useState<string>('All Clubs');

  const allMatches = useMemo(() => {
    const nonFootball = MOCK_MATCHES.filter((m) => m.sport !== 'Football');
    return [...ENRICHED_FOOTBALL_MATCHES, ...nonFootball];
  }, []);

  const featuredMatch = ENRICHED_FOOTBALL_MATCHES[0];
  const sportsChannel =
    liveChannels.find((c) => c.category === 'Sports') ?? liveChannels[0];

  const matches = useMemo(() => {
    return allMatches.filter((m) => {
      const sportOk = m.sport === selectedSport;
      const statusOk =
        statusFilter === 'All' || m.status === statusFilter.toUpperCase();
      return sportOk && statusOk;
    });
  }, [allMatches, selectedSport, statusFilter]);

  const filteredClubs = useMemo(() => {
    if (clubRegion === 'All Clubs') return FOOTBALL_TEAMS;
    return FOOTBALL_TEAMS.filter((c) => c.regionGroup === clubRegion);
  }, [clubRegion]);

  return (
    <ScreenWrapper edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Football & Sports</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Live Matches • Team Lineups • Club Records & Form
          </Text>
        </View>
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
        {/* Featured Live Matchday Hero */}
        <Pressable
          onPress={() => router.push(`/match/${featuredMatch.id}`)}
          style={[styles.featuredCard, { borderColor: colors.borderAccent }]}>
          <Image
            source={APP_IMAGES.sportsArena}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(8,11,24,0.22)', 'rgba(8,11,24,0.72)', '#080B18']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.featuredTop}>
            <View style={[styles.liveBadge, { backgroundColor: colors.live }]}>
              <Text style={styles.liveBadgeText}>{featuredMatch.minuteOrTime}</Text>
            </View>
            <Text style={styles.featuredComp}>{featuredMatch.competition}</Text>
          </View>
          <View style={styles.featuredBottom}>
            <View style={styles.featuredScoreRow}>
              <TeamCrest
                shortName={featuredMatch.homeTeam.shortName}
                primaryColor={featuredMatch.homeTeam.primaryColor}
                secondaryColor={featuredMatch.homeTeam.secondaryColor}
                size={34}
              />
              <Text style={styles.featuredTeams} numberOfLines={1}>
                {featuredMatch.homeTeam.shortName} {featuredMatch.homeScore} -{' '}
                {featuredMatch.awayScore} {featuredMatch.awayTeam.shortName}
              </Text>
              <TeamCrest
                shortName={featuredMatch.awayTeam.shortName}
                primaryColor={featuredMatch.awayTeam.primaryColor}
                secondaryColor={featuredMatch.awayTeam.secondaryColor}
                size={34}
              />
            </View>
            <View style={styles.featuredActions}>
              <GradientButton
                title="Watch Live"
                compact
                style={{ flex: 1 }}
                onPress={() =>
                  sportsChannel
                    ? router.push({
                        pathname: '/player',
                        params: {
                          type: 'channel',
                          id: sportsChannel.id,
                          title: sportsChannel.name,
                          subtitle: `${featuredMatch.homeTeam.name} vs ${featuredMatch.awayTeam.name}`,
                          streamUrl: sportsChannel.streamUrl,
                        },
                      })
                    : router.push('/(tabs)/live')
                }
              />
              <GradientButton
                title="Lineups & Stats"
                variant="secondary"
                compact
                style={{ flex: 1 }}
                onPress={() => router.push(`/match/${featuredMatch.id}`)}
              />
            </View>
          </View>
        </Pressable>

        {/* Football Clubs & Squads Directory */}
        {selectedSport === 'Football' && (
          <>
            <SectionHeader
              title="Clubs, Lineups & W/L Records"
              badgeText={`${filteredClubs.length}`}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.statusRow}>
              {CLUB_FILTERS.map((region) => {
                const active = clubRegion === region;
                return (
                  <Pressable
                    key={region}
                    onPress={() => setClubRegion(region)}
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: active
                          ? 'rgba(124, 58, 237, 0.22)'
                          : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.statusChipText,
                        { color: active ? colors.primaryLight : colors.textSecondary },
                      ]}>
                      {region}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.clubsRail}>
              {filteredClubs.map((club) => {
                const st = club.seasonStats;
                return (
                  <Pressable
                    key={club.id}
                    onPress={() => router.push(`/team/${club.id}` as any)}
                    style={({ pressed }) => [
                      styles.clubTile,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      pressed && { opacity: 0.9 },
                    ]}>
                    <View style={styles.clubTileTop}>
                      <TeamCrest
                        shortName={club.shortName}
                        primaryColor={club.primaryColor}
                        secondaryColor={club.secondaryColor}
                        size={40}
                      />
                      <View style={styles.clubFormationTag}>
                        <Text style={styles.clubFormationText}>
                          {club.formation ?? '4-3-3'}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.clubTileName, { color: colors.text }]} numberOfLines={1}>
                      {club.name}
                    </Text>
                    <Text
                      style={[styles.clubTileLeague, { color: colors.textSecondary }]}
                      numberOfLines={1}>
                      {club.league}
                    </Text>
                    {st ? (
                      <Text style={styles.clubRecordLine}>
                        <Text style={{ color: '#4ADE80' }}>{st.wins}W</Text>
                        {' • '}
                        <Text style={{ color: '#FBBF24' }}>{st.draws}D</Text>
                        {' • '}
                        <Text style={{ color: '#F87171' }}>{st.losses}L</Text>
                      </Text>
                    ) : null}
                    <View style={styles.clubFormStrip}>
                      {(club.form ?? []).map((f, idx) => (
                        <View
                          key={idx}
                          style={[
                            styles.formMiniDot,
                            {
                              backgroundColor:
                                f === 'W' ? '#22C55E' : f === 'D' ? '#F59E0B' : '#EF4444',
                            },
                          ]}>
                          <Text style={styles.formMiniChar}>{f}</Text>
                        </View>
                      ))}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}

        {/* Matches Filter Chips */}
        <SectionHeader title={`${selectedSport} Fixtures & Scores`} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.statusRow}>
          {MATCH_FILTERS.map((filter) => {
            const active = statusFilter === filter;
            return (
              <Pressable
                key={filter}
                onPress={() => setStatusFilter(filter)}
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: active
                      ? 'rgba(124, 58, 237, 0.22)'
                      : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.statusChipText,
                    { color: active ? colors.primaryLight : colors.textSecondary },
                  ]}>
                  {filter}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Matches List */}
        <View style={styles.matchesList}>
          {matches.length === 0 ? (
            <EmptyState
              iconName="football-outline"
              title="No Matches Found"
              description={`There are no ${statusFilter.toLowerCase()} ${selectedSport.toLowerCase()} fixtures right now.`}
              actionLabel="Show All"
              onActionPress={() => setStatusFilter('All')}
            />
          ) : (
            matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                hasReminder={reminderMatchIds.includes(match.id)}
                onPress={() => router.push(`/match/${match.id}`)}
                onToggleReminder={() => toggleMatchReminder(match.id)}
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
            Live scores, starting XIs, and club stats are separated from broadcast rights. Live
            video playback streams strictly through configured Live TV channels over the internet.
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
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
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
    height: 214,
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
    gap: 12,
  },
  featuredScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  featuredTeams: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    flex: 1,
    textAlign: 'center',
  },
  featuredActions: {
    flexDirection: 'row',
    gap: 10,
  },
  statusRow: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  statusChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  clubsRail: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 22,
  },
  clubTile: {
    width: 158,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  clubTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clubFormationTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
  },
  clubFormationText: {
    color: '#86EFAC',
    fontSize: 10,
    fontWeight: '800',
  },
  clubTileName: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  clubTileLeague: {
    fontSize: 10.5,
  },
  clubRecordLine: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  clubFormStrip: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  formMiniDot: {
    width: 19,
    height: 19,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formMiniChar: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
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
    alignItems: 'center',
    gap: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
  },
});
