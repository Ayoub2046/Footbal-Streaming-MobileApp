import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { NotificationCategory, NotificationItem } from '@/src/types/domain';

const FILTERS: { label: string; key: 'all' | NotificationCategory }[] = [
  { label: 'All', key: 'all' },
  { label: 'Matches', key: 'match' },
  { label: 'Episodes', key: 'episode' },
  { label: 'Free Movies', key: 'free_movie' },
  { label: 'Teams', key: 'team' },
  { label: 'Subscription', key: 'subscription' },
];

export default function NotificationsScreen() {
  const router = useRouter();
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const { colors } = useAppTheme();

  const [filter, setFilter] = useState<'all' | NotificationCategory>('all');

  const items = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.category === filter);
  }, [filter, notifications]);

  const iconForCategory = (cat: NotificationCategory): keyof typeof Ionicons.glyphMap => {
    switch (cat) {
      case 'match':
        return 'football-outline';
      case 'episode':
        return 'albums-outline';
      case 'free_movie':
        return 'film-outline';
      case 'team':
        return 'shield-checkmark-outline';
      case 'subscription':
        return 'ribbon-outline';
    }
  };

  const handleOpen = (item: NotificationItem) => {
    markNotificationRead(item.id);
    if (item.targetRoute) {
      router.push(item.targetRoute as any);
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Notifications</Text>
        <Pressable onPress={markAllNotificationsRead} hitSlop={10}>
          <Text style={[styles.markRead, { color: colors.primaryLight }]}>Read All</Text>
        </Pressable>
      </View>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[
                  styles.filterChip,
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
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.listContent}
        ListEmptyComponent={
          <EmptyState
            iconName="notifications-off-outline"
            title="All Caught Up"
            description="No notifications in this category right now."
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => handleOpen(item)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: item.isRead ? colors.border : colors.borderAccent,
              },
              pressed && { opacity: 0.88 },
            ]}>
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: 'rgba(124, 58, 237, 0.16)' },
              ]}>
              <Ionicons
                name={iconForCategory(item.category)}
                size={20}
                color={colors.primaryLight}
              />
            </View>
            <View style={styles.bodyCol}>
              <View style={styles.titleRow}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                {!item.isRead && (
                  <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
                )}
              </View>
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                {item.body}
              </Text>
              <Text style={[styles.timeAgo, { color: colors.textMuted }]}>
                {item.timeAgo}
              </Text>
            </View>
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
  markRead: {
    fontSize: 13,
    fontWeight: '600',
  },
  filterRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyCol: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bodyText: {
    fontSize: 12,
    lineHeight: 17,
  },
  timeAgo: {
    fontSize: 11,
  },
});
