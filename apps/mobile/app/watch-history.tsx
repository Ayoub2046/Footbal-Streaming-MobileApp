import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function WatchHistoryScreen() {
  const router = useRouter();
  const { watchHistory } = useApp();
  const { colors } = useAppTheme();

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Watch History</Text>
        <View style={{ width: 22 }} />
      </View>

      <FlatList
        data={watchHistory}
        keyExtractor={(i) => i.id}
        contentContainerStyle={watchHistory.length === 0 ? styles.empty : styles.list}
        ListEmptyComponent={
          <EmptyState
            iconName="time-outline"
            title="No Watch History"
            description="Movies, series, and live channels you watch will appear here."
            actionLabel="Start Watching"
            onActionPress={() => router.replace('/(tabs)')}
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push(
                item.contentType === 'movie'
                  ? `/movie/${item.contentId}`
                  : item.contentType === 'series'
                  ? `/series/${item.contentId}`
                  : { pathname: '/player', params: { type: 'channel', id: item.contentId } }
              )
            }
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Image source={item.image} style={styles.thumb} contentFit="cover" />
            <View style={styles.body}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                {item.subtitle}
              </Text>
              <Text style={[styles.time, { color: colors.textMuted }]}>{item.watchedAt}</Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.round(item.progress * 100)}%`,
                      backgroundColor: colors.primary,
                    },
                  ]}
                />
              </View>
            </View>
            <Ionicons name="play-circle" size={28} color={colors.primaryLight} />
          </Pressable>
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
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  list: {
    padding: 16,
    gap: 12,
  },
  empty: {
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  thumb: {
    width: 72,
    height: 92,
    borderRadius: RADII.md,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  sub: {
    fontSize: 12,
  },
  time: {
    fontSize: 11,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginTop: 4,
  },
  fill: {
    height: '100%',
  },
});
