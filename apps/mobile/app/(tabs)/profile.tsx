import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { TeamCrest } from '@/src/components/TeamCrest';
import { getTeamById } from '@/src/data/footballTeams';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

interface MenuItemConfig {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  label: string;
  subtitle?: string;
  onPress: () => void;
}

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    downloads,
    favoriteMovieIds,
    favoriteSeriesIds,
    favoriteChannelIds,
    favoriteTeamIds,
    watchHistory,
    copy,
    logout,
  } = useApp();
  const { colors } = useAppTheme();

  const totalFavorites =
    favoriteMovieIds.length +
    favoriteSeriesIds.length +
    favoriteChannelIds.length +
    favoriteTeamIds.length;

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out of SomStream?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/welcome');
        },
      },
    ]);
  };

  const menuItems: MenuItemConfig[] = [
    {
      icon: 'ribbon-outline',
      iconColor: colors.gold,
      label: copy.profile.mySubscription,
      subtitle: user.subscriptionExpiresAt
        ? `${user.subscriptionTier} • Active Until ${user.subscriptionExpiresAt}`
        : `${user.subscriptionTier} Plan`,
      onPress: () => router.push('/subscription'),
    },
    {
      icon: 'receipt-outline',
      iconColor: '#22C55E',
      label: 'Payment History',
      subtitle: 'Hormuud EVC Plus receipts & statuses',
      onPress: () => router.push('/payment-history'),
    },
    {
      icon: 'cloud-download-outline',
      iconColor: colors.primaryLight,
      label: copy.profile.downloads,
      subtitle: `${downloads.length} offline files`,
      onPress: () => router.push('/downloads'),
    },
    {
      icon: 'time-outline',
      iconColor: '#38BDF8',
      label: copy.profile.watchHistory,
      subtitle: `${watchHistory.length} recent items`,
      onPress: () => router.push('/watch-history'),
    },
    {
      icon: 'heart-outline',
      iconColor: '#EC4899',
      label: copy.profile.favorites,
      subtitle: `${totalFavorites} saved`,
      onPress: () => router.push('/favorites'),
    },
    {
      icon: 'person-outline',
      iconColor: '#A78BFA',
      label: copy.profile.editProfile,
      onPress: () => router.push('/edit-profile'),
    },
    {
      icon: 'settings-outline',
      iconColor: '#9CA3AF',
      label: copy.profile.settings,
      onPress: () => router.push('/settings'),
    },
    {
      icon: 'help-circle-outline',
      iconColor: '#60A5FA',
      label: copy.profile.helpSupport,
      onPress: () => router.push('/help-support'),
    },
    {
      icon: 'information-circle-outline',
      iconColor: '#34D399',
      label: copy.profile.about,
      onPress: () => router.push('/about'),
    },
  ];

  return (
    <ScreenWrapper edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {copy.profile.title}
        </Text>
        <Pressable
          onPress={() => router.push('/settings')}
          style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="settings-outline" size={20} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        {/* User Profile Hero */}
        <View style={styles.profileCard}>
          <View style={[styles.avatarRing, { borderColor: colors.primary }]}>
            <Image source={user.avatar} style={styles.avatarImg} contentFit="cover" />
          </View>

          <Text style={[styles.fullName, { color: colors.text }]}>{user.fullName}</Text>
          <View style={styles.usernameRow}>
            <Text style={[styles.username, { color: colors.textSecondary }]}>
              {user.username}
            </Text>
            <View style={[styles.planBadge, { backgroundColor: colors.primary }]}>
              <Text style={styles.planBadgeText}>{user.subscriptionTier}</Text>
            </View>
          </View>
          <Text style={[styles.email, { color: colors.textMuted }]}>{user.email}</Text>
          {user.bio ? (
            <Text style={[styles.bioText, { color: colors.textSecondary }]} numberOfLines={2}>
              {user.bio}
            </Text>
          ) : null}

          <View style={styles.profileQuickRow}>
            <Pressable
              onPress={() => router.push('/edit-profile')}
              style={[
                styles.editPillBtn,
                { backgroundColor: 'rgba(124, 58, 237, 0.18)', borderColor: colors.primary },
              ]}>
              <Ionicons name="create-outline" size={14} color={colors.primaryLight} />
              <Text style={[styles.editPillText, { color: colors.primaryLight }]}>
                Edit Profile
              </Text>
            </Pressable>

            {(() => {
              const favClub = getTeamById(user.favoriteClubId);
              if (!favClub) return null;
              return (
                <Pressable
                  onPress={() => router.push(`/team/${favClub.id}` as any)}
                  style={[
                    styles.editPillBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <TeamCrest
                    shortName={favClub.shortName}
                    primaryColor={favClub.primaryColor}
                    secondaryColor={favClub.secondaryColor}
                    size={18}
                  />
                  <Text style={[styles.editPillText, { color: colors.text }]} numberOfLines={1}>
                    {favClub.name}
                  </Text>
                </Pressable>
              );
            })()}
          </View>

          {/* Stats Strip */}
          <View style={[styles.statsRow, { borderColor: colors.border }]}>
            <Pressable style={styles.statItem} onPress={() => router.push('/favorites')}>
              <Text style={[styles.statValue, { color: colors.text }]}>{totalFavorites}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Favorites</Text>
            </Pressable>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <Pressable style={styles.statItem} onPress={() => router.push('/downloads')}>
              <Text style={[styles.statValue, { color: colors.text }]}>{downloads.length}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Downloads</Text>
            </Pressable>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <Pressable style={styles.statItem} onPress={() => router.push('/watch-history')}>
              <Text style={[styles.statValue, { color: colors.text }]}>{watchHistory.length}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Watched</Text>
            </Pressable>
          </View>
        </View>

        {/* Menu List */}
        <View style={styles.menuGroup}>
          {menuItems.map((item) => (
            <Pressable
              key={item.label}
              onPress={item.onPress}
              style={({ pressed }) => [
                styles.menuRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { opacity: 0.85 },
              ]}>
              <View
                style={[
                  styles.menuIconWrap,
                  { backgroundColor: 'rgba(124, 58, 237, 0.14)' },
                ]}>
                <Ionicons name={item.icon} size={19} color={item.iconColor} />
              </View>
              <View style={styles.menuTextCol}>
                <Text style={[styles.menuLabel, { color: colors.text }]}>{item.label}</Text>
                {item.subtitle ? (
                  <Text style={[styles.menuSubtitle, { color: colors.textSecondary }]}>
                    {item.subtitle}
                  </Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}

          <Pressable
            onPress={handleLogout}
            style={({ pressed }) => [
              styles.menuRow,
              {
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                borderColor: 'rgba(239, 68, 68, 0.25)',
                marginTop: 6,
              },
              pressed && { opacity: 0.85 },
            ]}>
            <View style={[styles.menuIconWrap, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
              <Ionicons name="log-out-outline" size={19} color={colors.live} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: colors.live }]}>
                {copy.profile.logout}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.live} />
          </Pressable>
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
    paddingVertical: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 28,
  },
  profileCard: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 6,
  },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    padding: 3,
    marginBottom: 4,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 44,
  },
  fullName: {
    fontSize: 21,
    fontWeight: '800',
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  username: {
    fontSize: 13,
    fontWeight: '500',
  },
  planBadge: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 999,
  },
  planBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  email: {
    fontSize: 12,
  },
  bioText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 2,
    maxWidth: 280,
  },
  profileQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  editPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginTop: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 28,
  },
  menuGroup: {
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
    gap: 2,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  menuSubtitle: {
    fontSize: 11,
    fontWeight: '500',
  },
});
