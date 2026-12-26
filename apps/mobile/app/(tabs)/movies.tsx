import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { PosterCard } from '@/src/components/PosterCard';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { GRADIENTS, RADII } from '@/src/theme/tokens';
import { AccessTier } from '@/src/types/domain';

const FILTERS = [
  'All',
  'Movies',
  'Series',
  'Action',
  'Drama',
  'Comedy',
  'Documentary',
  'Adventure',
  'Animation',
] as const;

interface CatalogEntry {
  kind: 'movie' | 'series';
  id: string;
  title: string;
  poster: any;
  releaseYear: number;
  genre: string;
  genres: string[];
  durationOrSeasons: string;
  rating: number;
  accessTier: AccessTier;
}

export default function MoviesAndSeriesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { movies, seriesList, catalogLoading, refreshCatalog } = useApp();
  const { colors } = useAppTheme();

  useFocusEffect(
    useCallback(() => {
      void refreshCatalog();
    }, [refreshCatalog])
  );

  const [selectedFilter, setSelectedFilter] = useState<string>('All');

  const numColumns = width >= 720 ? 4 : width >= 500 ? 3 : 2;
  const horizontalPad = 16;
  const gap = 12;
  const cardWidth = Math.floor(
    (width - horizontalPad * 2 - gap * (numColumns - 1)) / numColumns
  );
  const cardHeight = Math.round(cardWidth * 1.44);

  const catalog = useMemo<CatalogEntry[]>(() => {
    const movieEntries: CatalogEntry[] = movies.map((m) => ({
      kind: 'movie',
      id: m.id,
      title: m.title,
      poster: m.poster,
      releaseYear: m.releaseYear,
      genre: m.genre,
      genres: m.genres,
      durationOrSeasons: m.durationLabel,
      rating: m.rating,
      accessTier: m.accessTier,
    }));

    const seriesEntries: CatalogEntry[] = seriesList.map((s) => ({
      kind: 'series',
      id: s.id,
      title: s.title,
      poster: s.poster,
      releaseYear: s.releaseYear,
      genre: s.genre,
      genres: s.genres,
      durationOrSeasons: `${s.seasonsCount}S`,
      rating: s.rating,
      accessTier: s.accessTier,
    }));

    const all = [...movieEntries, ...seriesEntries];
    if (selectedFilter === 'All') return all;
    if (selectedFilter === 'Movies') return movieEntries;
    if (selectedFilter === 'Series') return seriesEntries;
    return all.filter((item) => item.genres.includes(selectedFilter));
  }, [movies, selectedFilter, seriesList]);

  return (
    <ScreenWrapper edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Movies & Series</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/favorites')}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="heart-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/search')}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search-outline" size={20} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {/* FREE MOVIES Banner CTA */}
      <Pressable onPress={() => router.push('/free-movies')} style={styles.freeBannerWrap}>
        <LinearGradient
          colors={GRADIENTS.freeBanner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.freeBanner, { borderColor: colors.borderAccent }]}>
          <View style={styles.freeBannerLeft}>
            <View style={[styles.freePill, { backgroundColor: colors.success }]}>
              <Text style={styles.freePillText}>FREE MOVIES</Text>
            </View>
            <Text style={styles.freeBannerTitle}>Watch Without Subscription</Text>
            <Text style={styles.freeBannerSub}>
              Stream or download eligible movies offline →
            </Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={30} color="#C4B5FD" />
        </LinearGradient>
      </Pressable>

      {/* Category Filter Pills */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {FILTERS.map((cat) => {
            const active = selectedFilter === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedFilter(cat)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        key={`cols-${numColumns}`}
        data={catalog}
        numColumns={numColumns}
        keyExtractor={(item) => `${item.kind}-${item.id}`}
        contentContainerStyle={styles.gridContent}
        columnWrapperStyle={{ gap }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={catalogLoading}
            onRefresh={() => void refreshCatalog()}
            tintColor={colors.primaryLight}
          />
        }
        ListEmptyComponent={
          <EmptyState
            iconName="film-outline"
            title="No Titles in Category"
            description="No movies or series match this filter yet."
            actionLabel="Show All"
            onActionPress={() => setSelectedFilter('All')}
          />
        }
        renderItem={({ item }) => (
          <PosterCard
            title={item.title}
            poster={item.poster}
            year={item.releaseYear}
            genre={item.genre}
            durationOrSeasons={item.durationOrSeasons}
            rating={item.rating}
            accessTier={item.accessTier}
            width={cardWidth}
            height={cardHeight}
            onPress={() =>
              router.push(
                item.kind === 'movie' ? `/movie/${item.id}` : `/series/${item.id}`
              )
            }
          />
        )}
      />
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
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeBannerWrap: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  freeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 10,
  },
  freeBannerLeft: {
    flex: 1,
    gap: 4,
  },
  freePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  freePillText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  freeBannerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  freeBannerSub: {
    color: '#D1D5DB',
    fontSize: 12,
  },
  filterRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 12,
  },
});
