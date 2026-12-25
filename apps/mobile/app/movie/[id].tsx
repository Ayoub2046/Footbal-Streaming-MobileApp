import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/src/components/EmptyState';
import { GradientButton } from '@/src/components/GradientButton';
import { PosterCard } from '@/src/components/PosterCard';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SectionHeader } from '@/src/components/SectionHeader';
import { MOCK_MOVIES } from '@/src/data/mockData';
import { checkOfflineDownloadEntitlement } from '@/src/services/downloads/downloadManager';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function MovieDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    user,
    movies,
    downloads,
    isFavorite,
    toggleFavorite,
    startMovieDownload,
    pauseDownload,
    resumeDownload,
  } = useApp();
  const { colors } = useAppTheme();
  const [feedback, setFeedback] = useState<string>('');

  const movie = movies.find((m) => m.id === id) ?? MOCK_MOVIES.find((m) => m.id === id);

  if (!movie) {
    return (
      <ScreenWrapper>
        <EmptyState
          iconName="film-outline"
          title="Movie Not Found"
          description="This title could not be located in the SomStream catalog."
          actionLabel="Browse Movies"
          onActionPress={() => router.replace('/(tabs)/movies')}
        />
      </ScreenWrapper>
    );
  }

  const fav = isFavorite('movie', movie.id);
  const downloadRecord = downloads.find((d) => d.movieId === movie.id);
  const entitlement = checkOfflineDownloadEntitlement(movie, user);
  const similarMovies = movies.filter((m) => m.id !== movie.id).slice(0, 5);

  const handleDownloadPress = () => {
    if (downloadRecord?.status === 'completed') {
      router.push({
        pathname: '/player',
        params: { type: 'movie', id: movie.id, offline: 'true' },
      });
      return;
    }
    if (downloadRecord?.status === 'downloading') {
      pauseDownload(downloadRecord.id);
      setFeedback(`Paused download for ${movie.title}.`);
      return;
    }
    if (downloadRecord?.status === 'paused') {
      resumeDownload(downloadRecord.id);
      setFeedback(`Resumed download for ${movie.title}.`);
      return;
    }

    const result = startMovieDownload(movie);
    setFeedback(result.message);
  };

  const downloadLabel =
    downloadRecord?.status === 'completed'
      ? 'Play Offline'
      : downloadRecord?.status === 'downloading'
      ? `Downloading ${Math.round(downloadRecord.progress * 100)}% (Pause)`
      : downloadRecord?.status === 'paused'
      ? `Paused ${Math.round(downloadRecord.progress * 100)}% (Resume)`
      : entitlement.allowed
      ? `Download (${movie.fileSizeMb >= 1000 ? `${(movie.fileSizeMb / 1000).toFixed(1)} GB` : `${movie.fileSizeMb} MB`})`
      : 'Offline Unavailable';

  return (
    <ScreenWrapper edges={['bottom']} withAmbientGlow={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Backdrop Hero */}
        <View style={styles.backdropWrap}>
          <Image source={movie.backdrop} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={['rgba(8,11,24,0.35)', 'rgba(8,11,24,0.55)', colors.background]}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
          />

          <SafeAreaView edges={['top']} style={styles.topControls}>
            <Pressable
              onPress={() => router.back()}
              style={styles.roundBtn}
              accessibilityLabel="Back">
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={() => toggleFavorite('movie', movie.id)}
              style={styles.roundBtn}
              accessibilityLabel="Toggle favorite">
              <Ionicons
                name={fav ? 'heart' : 'heart-outline'}
                size={20}
                color={fav ? colors.primaryLight : '#FFFFFF'}
              />
            </Pressable>
          </SafeAreaView>

          <View style={styles.posterRow}>
            <Image source={movie.poster} style={styles.posterThumb} contentFit="cover" />
            <View style={styles.titleBlock}>
              <View style={styles.badgesRow}>
                <View
                  style={[
                    styles.tierPill,
                    {
                      backgroundColor:
                        movie.accessTier === 'FREE' ? colors.success : colors.primary,
                    },
                  ]}>
                  <Text style={styles.tierPillText}>{movie.accessTier}</Text>
                </View>
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={12} color={colors.gold} />
                  <Text style={styles.ratingVal}>{movie.rating.toFixed(1)}</Text>
                </View>
              </View>

              <Text style={[styles.title, { color: colors.text }]}>{movie.title}</Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {movie.releaseYear} • {movie.durationLabel} • {movie.genres.join(', ')}
              </Text>
              <Text style={[styles.langMeta, { color: colors.textMuted }]}>
                Audio: {movie.language} • Subs: {movie.subtitles.join(', ')}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {/* Primary Actions */}
          <GradientButton
            title="Watch Now"
            onPress={() =>
              router.push({ pathname: '/player', params: { type: 'movie', id: movie.id } })
            }
            iconLeft={<Ionicons name="play" size={18} color="#FFFFFF" />}
          />

          <View style={styles.secondaryActions}>
            <GradientButton
              title="Trailer"
              variant="secondary"
              compact
              onPress={() =>
                router.push({
                  pathname: '/player',
                  params: { type: 'trailer', id: movie.id },
                })
              }
              iconLeft={<Ionicons name="film-outline" size={16} color={colors.text} />}
              style={styles.halfBtn}
            />
            <GradientButton
              title={downloadLabel}
              variant="secondary"
              compact
              onPress={handleDownloadPress}
              iconLeft={
                <Ionicons
                  name={
                    downloadRecord?.status === 'completed'
                      ? 'checkmark-circle-outline'
                      : 'cloud-download-outline'
                  }
                  size={16}
                  color={
                    downloadRecord?.status === 'completed' ? colors.success : colors.text
                  }
                />
              }
              style={styles.halfBtn}
            />
          </View>

          {feedback ? (
            <View
              style={[
                styles.feedbackBox,
                { backgroundColor: 'rgba(124, 58, 237, 0.14)', borderColor: colors.borderAccent },
              ]}>
              <Ionicons name="information-circle-outline" size={16} color={colors.primaryLight} />
              <Text style={[styles.feedbackText, { color: colors.text }]}>{feedback}</Text>
            </View>
          ) : null}

          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {movie.description}
          </Text>

          {/* Admin Licensing & Offline Rules Card */}
          <View
            style={[
              styles.rulesCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={styles.rulesHeader}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.primaryLight} />
              <Text style={[styles.rulesTitle, { color: colors.text }]}>
                Viewing & Offline Entitlement
              </Text>
            </View>
            <RuleRow
              label="Online Streaming"
              value={movie.accessRules.freeOnline ? 'Free & Premium' : 'Premium Plan Required'}
            />
            <RuleRow
              label="Offline Downloads"
              value={
                entitlement.allowed
                  ? `Authorized (${movie.accessRules.downloadExpirationDays ?? '∞'}d expiry)`
                  : 'Not Available on Current Tier'
              }
            />
            <RuleRow
              label="Territories"
              value={movie.accessRules.availableTerritories.join(', ')}
            />
            <RuleRow
              label="Availability Window"
              value={
                movie.accessRules.availableUntil
                  ? `${movie.accessRules.availableFrom} – ${movie.accessRules.availableUntil}`
                  : `From ${movie.accessRules.availableFrom}`
              }
            />
            <RuleRow
              label="File Protection"
              value={movie.accessRules.drmProtected ? 'Encrypted Vault + DRM' : 'App Protected'}
            />
          </View>
        </View>

        <SectionHeader title="Similar Movies" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.similarRow}>
          {similarMovies.map((item) => (
            <PosterCard
              key={item.id}
              title={item.title}
              poster={item.poster}
              year={item.releaseYear}
              genre={item.genre}
              durationOrSeasons={item.durationLabel}
              rating={item.rating}
              accessTier={item.accessTier}
              onPress={() => router.replace(`/movie/${item.id}`)}
            />
          ))}
        </ScrollView>
      </ScrollView>
    </ScreenWrapper>
  );
}

function RuleRow({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.ruleRow}>
      <Text style={[styles.ruleLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.ruleVal, { color: colors.textSecondary }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 28,
  },
  backdropWrap: {
    height: 360,
    justifyContent: 'space-between',
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(8, 11, 24, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 14,
  },
  posterThumb: {
    width: 112,
    height: 164,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  titleBlock: {
    flex: 1,
    gap: 5,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tierPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tierPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ratingVal: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  meta: {
    fontSize: 12,
    fontWeight: '600',
  },
  langMeta: {
    fontSize: 11,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
    marginBottom: 24,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
  },
  rulesCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 8,
  },
  rulesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  rulesTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  ruleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  ruleLabel: {
    fontSize: 12,
  },
  ruleVal: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
  },
  similarRow: {
    paddingHorizontal: 16,
    gap: 12,
  },
});
