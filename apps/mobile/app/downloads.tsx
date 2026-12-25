import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { canPlayOfflineDownload } from '@/src/services/downloads/downloadManager';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { DownloadItem } from '@/src/types/domain';

type DownloadTab = 'Downloading' | 'Downloaded' | 'Expired';
const TABS: DownloadTab[] = ['Downloading', 'Downloaded', 'Expired'];

export default function DownloadsScreen() {
  const router = useRouter();
  const {
    downloads,
    usedStorageMb,
    availableStorageMb,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    deleteDownload,
    clearExpiredDownloads,
    renewDownload,
  } = useApp();
  const { colors } = useAppTheme();

  const [activeTab, setActiveTab] = useState<DownloadTab>('Downloaded');
  const [notice, setNotice] = useState('');

  const tabCounts = useMemo(
    () => ({
      Downloading: downloads.filter(
        (d) => d.status === 'downloading' || d.status === 'paused'
      ).length,
      Downloaded: downloads.filter((d) => d.status === 'completed').length,
      Expired: downloads.filter((d) => d.status === 'expired').length,
    }),
    [downloads]
  );

  const filtered = useMemo(() => {
    if (activeTab === 'Downloading') {
      return downloads.filter(
        (d) => d.status === 'downloading' || d.status === 'paused'
      );
    }
    if (activeTab === 'Downloaded') {
      return downloads.filter((d) => d.status === 'completed');
    }
    return downloads.filter((d) => d.status === 'expired');
  }, [activeTab, downloads]);

  const storageRatio = Math.min(
    1,
    usedStorageMb / Math.max(1, usedStorageMb + availableStorageMb)
  );

  const renderDownloadCard = ({ item }: { item: DownloadItem }) => {
    const playCheck = canPlayOfflineDownload(item);
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <Image source={item.poster} style={styles.poster} contentFit="cover" />

        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text style={[styles.movieTitle, { color: colors.text }]} numberOfLines={1}>
              {item.title}
            </Text>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    item.status === 'completed'
                      ? 'rgba(34, 197, 94, 0.16)'
                      : item.status === 'expired'
                      ? 'rgba(239, 68, 68, 0.16)'
                      : 'rgba(124, 58, 237, 0.16)',
                },
              ]}>
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color:
                      item.status === 'completed'
                        ? colors.success
                        : item.status === 'expired'
                        ? colors.live
                        : colors.primaryLight,
                  },
                ]}>
                {item.status.toUpperCase()}
              </Text>
            </View>
          </View>

          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {item.fileSizeLabel} • Saved {item.downloadedAt}
          </Text>

          {item.expiresAtLabel ? (
            <Text style={[styles.expiry, { color: colors.textMuted }]}>
              {item.expiresAtLabel}
            </Text>
          ) : null}

          {(item.status === 'downloading' || item.status === 'paused') && (
            <View style={styles.progressRow}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(item.progress * 100)}%`,
                      backgroundColor: colors.primary,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.percentText, { color: colors.text }]}>
                {Math.round(item.progress * 100)}%
              </Text>
            </View>
          )}

          <View style={styles.actionsRow}>
            {item.status === 'completed' && playCheck.playable ? (
              <GradientButton
                title="Play Offline"
                compact
                onPress={() =>
                  router.push({
                    pathname: '/player',
                    params: { type: 'movie', id: item.movieId, offline: 'true' },
                  })
                }
                iconLeft={<Ionicons name="play" size={14} color="#FFFFFF" />}
                style={styles.flexAction}
              />
            ) : item.status === 'downloading' ? (
              <GradientButton
                title="Pause"
                variant="secondary"
                compact
                onPress={() => pauseDownload(item.id)}
                style={styles.flexAction}
              />
            ) : item.status === 'paused' ? (
              <GradientButton
                title="Resume"
                compact
                onPress={() => resumeDownload(item.id)}
                style={styles.flexAction}
              />
            ) : (
              <GradientButton
                title="Renew License"
                variant="secondary"
                compact
                onPress={() => {
                  const res = renewDownload(item.movieId);
                  setNotice(res.message);
                  if (res.started) setActiveTab('Downloading');
                }}
                iconLeft={<Ionicons name="refresh-outline" size={14} color={colors.text} />}
                style={styles.flexAction}
              />
            )}

            <Pressable
              onPress={() =>
                item.status === 'downloading' || item.status === 'paused'
                  ? cancelDownload(item.id)
                  : deleteDownload(item.id)
              }
              style={[styles.deleteBtn, { borderColor: colors.border }]}
              accessibilityLabel="Remove download">
              <Ionicons name="trash-outline" size={17} color={colors.live} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Downloads</Text>
        <Pressable onPress={clearExpiredDownloads} hitSlop={10}>
          <Text style={[styles.clearText, { color: colors.primaryLight }]}>Clean</Text>
        </Pressable>
      </View>

      {/* Storage Summary */}
      <View
        style={[
          styles.storageCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={styles.storageTop}>
          <Text style={[styles.storageTitle, { color: colors.text }]}>
            Offline Protected Vault
          </Text>
          <Text style={[styles.storageNums, { color: colors.textSecondary }]}>
            {(usedStorageMb / 1024).toFixed(2)} GB used •{' '}
            {(availableStorageMb / 1024).toFixed(1)} GB free
          </Text>
        </View>
        <View style={styles.storageTrack}>
          <View
            style={[
              styles.storageFill,
              {
                width: `${Math.max(4, Math.round(storageRatio * 100))}%`,
                backgroundColor: colors.primary,
              },
            ]}
          />
        </View>
      </View>

      {notice ? (
        <View
          style={[
            styles.noticeBanner,
            { backgroundColor: 'rgba(124, 58, 237, 0.16)', borderColor: colors.borderAccent },
          ]}>
          <Text style={[styles.noticeBannerText, { color: colors.text }]}>{notice}</Text>
          <Pressable onPress={() => setNotice('')} hitSlop={8}>
            <Ionicons name="close" size={16} color={colors.textSecondary} />
          </Pressable>
        </View>
      ) : null}

      {/* Tabs */}
      <View style={[styles.tabsRow, { borderColor: colors.border }]}>
        {TABS.map((tab) => {
          const active = activeTab === tab;
          const count = tabCounts[tab];
          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
              ]}>
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? colors.text : colors.textSecondary },
                ]}>
                {tab} ({count})
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          filtered.length === 0 ? styles.emptyListContainer : styles.listContent
        }
        renderItem={renderDownloadCard}
        ListEmptyComponent={
          <EmptyState
            iconName="cloud-upload"
            title="No Downloads Yet"
            description="Download your favorite movies and watch them offline."
            actionLabel="Browse Movies"
            onActionPress={() => router.push('/free-movies')}
          />
        }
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
  clearText: {
    fontSize: 13,
    fontWeight: '600',
  },
  storageCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 8,
  },
  storageTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  storageTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  storageNums: {
    fontSize: 11,
    fontWeight: '500',
  },
  storageTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  storageFill: {
    height: '100%',
    borderRadius: 3,
  },
  noticeBanner: {
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noticeBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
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
    paddingVertical: 11,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 28,
  },
  emptyListContainer: {
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  poster: {
    width: 82,
    height: 118,
    borderRadius: RADII.md,
  },
  cardBody: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  movieTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
    fontWeight: '500',
  },
  expiry: {
    fontSize: 11,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  percentText: {
    fontSize: 11,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  flexAction: {
    flex: 1,
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
