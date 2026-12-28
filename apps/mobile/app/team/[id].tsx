import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/src/components/EmptyState';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { TacticalPitch } from '@/src/components/TacticalPitch';
import { TeamCrest } from '@/src/components/TeamCrest';
import { ENRICHED_FOOTBALL_MATCHES, getTeamById } from '@/src/data/footballTeams';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { LineupPlayer, TeamRecentMatch } from '@/src/types/domain';

type TeamTab = 'overview' | 'lineup' | 'games' | 'stats';

export default function TeamDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useApp();
  const { colors } = useAppTheme();

  const team = getTeamById(id);
  const [activeTab, setActiveTab] = useState<TeamTab>('overview');

  const relatedMatches = useMemo(() => {
    if (!team) return [];
    return ENRICHED_FOOTBALL_MATCHES.filter(
      (m) => m.homeTeam.id === team.id || m.awayTeam.id === team.id
    );
  }, [team]);

  if (!team) {
    return (
      <ScreenWrapper>
        <EmptyState
          iconName="shield-outline"
          title="Club Not Found"
          description="Could not locate this football team."
          actionLabel="Back to Sports"
          onActionPress={() => router.replace('/(tabs)/sports')}
        />
      </ScreenWrapper>
    );
  }

  const followed = isFavorite('team', team.id);
  const stats = team.seasonStats ?? {
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    cleanSheets: 0,
    points: 0,
    leagueRank: 1,
  };
  const gd = stats.goalsFor - stats.goalsAgainst;
  const winPct = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
  const drawPct = stats.played > 0 ? Math.round((stats.draws / stats.played) * 100) : 0;
  const lossPct = Math.max(0, 100 - winPct - drawPct);

  const startingXI = team.startingXI ?? [];
  const substitutes = team.substitutes ?? [];
  const recentMatches = team.recentMatches ?? [];

  return (
    <ScreenWrapper edges={['bottom']} withAmbientGlow={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Club Hero Header */}
        <LinearGradient
          colors={[`${team.primaryColor}CC`, 'rgba(17, 22, 42, 0.94)', colors.background]}
          style={styles.heroHeader}>
          <SafeAreaView edges={['top']} style={styles.topBar}>
            <Pressable onPress={() => router.back()} style={styles.roundBtn}>
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => toggleFavorite('team', team.id)}
              style={[
                styles.followBtn,
                followed && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}>
              <Ionicons
                name={followed ? 'heart' : 'heart-outline'}
                size={15}
                color="#FFFFFF"
              />
              <Text style={styles.followBtnText}>
                {followed ? 'Following' : 'Follow Club'}
              </Text>
            </Pressable>
          </SafeAreaView>

          <View style={styles.clubHeroCenter}>
            <View style={styles.crestGlow}>
              <TeamCrest
                shortName={team.shortName}
                primaryColor={team.primaryColor}
                secondaryColor={team.secondaryColor}
                size={76}
              />
            </View>
            <Text style={styles.clubName}>{team.name}</Text>
            <Text style={styles.clubLeague}>
              {team.league} • {team.country}
            </Text>

            <View style={styles.metaChipsRow}>
              <View style={styles.metaChip}>
                <Text style={styles.metaChipLabel}>Rank #{stats.leagueRank}</Text>
              </View>
              <View style={styles.metaChip}>
                <Text style={styles.metaChipLabel}>{stats.points} pts</Text>
              </View>
              <View style={styles.metaChip}>
                <Text style={styles.metaChipLabel}>{team.formation ?? '4-3-3'}</Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        {/* Season Wins / Draws / Losses Summary Card */}
        <View style={styles.body}>
          <View
            style={[
              styles.recordCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={styles.recordHeaderRow}>
              <Text style={[styles.recordTitle, { color: colors.text }]}>
                Season Record ({stats.played} Games)
              </Text>
              <View style={styles.formDotsRow}>
                {(team.form ?? []).map((f, i) => (
                  <FormBadge key={i} result={f} />
                ))}
              </View>
            </View>

            <View style={styles.wdlRow}>
              <RecordBox label="WINS" value={stats.wins} color="#22C55E" />
              <RecordBox label="DRAWS" value={stats.draws} color="#F59E0B" />
              <RecordBox label="LOSSES" value={stats.losses} color="#EF4444" />
              <RecordBox
                label="GOAL DIFF"
                value={gd >= 0 ? `+${gd}` : `${gd}`}
                color="#60A5FA"
              />
            </View>

            {/* Proportional W-D-L Progress Bar */}
            <View style={styles.wdlBarTrack}>
              <View style={[styles.wdlSeg, { width: `${winPct}%`, backgroundColor: '#22C55E' }]} />
              <View style={[styles.wdlSeg, { width: `${drawPct}%`, backgroundColor: '#F59E0B' }]} />
              <View style={[styles.wdlSeg, { width: `${lossPct}%`, backgroundColor: '#EF4444' }]} />
            </View>

            <View style={styles.recordFootRow}>
              <Text style={[styles.recordFootText, { color: colors.textSecondary }]}>
                Win Rate: <Text style={{ color: '#22C55E', fontWeight: '800' }}>{winPct}%</Text>
              </Text>
              <Text style={[styles.recordFootText, { color: colors.textSecondary }]}>
                Goals: <Text style={{ color: colors.text, fontWeight: '800' }}>{stats.goalsFor}:{stats.goalsAgainst}</Text>
              </Text>
              <Text style={[styles.recordFootText, { color: colors.textSecondary }]}>
                Clean Sheets: <Text style={{ color: colors.text, fontWeight: '800' }}>{stats.cleanSheets}</Text>
              </Text>
            </View>
          </View>

          {/* Segmented Navigation Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsRow}>
            {(
              [
                { key: 'overview', label: 'Club Info', icon: 'information-circle-outline' },
                { key: 'lineup', label: 'Lineup (XI)', icon: 'people-outline' },
                { key: 'games', label: 'Last Games', icon: 'calendar-outline' },
                { key: 'stats', label: 'Stats & W/L', icon: 'stats-chart-outline' },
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
                    size={15}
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

          {/* TAB 1: CLUB INFO & OVERVIEW */}
          {activeTab === 'overview' && (
            <View style={styles.tabContent}>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Full Club Information
                </Text>
                <InfoRow icon="person-outline" label="Head Coach" value={team.manager ?? 'TBA'} />
                <InfoRow
                  icon="business-outline"
                  label="Home Stadium"
                  value={team.stadium ?? 'National Stadium'}
                />
                <InfoRow
                  icon="people-outline"
                  label="Stadium Capacity"
                  value={team.stadiumCapacity ?? '—'}
                />
                <InfoRow
                  icon="location-outline"
                  label="City & Country"
                  value={`${team.city ?? team.country}, ${team.country}`}
                />
                <InfoRow
                  icon="calendar-outline"
                  label="Founded"
                  value={team.foundedYear ? String(team.foundedYear) : '—'}
                />
                <InfoRow
                  icon="grid-outline"
                  label="Primary Formation"
                  value={team.formation ?? '4-3-3'}
                />
                {team.trophiesSummary ? (
                  <InfoRow
                    icon="trophy-outline"
                    label="Honors"
                    value={team.trophiesSummary}
                  />
                ) : null}
              </View>

              {/* Featured Match for this Team */}
              {relatedMatches.length > 0 ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>
                    Featured Fixture
                  </Text>
                  {relatedMatches.map((m) => (
                    <Pressable
                      key={m.id}
                      onPress={() => router.push(`/match/${m.id}`)}
                      style={[
                        styles.fixtureMiniCard,
                        {
                          backgroundColor: colors.backgroundSecondary,
                          borderColor: colors.border,
                        },
                      ]}>
                      <View style={styles.fixtureMiniTop}>
                        <Text style={[styles.fixtureComp, { color: colors.textSecondary }]}>
                          {m.competition} • {m.dateLabel}
                        </Text>
                        <Text
                          style={[
                            styles.fixtureStatus,
                            { color: m.status === 'LIVE' ? colors.live : colors.primaryLight },
                          ]}>
                          {m.minuteOrTime}
                        </Text>
                      </View>
                      <Text style={[styles.fixtureLine, { color: colors.text }]}>
                        {m.homeTeam.name}{' '}
                        {m.homeScore !== null ? `${m.homeScore} - ${m.awayScore}` : 'vs'}{' '}
                        {m.awayTeam.name}
                      </Text>
                      <Text style={[styles.fixtureHint, { color: colors.primaryLight }]}>
                        Open Match Center & Live Lineups →
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {/* Quick Preview of Last 3 Games */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <View style={styles.cardTitleRow}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>Recent Results</Text>
                  <Pressable onPress={() => setActiveTab('games')}>
                    <Text style={[styles.linkText, { color: colors.primaryLight }]}>
                      All {recentMatches.length} Games →
                    </Text>
                  </Pressable>
                </View>
                {recentMatches.slice(0, 3).map((game) => (
                  <RecentMatchRow key={game.id} game={game} teamShort={team.shortName} />
                ))}
              </View>
            </View>
          )}

          {/* TAB 2: STARTING XI & TACTICAL PITCH */}
          {activeTab === 'lineup' && (
            <View style={styles.tabContent}>
              <TacticalPitch
                teamName={team.name}
                formation={team.formation ?? '4-3-3'}
                primaryColor={team.primaryColor}
                secondaryColor={team.secondaryColor}
                players={startingXI}
                manager={team.manager}
              />

              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Starting XI ({startingXI.length})
                </Text>
                {startingXI.map((player) => (
                  <PlayerRow
                    key={player.id}
                    player={player}
                    accentColor={team.primaryColor}
                  />
                ))}
              </View>

              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Substitutes Bench ({substitutes.length})
                </Text>
                {substitutes.map((player) => (
                  <PlayerRow
                    key={player.id}
                    player={player}
                    accentColor={colors.backgroundSecondary}
                  />
                ))}
              </View>
            </View>
          )}

          {/* TAB 3: LAST GAMES HISTORY */}
          {activeTab === 'games' && (
            <View style={styles.tabContent}>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Last {recentMatches.length} Matches
                </Text>
                <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                  Complete recent results with wins, draws, losses, and final scores
                </Text>
                {recentMatches.map((game) => (
                  <RecentMatchRow key={game.id} game={game} teamShort={team.shortName} />
                ))}
              </View>
            </View>
          )}

          {/* TAB 4: DETAILED SEASON STATS & W/L */}
          {activeTab === 'stats' && (
            <View style={styles.tabContent}>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Wins, Draws & Losses Breakdown
                </Text>
                <StatMetricRow
                  label="Matches Played"
                  value={`${stats.played}`}
                  barPct={100}
                  barColor={colors.primary}
                />
                <StatMetricRow
                  label="Total Wins"
                  value={`${stats.wins} (${winPct}%)`}
                  barPct={winPct}
                  barColor="#22C55E"
                />
                <StatMetricRow
                  label="Total Draws"
                  value={`${stats.draws} (${drawPct}%)`}
                  barPct={drawPct}
                  barColor="#F59E0B"
                />
                <StatMetricRow
                  label="Total Losses"
                  value={`${stats.losses} (${lossPct}%)`}
                  barPct={lossPct}
                  barColor="#EF4444"
                />
                <StatMetricRow
                  label="Goals Scored (Avg / Game)"
                  value={`${stats.goalsFor} (${(stats.goalsFor / Math.max(1, stats.played)).toFixed(2)})`}
                  barPct={Math.min(100, Math.round((stats.goalsFor / 70) * 100))}
                  barColor="#38BDF8"
                />
                <StatMetricRow
                  label="Goals Conceded (Avg / Game)"
                  value={`${stats.goalsAgainst} (${(stats.goalsAgainst / Math.max(1, stats.played)).toFixed(2)})`}
                  barPct={Math.min(100, Math.round((stats.goalsAgainst / 50) * 100))}
                  barColor="#F43F5E"
                />
                <StatMetricRow
                  label="Clean Sheets"
                  value={`${stats.cleanSheets} (${Math.round((stats.cleanSheets / Math.max(1, stats.played)) * 100)}%)`}
                  barPct={Math.round((stats.cleanSheets / Math.max(1, stats.played)) * 100)}
                  barColor="#10B981"
                />
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

function RecordBox({
  label,
  value,
  color,
}: {
  label: string;
  value: number | string;
  color: string;
}) {
  return (
    <View style={styles.recordBox}>
      <Text style={[styles.recordVal, { color }]}>{value}</Text>
      <Text style={styles.recordLbl}>{label}</Text>
    </View>
  );
}

function FormBadge({ result }: { result: string }) {
  const bg = result === 'W' ? '#22C55E' : result === 'D' ? '#F59E0B' : '#EF4444';
  return (
    <View style={[styles.formBadge, { backgroundColor: bg }]}>
      <Text style={styles.formBadgeText}>{result}</Text>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
      <View style={styles.infoLeft}>
        <Ionicons name={icon} size={16} color={colors.primaryLight} />
        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function PlayerRow({
  player,
  accentColor,
}: {
  player: LineupPlayer;
  accentColor: string;
}) {
  const { colors } = useAppTheme();
  const posColor =
    player.position === 'GK'
      ? '#F59E0B'
      : player.position === 'DEF'
      ? '#38BDF8'
      : player.position === 'MID'
      ? '#A855F7'
      : '#22C55E';

  return (
    <View style={[styles.playerRow, { borderBottomColor: colors.border }]}>
      <View style={[styles.numBadge, { backgroundColor: accentColor, borderColor: colors.border }]}>
        <Text style={styles.numText}>{player.number}</Text>
      </View>

      <View style={styles.playerMain}>
        <View style={styles.playerNameLine}>
          <Text style={[styles.playerFullName, { color: colors.text }]} numberOfLines={1}>
            {player.name}
          </Text>
          {player.isCaptain ? (
            <View style={styles.capMini}>
              <Text style={styles.capMiniText}>C</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.playerMeta, { color: colors.textSecondary }]}>
          {player.nationality} • Age {player.age}
          {player.goals ? ` • ${player.goals}G` : ''}
          {player.assists ? ` ${player.assists}A` : ''}
        </Text>
      </View>

      <View style={[styles.posTag, { backgroundColor: `${posColor}24` }]}>
        <Text style={[styles.posTagText, { color: posColor }]}>{player.position}</Text>
      </View>

      <View
        style={[
          styles.ratingBadge,
          {
            backgroundColor:
              player.rating >= 8.0
                ? 'rgba(34, 197, 94, 0.2)'
                : 'rgba(59, 130, 246, 0.2)',
          },
        ]}>
        <Text
          style={[
            styles.ratingBadgeText,
            { color: player.rating >= 8.0 ? '#4ADE80' : '#93C5FD' },
          ]}>
          {player.rating.toFixed(1)}
        </Text>
      </View>
    </View>
  );
}

function RecentMatchRow({
  game,
  teamShort,
}: {
  game: TeamRecentMatch;
  teamShort: string;
}) {
  const { colors } = useAppTheme();
  const resultLabel = game.result === 'W' ? 'WIN' : game.result === 'D' ? 'DRAW' : 'LOSS';
  const resultColor =
    game.result === 'W' ? '#22C55E' : game.result === 'D' ? '#F59E0B' : '#EF4444';

  return (
    <View
      style={[
        styles.gameRow,
        { backgroundColor: colors.backgroundSecondary, borderColor: colors.border },
      ]}>
      <View style={styles.gameLeft}>
        <View style={styles.gameTopMeta}>
          <Text style={[styles.gameComp, { color: colors.textSecondary }]} numberOfLines={1}>
            {game.competition}
          </Text>
          <Text style={[styles.gameDate, { color: colors.textMuted }]}>• {game.date}</Text>
        </View>
        <Text style={[styles.gameTeams, { color: colors.text }]} numberOfLines={1}>
          {game.isHome
            ? `${teamShort} (H) vs ${game.opponentName}`
            : `${game.opponentName} vs ${teamShort} (A)`}
        </Text>
      </View>

      <View style={styles.gameRight}>
        <Text style={[styles.gameScore, { color: colors.text }]}>
          {game.goalsFor} - {game.goalsAgainst}
        </Text>
        <View style={[styles.resPill, { backgroundColor: `${resultColor}24` }]}>
          <Text style={[styles.resPillText, { color: resultColor }]}>{resultLabel}</Text>
        </View>
      </View>
    </View>
  );
}

function StatMetricRow({
  label,
  value,
  barPct,
  barColor,
}: {
  label: string;
  value: string;
  barPct: number;
  barColor: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.metricRow}>
      <View style={styles.metricHeader}>
        <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[styles.metricVal, { color: colors.text }]}>{value}</Text>
      </View>
      <View style={styles.metricTrack}>
        <View
          style={[
            styles.metricFill,
            { width: `${Math.max(4, Math.min(100, barPct))}%`, backgroundColor: barColor },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 34 },
  heroHeader: {
    paddingBottom: 22,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(8, 11, 24, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 11, 24, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  followBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  clubHeroCenter: {
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 8,
    gap: 6,
  },
  crestGlow: {
    padding: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 11, 24, 0.45)',
  },
  clubName: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  clubLeague: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  metaChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  metaChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  metaChipLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  body: {
    paddingHorizontal: 16,
    gap: 14,
  },
  recordCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 15,
    gap: 12,
  },
  recordHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recordTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  formDotsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  formBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  wdlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  recordBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
    gap: 2,
  },
  recordVal: {
    fontSize: 20,
    fontWeight: '900',
  },
  recordLbl: {
    color: '#9CA3AF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  wdlBarTrack: {
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  wdlSeg: {
    height: '100%',
  },
  recordFootRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  recordFootText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tabsRow: {
    gap: 8,
    paddingVertical: 2,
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
  tabContent: {
    gap: 14,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 12,
    marginTop: -4,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  fixtureMiniCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  fixtureMiniTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  fixtureComp: {
    fontSize: 11,
    fontWeight: '600',
  },
  fixtureStatus: {
    fontSize: 11,
    fontWeight: '800',
  },
  fixtureLine: {
    fontSize: 14,
    fontWeight: '800',
  },
  fixtureHint: {
    fontSize: 11,
    fontWeight: '700',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  numBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  playerMain: {
    flex: 1,
    gap: 2,
  },
  playerNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playerFullName: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  capMini: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capMiniText: {
    color: '#111827',
    fontSize: 9,
    fontWeight: '900',
  },
  playerMeta: {
    fontSize: 11,
  },
  posTag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  posTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  ratingBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    minWidth: 34,
    alignItems: 'center',
  },
  ratingBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  gameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10,
  },
  gameLeft: {
    flex: 1,
    gap: 3,
  },
  gameTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  gameComp: {
    fontSize: 10,
    fontWeight: '700',
    flexShrink: 1,
  },
  gameDate: {
    fontSize: 10,
  },
  gameTeams: {
    fontSize: 13,
    fontWeight: '700',
  },
  gameRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  gameScore: {
    fontSize: 15,
    fontWeight: '900',
  },
  resPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  resPillText: {
    fontSize: 10,
    fontWeight: '900',
  },
  metricRow: {
    gap: 6,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  metricVal: {
    fontSize: 12,
    fontWeight: '800',
  },
  metricTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  metricFill: {
    height: '100%',
    borderRadius: 99,
  },
});
