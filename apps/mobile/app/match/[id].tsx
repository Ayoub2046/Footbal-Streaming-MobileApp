import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/src/components/EmptyState';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { TacticalPitch } from '@/src/components/TacticalPitch';
import { TeamCrest } from '@/src/components/TeamCrest';
import { ENRICHED_FOOTBALL_MATCHES, getTeamById } from '@/src/data/footballTeams';
import { MOCK_MATCHES } from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { TeamInfo } from '@/src/types/domain';

type MatchCenterTab = 'overview' | 'lineups' | 'form' | 'h2h';

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { liveChannels, reminderMatchIds, toggleMatchReminder, isFavorite, toggleFavorite } =
    useApp();
  const { colors } = useAppTheme();

  const match = useMemo(() => {
    const rich = ENRICHED_FOOTBALL_MATCHES.find((m) => m.id === id);
    if (rich) return rich;
    return MOCK_MATCHES.find((m) => m.id === id);
  }, [id]);

  const [activeTab, setActiveTab] = useState<MatchCenterTab>('overview');
  const [lineupSide, setLineupSide] = useState<'home' | 'away'>('home');

  if (!match) {
    return (
      <ScreenWrapper>
        <EmptyState
          iconName="football-outline"
          title="Match Not Found"
          description="Could not locate this fixture."
          actionLabel="Back to Sports"
          onActionPress={() => router.replace('/(tabs)/sports')}
        />
      </ScreenWrapper>
    );
  }

  const homeTeamFull: TeamInfo = getTeamById(match.homeTeam.id) ?? match.homeTeam;
  const awayTeamFull: TeamInfo = getTeamById(match.awayTeam.id) ?? match.awayTeam;
  const hasReminder = reminderMatchIds.includes(match.id);
  const homeFav = isFavorite('team', homeTeamFull.id);
  const awayFav = isFavorite('team', awayTeamFull.id);
  const licensedChannel =
    liveChannels.find((c) => c.category === 'Sports') ?? liveChannels[0];

  const selectedLineupTeam = lineupSide === 'home' ? homeTeamFull : awayTeamFull;
  const selectedXI = selectedLineupTeam.startingXI ?? [];
  const selectedBench = selectedLineupTeam.substitutes ?? [];

  const openClub = (teamId: string) => {
    if (getTeamById(teamId)) {
      router.push(`/team/${teamId}` as any);
    }
  };

  return (
    <ScreenWrapper edges={['bottom']} withAmbientGlow={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Match Hero Scoreboard */}
        <View style={styles.heroWrap}>
          <Image source={match.backdrop} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={['rgba(8,11,24,0.52)', 'rgba(8,11,24,0.78)', colors.background]}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView edges={['top']} style={styles.topRow}>
            <Pressable onPress={() => router.back()} style={styles.roundBtn}>
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </Pressable>
            <View style={styles.compBadge}>
              <Text style={styles.compBadgeText} numberOfLines={1}>
                {match.competition}
              </Text>
            </View>
            <Pressable
              onPress={() => toggleMatchReminder(match.id)}
              style={styles.roundBtn}>
              <Ionicons
                name={hasReminder ? 'notifications' : 'notifications-outline'}
                size={20}
                color={hasReminder ? colors.primaryLight : '#FFFFFF'}
              />
            </Pressable>
          </SafeAreaView>

          <View style={styles.scoreBoard}>
            <Text style={styles.venueText}>{match.venue}</Text>

            <View style={styles.teamsScoreRow}>
              <Pressable
                style={styles.teamCol}
                onPress={() => openClub(homeTeamFull.id)}>
                <TeamCrest
                  shortName={homeTeamFull.shortName}
                  primaryColor={homeTeamFull.primaryColor}
                  secondaryColor={homeTeamFull.secondaryColor}
                  size={58}
                />
                <Text style={styles.teamTitle} numberOfLines={2}>
                  {homeTeamFull.name}
                </Text>
                <Pressable
                  onPress={() => toggleFavorite('team', homeTeamFull.id)}
                  style={styles.followChip}>
                  <Ionicons
                    name={homeFav ? 'heart' : 'heart-outline'}
                    size={12}
                    color={homeFav ? colors.primaryLight : '#D1D5DB'}
                  />
                  <Text style={styles.followChipText}>
                    {homeFav ? 'Following' : 'Follow'}
                  </Text>
                </Pressable>
              </Pressable>

              <View style={styles.scoreMid}>
                <Text style={styles.bigScore}>
                  {match.status === 'UPCOMING'
                    ? 'VS'
                    : `${match.homeScore ?? 0} - ${match.awayScore ?? 0}`}
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor:
                        match.status === 'LIVE' ? colors.live : 'rgba(255,255,255,0.16)',
                    },
                  ]}>
                  <Text style={styles.statusText}>{match.minuteOrTime}</Text>
                </View>
                <Text style={styles.tapClubHint}>Tap crest for club</Text>
              </View>

              <Pressable
                style={styles.teamCol}
                onPress={() => openClub(awayTeamFull.id)}>
                <TeamCrest
                  shortName={awayTeamFull.shortName}
                  primaryColor={awayTeamFull.primaryColor}
                  secondaryColor={awayTeamFull.secondaryColor}
                  size={58}
                />
                <Text style={styles.teamTitle} numberOfLines={2}>
                  {awayTeamFull.name}
                </Text>
                <Pressable
                  onPress={() => toggleFavorite('team', awayTeamFull.id)}
                  style={styles.followChip}>
                  <Ionicons
                    name={awayFav ? 'heart' : 'heart-outline'}
                    size={12}
                    color={awayFav ? colors.primaryLight : '#D1D5DB'}
                  />
                  <Text style={styles.followChipText}>
                    {awayFav ? 'Following' : 'Follow'}
                  </Text>
                </Pressable>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {/* Live Stream Action Button */}
          {match.hasLicensedVideoBroadcast && licensedChannel ? (
            <GradientButton
              title={`Watch Live on ${licensedChannel.name}`}
              iconLeft={<Ionicons name="play-circle" size={19} color="#FFFFFF" />}
              onPress={() =>
                router.push({
                  pathname: '/player',
                  params: {
                    type: 'channel',
                    id: licensedChannel.id,
                    title: licensedChannel.name,
                    subtitle: `${homeTeamFull.name} vs ${awayTeamFull.name}`,
                    streamUrl: licensedChannel.streamUrl,
                  },
                })
              }
            />
          ) : (
            <View
              style={[
                styles.noStreamCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Ionicons name="information-circle-outline" size={20} color={colors.primaryLight} />
              <Text style={[styles.noStreamText, { color: colors.textSecondary }]}>
                Live scores & match center only. Video stream becomes available when a licensed
                channel broadcast is active.
              </Text>
            </View>
          )}

          {/* Match Center Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsRow}>
            {(
              [
                { key: 'overview', label: 'Stats & Events', icon: 'stats-chart-outline' },
                { key: 'lineups', label: 'Lineups (XI)', icon: 'people-outline' },
                { key: 'form', label: 'Last Games & W/L', icon: 'trophy-outline' },
                { key: 'h2h', label: 'Head to Head', icon: 'git-compare-outline' },
              ] as const
            ).map((t) => {
              const active = activeTab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setActiveTab(t.key)}
                  style={[
                    styles.tabPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Ionicons
                    name={t.icon}
                    size={14}
                    color={active ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.tabPillText,
                      { color: active ? '#FFFFFF' : colors.textSecondary },
                    ]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* TAB 1: OVERVIEW (EVENTS + STATS) */}
          {activeTab === 'overview' && (
            <>
              {match.events && match.events.length > 0 ? (
                <View
                  style={[
                    styles.statsCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Match Events Timeline
                  </Text>
                  {match.events.map((ev) => {
                    const isHome = ev.team === 'home';
                    const iconName: keyof typeof Ionicons.glyphMap =
                      ev.type === 'goal'
                        ? 'football'
                        : ev.type === 'sub'
                        ? 'swap-horizontal'
                        : 'square';
                    const iconColor =
                      ev.type === 'goal'
                        ? '#22C55E'
                        : ev.type === 'yellow'
                        ? '#FACC15'
                        : ev.type === 'red'
                        ? '#EF4444'
                        : '#60A5FA';

                    return (
                      <View
                        key={ev.id}
                        style={[
                          styles.eventRow,
                          { borderBottomColor: colors.border },
                        ]}>
                        <View style={styles.eventMinPill}>
                          <Text style={styles.eventMinText}>{ev.minute}</Text>
                        </View>
                        <Ionicons name={iconName} size={16} color={iconColor} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.eventPlayer, { color: colors.text }]}>
                            {ev.playerName}{' '}
                            <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                              ({isHome ? homeTeamFull.shortName : awayTeamFull.shortName})
                            </Text>
                          </Text>
                          {ev.assistOrDetail ? (
                            <Text style={[styles.eventSub, { color: colors.textSecondary }]}>
                              {ev.assistOrDetail}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {match.stats ? (
                <View
                  style={[
                    styles.statsCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Live Match Statistics
                  </Text>
                  <StatBar
                    label="Possession"
                    left={`${match.stats.possessionHome}%`}
                    right={`${match.stats.possessionAway}%`}
                    ratio={match.stats.possessionHome / 100}
                  />
                  <StatBar
                    label="Total Shots"
                    left={`${match.stats.shotsHome}`}
                    right={`${match.stats.shotsAway}`}
                    ratio={
                      match.stats.shotsHome /
                      Math.max(1, match.stats.shotsHome + match.stats.shotsAway)
                    }
                  />
                  <StatBar
                    label="Shots on Target"
                    left={`${match.stats.shotsOnTargetHome}`}
                    right={`${match.stats.shotsOnTargetAway}`}
                    ratio={
                      match.stats.shotsOnTargetHome /
                      Math.max(
                        1,
                        match.stats.shotsOnTargetHome + match.stats.shotsOnTargetAway
                      )
                    }
                  />
                  {match.stats.cornersHome !== undefined &&
                  match.stats.cornersAway !== undefined ? (
                    <StatBar
                      label="Corners"
                      left={`${match.stats.cornersHome}`}
                      right={`${match.stats.cornersAway}`}
                      ratio={
                        match.stats.cornersHome /
                        Math.max(1, match.stats.cornersHome + match.stats.cornersAway)
                      }
                    />
                  ) : null}
                  {match.stats.passAccuracyHome !== undefined &&
                  match.stats.passAccuracyAway !== undefined ? (
                    <StatBar
                      label="Pass Accuracy"
                      left={`${match.stats.passAccuracyHome}%`}
                      right={`${match.stats.passAccuracyAway}%`}
                      ratio={
                        match.stats.passAccuracyHome /
                        Math.max(
                          1,
                          match.stats.passAccuracyHome + match.stats.passAccuracyAway
                        )
                      }
                    />
                  ) : null}
                  {match.stats.foulsHome !== undefined && match.stats.foulsAway !== undefined ? (
                    <StatBar
                      label="Fouls"
                      left={`${match.stats.foulsHome}`}
                      right={`${match.stats.foulsAway}`}
                      ratio={
                        match.stats.foulsHome /
                        Math.max(1, match.stats.foulsHome + match.stats.foulsAway)
                      }
                    />
                  ) : null}
                </View>
              ) : (
                <View
                  style={[
                    styles.statsCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Pre-Match Preview
                  </Text>
                  <Text style={[styles.eventSub, { color: colors.textSecondary }]}>
                    Kickoff is scheduled for {match.dateLabel} at {match.minuteOrTime}. Switch to
                    Lineups (XI) or Last Games & W/L tabs to inspect both squads before kickoff!
                  </Text>
                </View>
              )}
            </>
          )}

          {/* TAB 2: LINEUPS & TACTICAL PITCH */}
          {activeTab === 'lineups' && (
            <>
              <View style={styles.sideToggleRow}>
                <Pressable
                  onPress={() => setLineupSide('home')}
                  style={[
                    styles.sideToggleBtn,
                    {
                      backgroundColor:
                        lineupSide === 'home' ? colors.primary : colors.surface,
                      borderColor:
                        lineupSide === 'home' ? colors.primary : colors.border,
                    },
                  ]}>
                  <TeamCrest
                    shortName={homeTeamFull.shortName}
                    primaryColor={homeTeamFull.primaryColor}
                    secondaryColor={homeTeamFull.secondaryColor}
                    size={22}
                  />
                  <Text style={styles.sideToggleText} numberOfLines={1}>
                    {homeTeamFull.name}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setLineupSide('away')}
                  style={[
                    styles.sideToggleBtn,
                    {
                      backgroundColor:
                        lineupSide === 'away' ? colors.primary : colors.surface,
                      borderColor:
                        lineupSide === 'away' ? colors.primary : colors.border,
                    },
                  ]}>
                  <TeamCrest
                    shortName={awayTeamFull.shortName}
                    primaryColor={awayTeamFull.primaryColor}
                    secondaryColor={awayTeamFull.secondaryColor}
                    size={22}
                  />
                  <Text style={styles.sideToggleText} numberOfLines={1}>
                    {awayTeamFull.name}
                  </Text>
                </Pressable>
              </View>

              {selectedXI.length > 0 ? (
                <>
                  <TacticalPitch
                    teamName={selectedLineupTeam.name}
                    formation={selectedLineupTeam.formation ?? '4-3-3'}
                    primaryColor={selectedLineupTeam.primaryColor}
                    secondaryColor={selectedLineupTeam.secondaryColor}
                    players={selectedXI}
                    manager={selectedLineupTeam.manager}
                  />

                  <View
                    style={[
                      styles.statsCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.sectionTitle, { color: colors.text }]}>
                        Starting XI & Bench
                      </Text>
                      <Pressable onPress={() => openClub(selectedLineupTeam.id)}>
                        <Text style={[styles.viewClubLink, { color: colors.primaryLight }]}>
                          Full Club Info →
                        </Text>
                      </Pressable>
                    </View>

                    {selectedXI.map((p) => (
                      <View
                        key={p.id}
                        style={[styles.lineupRow, { borderBottomColor: colors.border }]}>
                        <View
                          style={[
                            styles.jerseyMini,
                            { backgroundColor: selectedLineupTeam.primaryColor },
                          ]}>
                          <Text style={styles.jerseyMiniNum}>{p.number}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.lineupPlayerName, { color: colors.text }]}>
                            {p.name} {p.isCaptain ? '(C)' : ''}
                          </Text>
                          <Text style={[styles.lineupMeta, { color: colors.textSecondary }]}>
                            {p.position} • {p.nationality}
                          </Text>
                        </View>
                        <Text style={[styles.lineupRating, { color: '#4ADE80' }]}>
                          {p.rating.toFixed(1)}
                        </Text>
                      </View>
                    ))}

                    {selectedBench.length > 0 ? (
                      <>
                        <Text
                          style={[
                            styles.benchHeading,
                            { color: colors.textSecondary },
                          ]}>
                          SUBSTITUTES BENCH
                        </Text>
                        {selectedBench.map((p) => (
                          <View
                            key={p.id}
                            style={[styles.lineupRow, { borderBottomColor: colors.border }]}>
                            <View
                              style={[
                                styles.jerseyMini,
                                { backgroundColor: colors.backgroundSecondary },
                              ]}>
                              <Text style={styles.jerseyMiniNum}>{p.number}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.lineupPlayerName, { color: colors.text }]}>
                                {p.name}
                              </Text>
                              <Text style={[styles.lineupMeta, { color: colors.textSecondary }]}>
                                {p.position} • {p.nationality}
                              </Text>
                            </View>
                            <Text style={[styles.lineupRating, { color: '#93C5FD' }]}>
                              {p.rating.toFixed(1)}
                            </Text>
                          </View>
                        ))}
                      </>
                    ) : null}
                  </View>
                </>
              ) : (
                <View
                  style={[
                    styles.statsCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.eventSub, { color: colors.textSecondary }]}>
                    Starting lineup will be published 60 minutes before kickoff.
                  </Text>
                </View>
              )}
            </>
          )}

          {/* TAB 3: BOTH TEAMS' LAST GAMES & WINS/LOSSES */}
          {activeTab === 'form' && (
            <>
              {[homeTeamFull, awayTeamFull].map((teamItem) => {
                const rec = teamItem.seasonStats;
                return (
                  <View
                    key={teamItem.id}
                    style={[
                      styles.statsCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <Pressable
                      onPress={() => openClub(teamItem.id)}
                      style={styles.teamFormHeader}>
                      <View style={styles.teamFormLeft}>
                        <TeamCrest
                          shortName={teamItem.shortName}
                          primaryColor={teamItem.primaryColor}
                          secondaryColor={teamItem.secondaryColor}
                          size={32}
                        />
                        <View>
                          <Text style={[styles.sectionTitle, { color: colors.text }]}>
                            {teamItem.name}
                          </Text>
                          {rec ? (
                            <Text style={[styles.eventSub, { color: colors.textSecondary }]}>
                              {rec.wins}W • {rec.draws}D • {rec.losses}L ({rec.points} pts)
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      <View style={styles.formRow}>
                        {(teamItem.form ?? []).map((f, i) => (
                          <FormPill key={i} result={f} />
                        ))}
                      </View>
                    </Pressable>

                    {(teamItem.recentMatches ?? []).map((g) => {
                      const resColor =
                        g.result === 'W'
                          ? '#22C55E'
                          : g.result === 'D'
                          ? '#F59E0B'
                          : '#EF4444';
                      const resText =
                        g.result === 'W' ? 'WIN' : g.result === 'D' ? 'DRAW' : 'LOSS';
                      return (
                        <View
                          key={g.id}
                          style={[
                            styles.recentMiniRow,
                            {
                              backgroundColor: colors.backgroundSecondary,
                              borderColor: colors.border,
                            },
                          ]}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.recentComp, { color: colors.textMuted }]}>
                              {g.competition} • {g.date}
                            </Text>
                            <Text style={[styles.recentTeams, { color: colors.text }]}>
                              {g.isHome ? 'vs' : '@'} {g.opponentName}
                            </Text>
                          </View>
                          <Text style={[styles.recentScore, { color: colors.text }]}>
                            {g.goalsFor} - {g.goalsAgainst}
                          </Text>
                          <View
                            style={[
                              styles.recentResBadge,
                              { backgroundColor: `${resColor}24` },
                            ]}>
                            <Text style={[styles.recentResText, { color: resColor }]}>
                              {resText}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })}
            </>
          )}

          {/* TAB 4: HEAD TO HEAD */}
          {activeTab === 'h2h' && (
            <View
              style={[
                styles.statsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Head-to-Head Record
              </Text>
              {match.headToHead ? (
                <>
                  <View style={styles.h2hGrid}>
                    <View style={styles.h2hBox}>
                      <Text style={[styles.h2hVal, { color: '#22C55E' }]}>
                        {match.headToHead.homeWins}
                      </Text>
                      <Text style={[styles.h2hLbl, { color: colors.textSecondary }]}>
                        {homeTeamFull.shortName} Wins
                      </Text>
                    </View>
                    <View style={styles.h2hBox}>
                      <Text style={[styles.h2hVal, { color: '#F59E0B' }]}>
                        {match.headToHead.draws}
                      </Text>
                      <Text style={[styles.h2hLbl, { color: colors.textSecondary }]}>
                        Draws
                      </Text>
                    </View>
                    <View style={styles.h2hBox}>
                      <Text style={[styles.h2hVal, { color: '#38BDF8' }]}>
                        {match.headToHead.awayWins}
                      </Text>
                      <Text style={[styles.h2hLbl, { color: colors.textSecondary }]}>
                        {awayTeamFull.shortName} Wins
                      </Text>
                    </View>
                  </View>

                  {match.headToHead.lastMeetings.map((mt, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.recentMiniRow,
                        {
                          backgroundColor: colors.backgroundSecondary,
                          borderColor: colors.border,
                        },
                      ]}>
                      <Text style={[styles.recentComp, { color: colors.textSecondary }]}>
                        {mt.date} • {mt.competition}
                      </Text>
                      <Text style={[styles.recentScore, { color: colors.text }]}>
                        {mt.homeShort} {mt.homeScore} - {mt.awayScore} {mt.awayShort}
                      </Text>
                    </View>
                  ))}
                </>
              ) : (
                <Text style={[styles.eventSub, { color: colors.textSecondary }]}>
                  First competitive meeting between these two clubs this season.
                </Text>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

function StatBar({
  label,
  left,
  right,
  ratio,
}: {
  label: string;
  left: string;
  right: string;
  ratio: number;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.statItem}>
      <View style={styles.statLabels}>
        <Text style={[styles.statVal, { color: colors.text }]}>{left}</Text>
        <Text style={[styles.statName, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[styles.statVal, { color: colors.text }]}>{right}</Text>
      </View>
      <View style={styles.statTrack}>
        <View
          style={[
            styles.statLeftFill,
            {
              width: `${Math.max(5, Math.min(95, Math.round(ratio * 100)))}%`,
              backgroundColor: colors.primary,
            },
          ]}
        />
      </View>
    </View>
  );
}

function FormPill({ result }: { result: string }) {
  const bg = result === 'W' ? '#22C55E' : result === 'D' ? '#F59E0B' : '#EF4444';
  return (
    <View style={[styles.formBadge, { backgroundColor: bg }]}>
      <Text style={styles.formText}>{result}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 32 },
  heroWrap: {
    height: 300,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(8, 11, 24, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compBadge: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 11, 24, 0.58)',
  },
  compBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  scoreBoard: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 10,
  },
  venueText: {
    color: '#D1D5DB',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  teamsScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  teamCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  teamTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  followChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  followChipText: {
    color: '#E5E7EB',
    fontSize: 10,
    fontWeight: '600',
  },
  scoreMid: {
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 5,
  },
  bigScore: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  tapClubHint: {
    color: '#9CA3AF',
    fontSize: 9.5,
    fontWeight: '600',
  },
  body: {
    paddingHorizontal: 16,
    gap: 14,
  },
  noStreamCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  noStreamText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  tabsRow: {
    gap: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statsCard: {
    padding: 16,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eventMinPill: {
    width: 36,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(124, 58, 237, 0.2)',
    alignItems: 'center',
  },
  eventMinText: {
    color: '#C4B5FD',
    fontSize: 11,
    fontWeight: '800',
  },
  eventPlayer: {
    fontSize: 13,
    fontWeight: '700',
  },
  eventSub: {
    fontSize: 11,
    lineHeight: 16,
  },
  statItem: {
    gap: 6,
  },
  statLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statVal: {
    fontSize: 13,
    fontWeight: '800',
  },
  statName: {
    fontSize: 12,
    fontWeight: '600',
  },
  statTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(56, 189, 248, 0.35)',
    overflow: 'hidden',
  },
  statLeftFill: {
    height: '100%',
    borderRadius: 99,
  },
  sideToggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sideToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  sideToggleText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  viewClubLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  lineupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  jerseyMini: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jerseyMiniNum: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  lineupPlayerName: {
    fontSize: 13,
    fontWeight: '700',
  },
  lineupMeta: {
    fontSize: 11,
  },
  lineupRating: {
    fontSize: 12,
    fontWeight: '900',
  },
  benchHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 6,
  },
  teamFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  teamFormLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  formRow: {
    flexDirection: 'row',
    gap: 4,
  },
  formBadge: {
    width: 21,
    height: 21,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  recentMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 8,
  },
  recentComp: {
    fontSize: 10,
    fontWeight: '600',
  },
  recentTeams: {
    fontSize: 12,
    fontWeight: '700',
  },
  recentScore: {
    fontSize: 13,
    fontWeight: '900',
  },
  recentResBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  recentResText: {
    fontSize: 9.5,
    fontWeight: '900',
  },
  h2hGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  h2hBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
    gap: 3,
  },
  h2hVal: {
    fontSize: 22,
    fontWeight: '900',
  },
  h2hLbl: {
    fontSize: 10,
    fontWeight: '700',
  },
});
