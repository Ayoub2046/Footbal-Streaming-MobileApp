import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { checkOfflineDownloadEntitlement } from '@/src/services/downloads/downloadManager';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { GRADIENTS, RADII } from '@/src/theme/tokens';

export default function FreeMoviesScreen() {
  const router = useRouter();
  const {
    user,
    movies,
    catalogLoading,
    refreshCatalog,
    downloads,
    usedStorageMb,
    availableStorageMb,
    startMovieDownload,
    pauseDownload,
    resumeDownload,
    deleteDownload,
    copy,
  } = useApp();
  const { colors } = useAppTheme();
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'All Free' | 'Offline Ready' | 'Drama' | 'Action' | 'Documentary'>('All Free');

  useFocusEffect(
    useCallback(() => {
      void refreshCatalog();
    }, [refreshCatalog])
  );

  const freeMovies = useMemo(() => {
    const base = movies.filter((m) => m.accessTier === 'FREE');
    const q = searchQuery.trim().toLowerCase();
    return base.filter((m) => {
      const matchesQuery =
        !q || m.title.toLowerCase().includes(q) || m.genre.toLowerCase().includes(q);
      const matchesFilter =
        selectedFilter === 'All Free'
          ? true
          : selectedFilter === 'Offline Ready'
          ? checkOfflineDownloadEntitlement(m, user).allowed
          : m.genres.includes(selectedFilter);
      return matchesQuery && matchesFilter;
    });
  }, [movies, searchQuery, selectedFilter, user]);

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          Free Movies
        </Text>
        <Pressable onPress={() => router.push('/downloads')} hitSlop={10}>
          <Ionicons name="cloud-download-outline" size={22} color={colors.primaryLight} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={catalogLoading}
            onRefresh={() => void refreshCatalog()}
            tintColor={colors.primaryLight}
          />
        }>
        {/* Hero Banner */}
        <LinearGradient
          colors={GRADIENTS.freeBanner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroCard, { borderColor: colors.borderAccent }]}>
          <View style={[styles.freeChip, { backgroundColor: colors.success }]}>
            <Text style={styles.freeChipText}>NO SUBSCRIPTION REQUIRED</Text>
          </View>
          <Text style={styles.heroTitle}>{copy.freeMoviesSection.bannerTitle}</Text>
          <Text style={styles.heroSub}>{copy.freeMoviesSection.bannerSubtitle}</Text>

          <View style={styles.storageStrip}>
            <Ionicons name="hardware-chip-outline" size={16} color="#C4B5FD" />
            <Text style={styles.storageText}>
              Used: {(usedStorageMb / 1024).toFixed(2)} GB • Available:{' '}
              {(availableStorageMb / 1024).toFixed(1)} GB
            </Text>
          </View>
        </LinearGradient>

        {/* Search & Filter Free Movies */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="search-outline" size={17} color={colors.textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search free movies..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsRow}>
          {(['All Free', 'Offline Ready', 'Drama', 'Action', 'Documentary'] as const).map((chip) => {
            const active = selectedFilter === chip;
            return (
              <Pressable
                key={chip}
                onPress={() => setSelectedFilter(chip)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}>
                  {chip}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {notice ? (
          <View
            style={[
              styles.toastCard,
              { backgroundColor: 'rgba(124, 58, 237, 0.16)', borderColor: colors.borderAccent },
            ]}>
            <Text style={[styles.toastText, { color: colors.text }]}>{notice}</Text>
          </View>
        ) : null}

        {freeMovies.length === 0 ? (
          <EmptyState
            iconName="film-outline"
            title="No Matching Free Movies"
            description="Try a different keyword or reset the filter."
            actionLabel="Show All Free"
            onActionPress={() => {
              setSearchQuery('');
              setSelectedFilter('All Free');
            }}
          />
        ) : null}

        {freeMovies.map((movie) => {
          const dl = downloads.find((d) => d.movieId === movie.id);
          const entitlement = checkOfflineDownloadEntitlement(movie, user);

          return (
            <Pressable
              key={movie.id}
              onPress={() => router.push(`/movie/${movie.id}`)}
              style={[
                styles.movieRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Image source={movie.poster} style={styles.poster} contentFit="cover" />

              <View style={styles.infoCol}>
                <View style={styles.rowTop}>
                  <View style={[styles.badgeFree, { backgroundColor: colors.success }]}>
                    <Text style={styles.badgeText}>FREE</Text>
                  </View>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {movie.releaseYear} • {movie.durationLabel}
                  </Text>
                </View>

                <Text style={[styles.movieTitle, { color: colors.text }]}>{movie.title}</Text>
                <Text style={[styles.movieDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                  {movie.description}
                </Text>

                <Text style={[styles.accessRuleNote, { color: colors.textMuted }]}>
                  {entitlement.allowed
                    ? `Offline eligible • ${
                        movie.accessRules.downloadExpirationDays ?? 30
                      }d window • ${movie.fileSizeMb} MB`
                    : 'Online streaming free • Offline requires Premium'}
                </Text>

                {dl && dl.status === 'downloading' && (
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.round(dl.progress * 100)}%`,
                          backgroundColor: colors.primary,
                        },
                      ]}
                    />
                  </View>
                )}

                <View style={styles.btnRow}>
                  <GradientButton
                    title="Watch"
                    compact
                    onPress={() =>
                      router.push({
                        pathname: '/player',
                        params: { type: 'movie', id: movie.id },
                      })
                    }
                    style={styles.smallBtn}
                  />

                  {dl?.status === 'completed' ? (
                    <View style={styles.offlineActions}>
                      <GradientButton
                        title="Play Offline"
                        variant="secondary"
                        compact
                        onPress={() =>
                          router.push({
                            pathname: '/player',
                            params: { type: 'movie', id: movie.id, offline: 'true' },
                          })
                        }
                        style={styles.smallBtn}
                      />
                      <Pressable
                        onPress={() => {
                          deleteDownload(dl.id);
                          setNotice(`Removed offline copy of ${movie.title}.`);
                        }}
                        style={styles.trashBtn}>
                        <Ionicons name="trash-outline" size={16} color={colors.live} />
                      </Pressable>
                    </View>
                  ) : dl?.status === 'downloading' ? (
                    <GradientButton
                      title={`Pause ${Math.round(dl.progress * 100)}%`}
                      variant="secondary"
                      compact
                      onPress={() => pauseDownload(dl.id)}
                      style={styles.smallBtn}
                    />
                  ) : dl?.status === 'paused' ? (
                    <GradientButton
                      title={`Resume ${Math.round(dl.progress * 100)}%`}
                      variant="secondary"
                      compact
                      onPress={() => resumeDownload(dl.id)}
                      style={styles.smallBtn}
                    />
                  ) : (
                    <GradientButton
                      title={entitlement.allowed ? 'Download' : 'Locked Offline'}
                      variant="secondary"
                      compact
                      onPress={() => {
                        const res = startMovieDownload(movie);
                        setNotice(res.message);
                      }}
                      style={styles.smallBtn}
                    />
                  )}
                </View>
              </View>
            </Pressable>
          );
        })}

        {/* Important Policy Reminder */}
        <View
          style={[
            styles.policyCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="wifi-outline" size={18} color={colors.primaryLight} />
          <Text style={[styles.policyText, { color: colors.textSecondary }]}>
            Live TV channels and Live Sports always require an active internet connection and
            cannot be downloaded for offline viewing.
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
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 14,
  },
  heroCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  freeChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  freeChipText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  heroSub: {
    color: '#E5E7EB',
    fontSize: 13,
    lineHeight: 19,
  },
  storageStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  storageText: {
    color: '#E9D5FF',
    fontSize: 12,
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  filterChipsRow: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  toastCard: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  toastText: {
    fontSize: 12,
    fontWeight: '600',
  },
  movieRow: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  poster: {
    width: 92,
    height: 136,
    borderRadius: RADII.md,
  },
  infoCol: {
    flex: 1,
    gap: 5,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeFree: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  meta: {
    fontSize: 11,
    fontWeight: '600',
  },
  movieTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  movieDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  accessRuleNote: {
    fontSize: 11,
    fontWeight: '500',
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  smallBtn: {
    flex: 1,
  },
  offlineActions: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trashBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(239,68,68,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  policyCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  policyText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
