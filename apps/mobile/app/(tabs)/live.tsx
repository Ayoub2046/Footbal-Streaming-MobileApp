import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChannelCard } from '@/src/components/ChannelCard';
import { EmptyState } from '@/src/components/EmptyState';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SAFE_SAMPLE_STREAMS } from '@/src/data/assets';
import { MOCK_CHANNELS } from '@/src/data/mockData';
import { apiClient } from '@/src/services/api/client';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { Channel, ChannelCategory } from '@/src/types/domain';

const CATEGORIES = ['All', 'Favorites', 'Sports', 'News', 'Entertainment', 'Kids', 'Documentary'] as const;
const COUNTRIES = ['All Countries', 'Somalia', 'UK', 'UAE', 'USA', 'Kenya', 'International'] as const;
const LANGUAGES = ['All Languages', 'Somali', 'English', 'Arabic', 'International'] as const;

const VALID_CATEGORIES = new Set<ChannelCategory>([
  'Sports',
  'News',
  'Entertainment',
  'Kids',
  'Documentary',
]);

function mapApiChannel(raw: Record<string, any>): Channel {
  const cat = VALID_CATEGORIES.has(raw.category)
    ? (raw.category as ChannelCategory)
    : 'Entertainment';

  return {
    id: String(raw.id),
    name: String(raw.name || 'Live Channel'),
    shortCode: String(raw.shortCode || raw.name?.slice(0, 3)?.toUpperCase() || 'TV'),
    brandColor: String(raw.brandColor || '#7C3AED'),
    secondaryColor: String(raw.secondaryColor || '#2563EB'),
    category: cat,
    country: String(raw.country || 'International'),
    language: String(raw.language || 'English'),
    isLive: raw.isLive !== false,
    viewerCountLabel: String(raw.viewerCountLabel || 'LIVE'),
    providerId: String(raw.providerId || 'backend'),
    streamUrl: String(raw.streamUrl || SAFE_SAMPLE_STREAMS.bigBuckBunny),
    currentProgram: String(raw.currentProgram || raw.groupTitle || 'Live Broadcast'),
    epg: Array.isArray(raw.epg) ? raw.epg : [],
    accessTier: raw.accessTier === 'PREMIUM' ? 'PREMIUM' : 'FREE',
    sourceType:
      raw.sourceType === 'IPTV_ORG_DEV' ? 'IPTV_ORG_DEV' : 'LICENSED_PROVIDER',
    isMockData: false,
  };
}

export default function LiveTvScreen() {
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useApp();
  const { colors } = useAppTheme();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedCountry, setSelectedCountry] = useState<string>('All Countries');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All Languages');

  const [backendChannels, setBackendChannels] = useState<Channel[] | null>(null);
  const [loadingChannels, setLoadingChannels] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient
      .fetchLiveChannels()
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res.items) && res.items.length > 0) {
          setBackendChannels(res.items.map(mapApiChannel));
        } else {
          setBackendChannels([]);
        }
      })
      .catch(() => {
        if (active) setBackendChannels(null);
      })
      .finally(() => {
        if (active) setLoadingChannels(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const sourceChannels = useMemo(() => {
    if (backendChannels && backendChannels.length > 0) return backendChannels;
    return MOCK_CHANNELS;
  }, [backendChannels]);

  const usingLiveBackend = Boolean(backendChannels && backendChannels.length > 0);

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

      const chLang = ch.language ?? (ch.country === 'Somalia' ? 'Somali' : 'English');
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
            {usingLiveBackend
              ? 'Backend Approved Live Catalog • Internet required'
              : 'Preview Channel Catalog • Internet required for streaming'}
          </Text>
        </View>
        <View style={[styles.liveCountChip, { backgroundColor: 'rgba(239, 68, 68, 0.16)' }]}>
          <View style={[styles.liveDot, { backgroundColor: colors.live }]} />
          <Text style={[styles.liveCountText, { color: colors.live }]}>
            {sourceChannels.length} LIVE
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
          placeholder="Search channels by name, sport, country, or language..."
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
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.chipsRow, { paddingTop: 0 }]}>
          {COUNTRIES.map((country) => {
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

      {/* Language Filter Chips */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.chipsRow, { paddingTop: 0 }]}>
          {LANGUAGES.map((lang) => {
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

      {loadingChannels ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={colors.primaryLight} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading approved channels...
          </Text>
        </View>
      ) : null}

      {/* Channels List */}
      <FlatList
        data={filteredChannels}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            iconName="tv-outline"
            title="No Channels Match"
            description="Try clearing your search or choosing a different category, country, or language."
            actionLabel="Reset Filters"
            onActionPress={() => {
              setQuery('');
              setSelectedCategory('All');
              setSelectedCountry('All Countries');
              setSelectedLanguage('All Languages');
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
