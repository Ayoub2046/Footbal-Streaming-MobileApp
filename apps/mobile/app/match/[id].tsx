import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/src/components/EmptyState';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { TeamCrest } from '@/src/components/TeamCrest';
import { MOCK_MATCHES } from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { liveChannels, reminderMatchIds, toggleMatchReminder, isFavorite, toggleFavorite } = useApp();
  const { colors } = useAppTheme();

  const match = MOCK_MATCHES.find((m) => m.id === id);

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

  const hasReminder = reminderMatchIds.includes(match.id);
  const homeFav = isFavorite('team', match.homeTeam.id);
  const awayFav = isFavorite('team', match.awayTeam.id);
  const licensedChannel =
    liveChannels.find((c) => c.category === 'Sports') ?? liveChannels[0];

  return (
    <ScreenWrapper edges={['bottom']} withAmbientGlow={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.heroWrap}>
          <Image source={match.backdrop} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={['rgba(8,11,24,0.45)', 'rgba(8,11,24,0.72)', colors.background]}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView edges={['top']} style={styles.topRow}>
            <Pressable onPress={() => router.back()} style={styles.roundBtn}>
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </Pressable>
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
            <Text style={styles.compText}>
              {match.competition} • {match.venue}
            </Text>

            <View style={styles.teamsScoreRow}>
              <View style={styles.teamCol}>
                <TeamCrest
                  shortName={match.homeTeam.shortName}
                  primaryColor={match.homeTeam.primaryColor}
                  secondaryColor={match.homeTeam.secondaryColor}
                  size={56}
                />
                <Text style={styles.teamTitle}>{match.homeTeam.name}</Text>
                <Pressable
                  onPress={() => toggleFavorite('team', match.homeTeam.id)}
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
              </View>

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
              </View>

              <View style={styles.teamCol}>
                <TeamCrest
                  shortName={match.awayTeam.shortName}
                  primaryColor={match.awayTeam.primaryColor}
                  secondaryColor={match.awayTeam.secondaryColor}
                  size={56}
                />
                <Text style={styles.teamTitle}>{match.awayTeam.name}</Text>
                <Pressable
                  onPress={() => toggleFavorite('team', match.awayTeam.id)}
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
              </View>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {match.hasLicensedVideoBroadcast && licensedChannel ? (
            <GradientButton
              title={`Watch Licensed Broadcast (${licensedChannel.name})`}
              iconLeft={<Ionicons name="tv-outline" size={18} color="#FFFFFF" />}
              onPress={() =>
                router.push({
                  pathname: '/player',
                  params: { type: 'channel', id: licensedChannel.id },
                })
              }
            />
          ) : (
            <View
              style={[
                styles.noStreamCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Ionicons name="information-circle-outline" size={20} color={colors.warning} />
              <Text style={[styles.noStreamText, { color: colors.textSecondary }]}>
                Live scores & match stats only. No licensed live video broadcast channel is assigned to this fixture.
              </Text>
            </View>
          )}

          <GradientButton
            title={hasReminder ? 'Match Reminder Active' : 'Set Match Reminder'}
            variant="secondary"
            iconLeft={
              <Ionicons
                name={hasReminder ? 'notifications' : 'notifications-outline'}
                size={18}
                color={hasReminder ? colors.primaryLight : colors.text}
              />
            }
            onPress={() => toggleMatchReminder(match.id)}
          />

          {/* Match Stats */}
          {match.stats && (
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
            </View>
          )}

          {/* Team Form */}
          <View
            style={[
              styles.statsCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Team Information
            </Text>
            <View style={styles.teamInfoRow}>
              <Text style={[styles.teamInfoLabel, { color: colors.textSecondary }]}>
                {match.homeTeam.name} ({match.homeTeam.country})
              </Text>
              <View style={styles.formRow}>
                {(match.homeTeam.form ?? ['W', 'D', 'W']).map((f, i) => (
                  <FormPill key={i} result={f} />
                ))}
              </View>
            </View>
            <View style={styles.teamInfoRow}>
              <Text style={[styles.teamInfoLabel, { color: colors.textSecondary }]}>
                {match.awayTeam.name} ({match.awayTeam.country})
              </Text>
              <View style={styles.formRow}>
                {(match.awayTeam.form ?? ['W', 'L', 'W']).map((f, i) => (
                  <FormPill key={i} result={f} />
                ))}
              </View>
            </View>
          </View>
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
            { width: `${Math.round(ratio * 100)}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>
    </View>
  );
}

function FormPill({ result }: { result: string }) {
  const bg =
    result === 'W' ? '#22C55E' : result === 'D' ? '#F59E0B' : '#EF4444';
  return (
    <View style={[styles.formBadge, { backgroundColor: bg }]}>
      <Text style={styles.formText}>{result}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 28 },
  heroWrap: {
    height: 295,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(8, 11, 24, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBoard: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 14,
  },
  compText: {
    color: '#D1D5DB',
    fontSize: 12,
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
    fontSize: 14,
    fontWeight: '700',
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
    paddingHorizontal: 12,
    gap: 6,
  },
  bigScore: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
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
  statsCard: {
    padding: 16,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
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
    fontWeight: '700',
  },
  statName: {
    fontSize: 12,
    fontWeight: '500',
  },
  statTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(37, 99, 235, 0.35)',
    overflow: 'hidden',
  },
  statLeftFill: {
    height: '100%',
    borderRadius: 3,
  },
  teamInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamInfoLabel: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  formRow: {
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
  formText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
