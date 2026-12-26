import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChannelCard } from '@/src/components/ChannelCard';
import { EmptyState } from '@/src/components/EmptyState';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

const CATEGORIES = ['All', 'Favorites', 'Sports', 'News', 'Entertainment', 'Kids', 'Documentary'] as const;

export default function LiveTvScreen() {
  const router = useRouter();
  const { liveChannels, catalogLoading, refreshCatalog, isFavorite, toggleFavorite } = useApp();
  const { colors } = useAppTheme();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedCountry, setSelectedCountry] = useState<string>('All Countries');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All Languages');

  useFocusEffect(
    useCallback(() => {
      void refreshCatalog();
    }, [refreshCatalog])
  );

  // Only show live M3U8 playlist channels from Supabase (zero hardcoded/fake channels)
  const sourceChannels = useMemo(
    () => liveChannels.filter((ch) => Boolean(ch.streamUrl && ch.streamUrl.startsWith('http'))),
    [liveChannels]
  );

  const countries = useMemo(() => {
    const unique = Array.from(new Set(sourceChannels.map((c) => c.country).filter(Boolean))).sort();
    return ['All Countries', ...unique];
  }, [sourceChannels]);

  const languages = useMemo(() => {
    const unique = Array.from(
      new Set(sourceChannels.map((c) => c.language).filter((v): v is string => Boolean(v)))
    ).sort();
    return ['All Languages', ...unique];
  }, [sourceChannels]);

  const filteredChannels = useMemo(() => {
    return sourceChannels.filter((ch) => {
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        ch.name.toLowerCase().includes(q) ||
        ch.category.toLowerCase().includes(q) ||
        ch.country.toLowerCase().includes(q) ||
        (ch.language ?? '').toLowerCase().includes(q);

      const matchesCategory =
        selectedCategory === 'All'
          ? true
          : selectedCategory === 'Favorites'
          ? isFavorite('channel', ch.id)
          : ch.category === selectedCategory;

      const matchesCountry =
        selectedCountry === 'All Countries' ||
        ch.country.toLowerCase() === selectedCountry.toLowerCase();

      const chLang = ch.language ?? 'English';
      const matchesLanguage =
        selectedLanguage === 'All Languages' ||
        chLang.toLowerCase() === selectedLanguage.toLowerCase();

      return matchesQuery && matchesCategory && matchesCountry && matchesLanguage;
    });
  }, [isFavorite, query, selectedCategory, selectedCountry, selectedLanguage, sourceChannels]);

  return (
    <ScreenWrapper edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Live TV</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Verified M3U8 IPTV Playlist • Pull down to refresh
          </Text>
        </View>
        <View style={[styles.liveCountChip, { backgroundColor: 'rgba(239, 68, 68, 0.16)' }]}>
          <View style={[styles.liveDot, { backgroundColor: colors.live }]} />
          <Text style={[styles.liveCountText, { color: colors.live }]}>
            {sourceChannels.length} M3U8
          </Text>
        </View>
      </View>

      {/* Channel Search */}
      <View
        style={[
          styles.searchBox,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
        <TextInput
          placeholder="Search M3U channels by name, sport, country..."
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Category Chips */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}>
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Country Filter Chips */}
      {countries.length > 1 ? (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.chipsRow, { paddingTop: 0 }]}>
            {countries.map((country) => {
              const active = selectedCountry === country;
              return (
                <Pressable
                  key={country}
                  onPress={() => setSelectedCountry(country)}
                  style={[
                    styles.countryChip,
                    {
                      backgroundColor: active ? 'rgba(37, 99, 235, 0.22)' : 'transparent',
                      borderColor: active ? colors.accentBlue : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.countryChipText,
                      { color: active ? '#93C5FD' : colors.textMuted },
                    ]}>
                    {country}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Language Filter Chips */}
      {languages.length > 1 ? (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.chipsRow, { paddingTop: 0 }]}>
            {languages.map((lang) => {
              const active = selectedLanguage === lang;
              return (
                <Pressable
                  key={lang}
                  onPress={() => setSelectedLanguage(lang)}
                  style={[
                    styles.countryChip,
                    {
                      backgroundColor: active ? 'rgba(124, 58, 237, 0.22)' : 'transparent',
                      borderColor: active ? colors.primaryLight : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.countryChipText,
                      { color: active ? '#DDD6FE' : colors.textMuted },
                    ]}>
                    {lang}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {catalogLoading && sourceChannels.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={colors.primaryLight} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading verified M3U8 channels from Supabase...
          </Text>
        </View>
      ) : null}

      {/* Channels List */}
      <FlatList
        data={filteredChannels}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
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
            iconName="tv-outline"
            title={sourceChannels.length === 0 ? 'Loading M3U Channels' : 'No Channels Match'}
            description={
              sourceChannels.length === 0
                ? 'Pull down to reload verified M3U8 channels from Supabase.'
                : 'Try clearing your search or choosing a different category, country, or language.'
            }
            actionLabel={sourceChannels.length === 0 ? 'Reload Channels' : 'Reset Filters'}
            onActionPress={() => {
              if (sourceChannels.length === 0) {
                void refreshCatalog();
              } else {
                setQuery('');
                setSelectedCategory('All');
                setSelectedCountry('All Countries');
                setSelectedLanguage('All Languages');
              }
            }}
          />
        }
        renderItem={({ item }) => (
          <ChannelCard
            channel={item}
            isFavorite={isFavorite('channel', item.id)}
            onToggleFavorite={() => toggleFavorite('channel', item.id)}
            onPress={() =>
              router.push({
                pathname: '/player',
                params: {
                  type: 'channel',
                  id: item.id,
                  title: item.name,
                  subtitle: item.currentProgram,
                  streamUrl: item.streamUrl,
                },
              })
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
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  liveCountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  liveCountText: {
    fontSize: 11,
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  chipsRow: {
    paddingHorizontal: 16,
    paddingVertical: 5,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  countryChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  countryChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  loadingText: {
    fontSize: 12,
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 28,
  },
});
