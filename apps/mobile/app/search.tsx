import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChannelCard } from '@/src/components/ChannelCard';
import { EmptyState } from '@/src/components/EmptyState';
import { MatchCard } from '@/src/components/MatchCard';
import { PosterCard } from '@/src/components/PosterCard';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { TeamCrest } from '@/src/components/TeamCrest';
import { ENRICHED_FOOTBALL_MATCHES, FOOTBALL_TEAMS } from '@/src/data/footballTeams';
import {
  MOCK_MATCHES,
  POPULAR_SEARCH_TAGS,
} from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

const SEARCH_FILTERS = ['All', 'Movies', 'Series', 'Channels', 'Sports', 'Teams'] as const;

export default function SearchScreen() {
  const router = useRouter();
  const {
    movies: allMovies,
    seriesList,
    liveChannels,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    isFavorite,
    toggleFavorite,
    reminderMatchIds,
    toggleMatchReminder,
  } = useApp();
  const { colors } = useAppTheme();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('All');

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) {
      return { movies: [], series: [], channels: [], matches: [], teams: [] };
    }
    return {
      movies:
        filter === 'All' || filter === 'Movies'
          ? allMovies.filter(
              (m) =>
                m.title.toLowerCase().includes(q) ||
                m.genre.toLowerCase().includes(q) ||
                (q.includes('free') && m.accessTier === 'FREE')
            )
          : [],
      series:
        filter === 'All' || filter === 'Series'
          ? seriesList.filter(
              (s) => s.title.toLowerCase().includes(q) || s.genre.toLowerCase().includes(q)
            )
          : [],
      channels:
        filter === 'All' || filter === 'Channels'
          ? liveChannels.filter(
              (c) =>
                c.name.toLowerCase().includes(q) ||
                c.category.toLowerCase().includes(q) ||
                c.country.toLowerCase().includes(q)
            )
          : [],
      matches:
        filter === 'All' || filter === 'Sports'
          ? [...ENRICHED_FOOTBALL_MATCHES, ...MOCK_MATCHES.filter((m) => m.sport !== 'Football')].filter(
              (m) =>
                m.competition.toLowerCase().includes(q) ||
                m.homeTeam.name.toLowerCase().includes(q) ||
                m.awayTeam.name.toLowerCase().includes(q) ||
                m.sport.toLowerCase().includes(q)
            )
          : [],
      teams:
        filter === 'All' || filter === 'Teams'
          ? FOOTBALL_TEAMS.filter(
              (t) =>
                t.name.toLowerCase().includes(q) ||
                t.league.toLowerCase().includes(q) ||
                t.country.toLowerCase().includes(q) ||
                (t.startingXI ?? []).some((p) => p.name.toLowerCase().includes(q))
            )
          : [],
    };
  }, [allMovies, filter, liveChannels, q, seriesList]);

  const totalHits =
    results.movies.length +
    results.series.length +
    results.channels.length +
    results.matches.length +
    results.teams.length;

  const suggestions = useMemo(() => {
    const pool = [
      ...FOOTBALL_TEAMS.map((t) => t.name),
      ...allMovies.map((m) => m.title),
      ...seriesList.map((s) => s.title),
      ...liveChannels.map((c) => c.name),
    ];
    if (!q) return pool.slice(0, 5);
    return pool.filter((item) => item.toLowerCase().includes(q)).slice(0, 4);
  }, [allMovies, liveChannels, q, seriesList]);

  const runSearch = (term: string) => {
    setQuery(term);
    addRecentSearch(term);
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      {/* Search Header */}
      <View style={styles.searchBarRow}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <View
          style={[
            styles.inputBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => addRecentSearch(query)}
            placeholder="Search movies, series, TV, sports, teams..."
            placeholderTextColor={colors.textMuted}
            autoFocus
            returnKeyType="search"
            style={[styles.input, { color: colors.text }]}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Filter Chips */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {SEARCH_FILTERS.map((f) => {
            const active = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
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
                  {f}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}>
        {!q ? (
          <>
            {recentSearches.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionTop}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Recent Searches
                  </Text>
                  <Pressable onPress={clearRecentSearches}>
                    <Text style={[styles.clearText, { color: colors.primaryLight }]}>
                      Clear All
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.chipsWrap}>
                  {recentSearches.map((term) => (
                    <View
                      key={term}
                      style={[
                        styles.recentChip,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}>
                      <Pressable onPress={() => runSearch(term)}>
                        <Text style={[styles.chipText, { color: colors.text }]}>{term}</Text>
                      </Pressable>
                      <Pressable onPress={() => removeRecentSearch(term)} hitSlop={6}>
                        <Ionicons name="close" size={14} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Popular Searches
              </Text>
              <View style={styles.chipsWrap}>
                {POPULAR_SEARCH_TAGS.map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => runSearch(tag)}
                    style={[
                      styles.popChip,
                      {
                        backgroundColor: 'rgba(124, 58, 237, 0.14)',
                        borderColor: colors.borderAccent,
                      },
                    ]}>
                    <Ionicons name="trending-up" size={13} color={colors.primaryLight} />
                    <Text style={[styles.chipText, { color: colors.primaryLight }]}>
                      {tag}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Suggestions</Text>
              {suggestions.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => runSearch(item)}
                  style={[styles.suggestRow, { borderColor: colors.border }]}>
                  <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                  <Text style={[styles.suggestText, { color: colors.text }]}>{item}</Text>
                  <Ionicons name="arrow-up-outline" size={15} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          </>
        ) : totalHits === 0 ? (
          <EmptyState
            iconName="search-outline"
            title="No Results Found"
            description={`No movies, series, channels, matches, or teams matched "${query}".`}
            actionLabel="Clear Search"
            onActionPress={() => {
              setQuery('');
              setFilter('All');
            }}
          />
        ) : (
          <View style={styles.resultsWrap}>
            {results.movies.length > 0 && (
              <View style={styles.group}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Movies</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hScroll}>
                  {results.movies.map((m) => (
                    <PosterCard
                      key={m.id}
                      title={m.title}
                      poster={m.poster}
                      year={m.releaseYear}
                      genre={m.genre}
                      durationOrSeasons={m.durationLabel}
                      rating={m.rating}
                      accessTier={m.accessTier}
                      onPress={() => {
                        addRecentSearch(m.title);
                        router.push(`/movie/${m.id}`);
                      }}
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {results.series.length > 0 && (
              <View style={styles.group}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Series</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hScroll}>
                  {results.series.map((s) => (
                    <PosterCard
                      key={s.id}
                      title={s.title}
                      poster={s.poster}
                      year={s.releaseYear}
                      genre={s.genre}
                      durationOrSeasons={`${s.seasonsCount}S`}
                      rating={s.rating}
                      accessTier={s.accessTier}
                      onPress={() => {
                        addRecentSearch(s.title);
                        router.push(`/series/${s.id}`);
                      }}
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {results.channels.length > 0 && (
              <View style={styles.group}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Live TV Channels
                </Text>
                {results.channels.map((ch) => (
                  <ChannelCard
                    key={ch.id}
                    channel={ch}
                    isFavorite={isFavorite('channel', ch.id)}
                    onToggleFavorite={() => toggleFavorite('channel', ch.id)}
                    onPress={() =>
                      router.push({
                        pathname: '/player',
                        params: { type: 'channel', id: ch.id },
                      })
                    }
                  />
                ))}
              </View>
            )}

            {results.matches.length > 0 && (
              <View style={styles.group}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Sports Matches
                </Text>
                {results.matches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    hasReminder={reminderMatchIds.includes(match.id)}
                    onToggleReminder={() => toggleMatchReminder(match.id)}
                    onPress={() => router.push(`/match/${match.id}`)}
                  />
                ))}
              </View>
            )}

            {results.teams.length > 0 && (
              <View style={styles.group}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Teams</Text>
                {results.teams.map((team) => {
                  const fav = isFavorite('team', team.id);
                  return (
                    <Pressable
                      key={team.id}
                      onPress={() => router.push(`/team/${team.id}` as any)}
                      style={[
                        styles.teamRow,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}>
                      <TeamCrest
                        shortName={team.shortName}
                        primaryColor={team.primaryColor}
                        secondaryColor={team.secondaryColor}
                        size={38}
                      />
                      <View style={styles.teamInfo}>
                        <Text style={[styles.teamName, { color: colors.text }]}>
                          {team.name}
                        </Text>
                        <Text style={[styles.teamMeta, { color: colors.textSecondary }]}>
                          {team.league} • {team.formation ?? '4-3-3'}
                        </Text>
                      </View>
                      <Pressable onPress={() => toggleFavorite('team', team.id)} hitSlop={8}>
                        <Ionicons
                          name={fav ? 'heart' : 'heart-outline'}
                          size={20}
                          color={fav ? colors.primaryLight : colors.textSecondary}
                        />
                      </Pressable>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
  },
  filterRow: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  body: {
    padding: 16,
    gap: 20,
    paddingBottom: 28,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  clearText: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  popChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  suggestText: {
    flex: 1,
    fontSize: 14,
  },
  resultsWrap: {
    gap: 20,
  },
  group: {
    gap: 10,
  },
  hScroll: {
    gap: 12,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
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
