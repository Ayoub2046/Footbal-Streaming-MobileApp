import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/src/components/EmptyState';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { MOCK_SERIES } from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function SeriesDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { seriesList, catalogLoading, refreshCatalog, isFavorite, toggleFavorite } = useApp();
  const { colors } = useAppTheme();

  useFocusEffect(
    useCallback(() => {
      void refreshCatalog();
    }, [refreshCatalog])
  );

  const series = seriesList.find((s) => s.id === id) ?? MOCK_SERIES.find((s) => s.id === id);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState(1);

  if (!series) {
    return (
      <ScreenWrapper>
        <EmptyState
          iconName="albums-outline"
          title="Series Not Found"
          description="This series is not in the SomStream catalog."
          actionLabel="Browse Series"
          onActionPress={() => router.replace('/(tabs)/movies')}
        />
      </ScreenWrapper>
    );
  }

  const fav = isFavorite('series', series.id);
  const activeSeason =
    series.seasons.find((s) => s.seasonNumber === selectedSeasonNum) ?? series.seasons[0];

  const resumeEp =
    series.seasons
      .flatMap((s) => s.episodes)
      .find((ep) => typeof ep.progress === 'number' && ep.progress > 0 && ep.progress < 1) ??
    series.seasons[0]?.episodes[0];

  return (
    <ScreenWrapper edges={['bottom']} withAmbientGlow={false}>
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
        <View style={styles.heroWrap}>
          <Image source={series.backdrop} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={['rgba(8,11,24,0.3)', 'rgba(8,11,24,0.65)', colors.background]}
            style={StyleSheet.absoluteFill}
          />

          <SafeAreaView edges={['top']} style={styles.topBar}>
            <Pressable onPress={() => router.back()} style={styles.roundBtn}>
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => toggleFavorite('series', series.id)}
              style={styles.roundBtn}>
              <Ionicons
                name={fav ? 'heart' : 'heart-outline'}
                size={20}
                color={fav ? colors.primaryLight : '#FFFFFF'}
              />
            </Pressable>
          </SafeAreaView>

          <View style={styles.heroInfo}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.tierBadge,
                  {
                    backgroundColor:
                      series.accessTier === 'FREE' ? colors.success : colors.primary,
                  },
                ]}>
                <Text style={styles.tierText}>{series.accessTier}</Text>
              </View>
              <Text style={styles.metaLine}>
                {series.releaseYear} • {series.seasonsCount} Seasons • {series.genre}
              </Text>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{series.title}</Text>
          </View>
        </View>

        <View style={styles.body}>
          {resumeEp ? (
            <GradientButton
              title={
                resumeEp.progress
                  ? `Continue Watching S${resumeEp.seasonNumber} E${resumeEp.episodeNumber}`
                  : `Watch S1 E1`
              }
              iconLeft={<Ionicons name="play" size={17} color="#FFFFFF" />}
              onPress={() =>
                router.push({
                  pathname: '/player',
                  params: {
                    type: 'episode',
                    id: resumeEp.id,
                    seriesId: series.id,
                    title: `${series.title} • S${resumeEp.seasonNumber} E${resumeEp.episodeNumber}`,
                    subtitle: resumeEp.title,
                    streamUrl: resumeEp.streamUrl,
                  },
                })
              }
            />
          ) : null}

          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {series.description}
          </Text>

          {/* Season Switcher */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.seasonTabs}>
            {series.seasons.map((season) => {
              const active = season.seasonNumber === activeSeason.seasonNumber;
              return (
                <Pressable
                  key={season.seasonNumber}
                  onPress={() => setSelectedSeasonNum(season.seasonNumber)}
                  style={[
                    styles.seasonPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.seasonText,
                      { color: active ? '#FFFFFF' : colors.textSecondary },
                    ]}>
                    {season.title} ({season.episodes.length})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Episodes List */}
          <View style={styles.epList}>
            {activeSeason.episodes.map((ep) => (
              <Pressable
                key={ep.id}
                onPress={() =>
                  router.push({
                    pathname: '/player',
                    params: {
                      type: 'episode',
                      id: ep.id,
                      seriesId: series.id,
                      title: `${series.title} • S${ep.seasonNumber} E${ep.episodeNumber}`,
                      subtitle: ep.title,
                      streamUrl: ep.streamUrl,
                    },
                  })
                }
                style={({ pressed }) => [
                  styles.epCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && { opacity: 0.86 },
                ]}>
                <View style={styles.epThumbWrap}>
                  <Image source={ep.thumbnail} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={styles.epPlayOverlay}>
                    <Ionicons name="play" size={16} color="#FFFFFF" />
                  </View>
                  {typeof ep.progress === 'number' && ep.progress > 0 && (
                    <View style={styles.epBarTrack}>
                      <View
                        style={[
                          styles.epBarFill,
                          {
                            width: `${Math.round(ep.progress * 100)}%`,
                            backgroundColor: colors.primary,
                          },
                        ]}
                      />
                    </View>
                  )}
                </View>

                <View style={styles.epBody}>
                  <View style={styles.epHeader}>
                    <Text style={[styles.epNumber, { color: colors.primaryLight }]}>
                      E{ep.episodeNumber}
                    </Text>
                    <Text style={[styles.epDuration, { color: colors.textMuted }]}>
                      {ep.durationLabel}
                    </Text>
                  </View>
                  <Text style={[styles.epTitle, { color: colors.text }]} numberOfLines={1}>
                    {ep.title}
                  </Text>
                  <Text
                    style={[styles.epDesc, { color: colors.textSecondary }]}
                    numberOfLines={2}>
                    {ep.description}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 28 },
  heroWrap: {
    height: 300,
    justifyContent: 'space-between',
  },
  topBar: {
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
  heroInfo: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tierBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tierText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  metaLine: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  body: {
    paddingHorizontal: 16,
    gap: 16,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
  },
  seasonTabs: {
    gap: 8,
  },
  seasonPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  seasonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  epList: {
    gap: 12,
  },
  epCard: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 10,
    gap: 12,
  },
  epThumbWrap: {
    width: 118,
    height: 76,
    borderRadius: RADII.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  epPlayOverlay: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(124, 58, 237, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  epBarTrack: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  epBarFill: {
    height: '100%',
  },
  epBody: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  epHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  epNumber: {
    fontSize: 11,
    fontWeight: '800',
  },
  epDuration: {
    fontSize: 11,
  },
  epTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  epDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
});
