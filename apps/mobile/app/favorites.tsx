import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ChannelCard } from '@/src/components/ChannelCard';
import { EmptyState } from '@/src/components/EmptyState';
import { PosterCard } from '@/src/components/PosterCard';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { TeamCrest } from '@/src/components/TeamCrest';
import { FOOTBALL_TEAMS } from '@/src/data/footballTeams';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

type FavTab = 'Movies' | 'Series' | 'Channels' | 'Teams';
const TABS: FavTab[] = ['Movies', 'Series', 'Channels', 'Teams'];

export default function FavoritesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    movies: allMovies,
    seriesList,
    liveChannels,
    favoriteMovieIds,
    favoriteSeriesIds,
    favoriteChannelIds,
    favoriteTeamIds,
    toggleFavorite,
  } = useApp();
  const { colors } = useAppTheme();

  const [tab, setTab] = useState<FavTab>('Movies');

  const movies = allMovies.filter((m) => favoriteMovieIds.includes(m.id));
  const series = seriesList.filter((s) => favoriteSeriesIds.includes(s.id));
  const channels = liveChannels.filter((c) => favoriteChannelIds.includes(c.id));
  const teams = FOOTBALL_TEAMS.filter((t) => favoriteTeamIds.includes(t.id));

  const cardWidth = Math.floor((width - 44) / 2);

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Favorites</Text>
        <View style={{ width: 22 }} />
      </View>

      {/* Tabs */}
      <View style={[styles.tabsRow, { borderColor: colors.border }]}>
        {TABS.map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
              ]}>
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? colors.text : colors.textSecondary },
                ]}>
                {t}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'Movies' && (
        <FlatList
          data={movies}
          numColumns={2}
          key="fav-movies"
          keyExtractor={(i) => i.id}
          contentContainerStyle={movies.length === 0 ? styles.emptyContainer : styles.gridContent}
          columnWrapperStyle={{ gap: 12 }}
          ListEmptyComponent={
            <EmptyState
              iconName="heart-outline"
              title="No Favorite Movies"
              description="Tap the heart icon on any movie to keep it here."
              actionLabel="Browse Movies"
              onActionPress={() => router.push('/(tabs)/movies')}
            />
          }
          renderItem={({ item }) => (
            <PosterCard
              title={item.title}
              poster={item.poster}
              year={item.releaseYear}
              genre={item.genre}
              durationOrSeasons={item.durationLabel}
              rating={item.rating}
              accessTier={item.accessTier}
              width={cardWidth}
              height={Math.round(cardWidth * 1.42)}
              onPress={() => router.push(`/movie/${item.id}`)}
            />
          )}
        />
      )}

      {tab === 'Series' && (
        <FlatList
          data={series}
          numColumns={2}
          key="fav-series"
          keyExtractor={(i) => i.id}
          contentContainerStyle={series.length === 0 ? styles.emptyContainer : styles.gridContent}
          columnWrapperStyle={{ gap: 12 }}
          ListEmptyComponent={
            <EmptyState
              iconName="heart-outline"
              title="No Favorite Series"
              description="Save multi-season series for quick episode updates."
              actionLabel="Browse Series"
              onActionPress={() => router.push('/(tabs)/movies')}
            />
          }
          renderItem={({ item }) => (
            <PosterCard
              title={item.title}
              poster={item.poster}
              year={item.releaseYear}
              genre={item.genre}
              durationOrSeasons={`${item.seasonsCount}S`}
              rating={item.rating}
              accessTier={item.accessTier}
              width={cardWidth}
              height={Math.round(cardWidth * 1.42)}
              onPress={() => router.push(`/series/${item.id}`)}
            />
          )}
        />
      )}

      {tab === 'Channels' && (
        <FlatList
          data={channels}
          key="fav-channels"
          keyExtractor={(i) => i.id}
          contentContainerStyle={channels.length === 0 ? styles.emptyContainer : styles.listContent}
          ListEmptyComponent={
            <EmptyState
              iconName="tv-outline"
              title="No Favorite Channels"
              description="Heart your go-to live TV channels for instant playback."
              actionLabel="Explore Live TV"
              onActionPress={() => router.push('/(tabs)/live')}
            />
          }
          renderItem={({ item }) => (
            <ChannelCard
              channel={item}
              isFavorite
              onToggleFavorite={() => toggleFavorite('channel', item.id)}
              onPress={() =>
                router.push({ pathname: '/player', params: { type: 'channel', id: item.id } })
              }
            />
          )}
        />
      )}

      {tab === 'Teams' && (
        <FlatList
          data={teams}
          key="fav-teams"
          keyExtractor={(i) => i.id}
          contentContainerStyle={teams.length === 0 ? styles.emptyContainer : styles.listContent}
          ListEmptyComponent={
            <EmptyState
              iconName="shield-outline"
              title="No Favorite Teams"
              description="Follow clubs and national teams from Sports match pages."
              actionLabel="Explore Sports"
              onActionPress={() => router.push('/(tabs)/sports')}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/team/${item.id}` as any)}
              style={[
                styles.teamRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <TeamCrest
                shortName={item.shortName}
                primaryColor={item.primaryColor}
                secondaryColor={item.secondaryColor}
                size={42}
              />
              <View style={styles.teamInfo}>
                <Text style={[styles.teamName, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.teamMeta, { color: colors.textSecondary }]}>
                  {item.league} • {item.formation ?? '4-3-3'}
                </Text>
              </View>
              <Pressable onPress={() => toggleFavorite('team', item.id)} hitSlop={8}>
                <Ionicons name="heart" size={21} color={colors.primaryLight} />
              </Pressable>
            </Pressable>
          )}
        />
      )}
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
    fontSize: 20,
    fontWeight: '800',
  },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    borderBottomWidth: 1,
    marginBottom: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  gridContent: {
    padding: 16,
    gap: 12,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  teamInfo: {
    flex: 1,
    gap: 2,
  },
  teamName: {
    fontSize: 15,
    fontWeight: '700',
  },
  teamMeta: {
    fontSize: 12,
  },
});
