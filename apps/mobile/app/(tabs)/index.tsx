import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { ChannelBadge } from '@/src/components/ChannelBadge';
import { GradientButton } from '@/src/components/GradientButton';
import { PosterCard } from '@/src/components/PosterCard';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { TeamCrest } from '@/src/components/TeamCrest';
import { APP_IMAGES } from '@/src/data/assets';
import {
  MOCK_HIGHLIGHTS,
  MOCK_MATCHES,
} from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

interface HeroSlide {
  id: string;
  badgeType: 'LIVE' | 'FREE' | 'SERIES';
  badgeText: string;
  title: string;
  subtitle: string;
  image: any;
  watchRoute: { pathname: any; params?: Record<string, string> };
  detailsRoute: { pathname: any; params?: Record<string, string> };
}

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    user,
    movies,
    seriesList,
    liveChannels,
    appBranding,
    catalogLoading,
    refreshCatalog,
    unreadNotificationCount,
    copy,
  } = useApp();
  const { colors } = useAppTheme();

  useFocusEffect(
    useCallback(() => {
      void refreshCatalog();
    }, [refreshCatalog])
  );

  const heroSlides = useMemo<HeroSlide[]>(() => {
    const firstChannel = liveChannels[0];
    const newestMovie = movies[0];
    const firstSeries = seriesList[0];

    const slides: HeroSlide[] = [
      {
        id: 'hero_superstars_live',
        badgeType: 'LIVE',
        badgeText: 'LIVE M3U TV',
        title: appBranding?.heroTitle || 'World Football Superstars Live',
        subtitle:
          appBranding?.heroSubtitle ||
          'Ronaldo, Messi, Mbappe & Yamal • Watch Verified Live M3U Channels',
        image: appBranding?.homeBackgroundUrl
          ? { uri: appBranding.homeBackgroundUrl }
          : APP_IMAGES.heroChampions,
        watchRoute: firstChannel
          ? {
              pathname: '/player',
              params: {
                type: 'channel',
                id: firstChannel.id,
                title: firstChannel.name,
                subtitle: firstChannel.currentProgram,
                streamUrl: firstChannel.streamUrl,
              },
            }
          : { pathname: '/(tabs)/live' },
        detailsRoute: { pathname: '/(tabs)/live' },
      },
    ];

    if (newestMovie) {
      slides.push({
        id: `hero_movie_${newestMovie.id}`,
        badgeType: 'FREE',
        badgeText: newestMovie.accessTier === 'FREE' ? 'FREE MOVIE' : 'FEATURED',
        title: newestMovie.title,
        subtitle: `${newestMovie.genre} • ${newestMovie.durationLabel} • Watch Online or Offline`,
        image: newestMovie.backdrop,
        watchRoute: {
          pathname: '/player',
          params: {
            type: 'movie',
            id: newestMovie.id,
            title: newestMovie.title,
            streamUrl: newestMovie.streamUrl,
          },
        },
        detailsRoute: { pathname: `/movie/${newestMovie.id}` },
      });
    }

    if (firstSeries) {
      const firstEp = firstSeries.seasons?.[0]?.episodes?.[0];
      slides.push({
        id: `hero_series_${firstSeries.id}`,
        badgeType: 'SERIES',
        badgeText: 'NEW SEASON',
        title: firstSeries.title,
        subtitle: `${firstSeries.seasonsCount} Season(s) • ${firstSeries.genre}`,
        image: firstSeries.poster,
        watchRoute: firstEp
          ? {
              pathname: '/player',
              params: { type: 'episode', id: firstEp.id, seriesId: firstSeries.id },
            }
          : { pathname: `/series/${firstSeries.id}` },
        detailsRoute: { pathname: `/series/${firstSeries.id}` },
      });
    }

    return slides;
  }, [appBranding, liveChannels, movies, seriesList]);

  const [heroIndex, setHeroIndex] = useState(0);
  const heroCardWidth = Math.min(width - 32, 620);

  const handleHeroScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const stride = heroCardWidth + 12;
    const nextIdx = Math.round(e.nativeEvent.contentOffset.x / stride);
    setHeroIndex(Math.max(0, Math.min(heroSlides.length - 1, nextIdx)));
  };

  const continueWatchingMovies = movies.filter((m) => (m.continueProgress ?? 0) > 0);
  const freeMovies = movies.filter((m) => m.accessTier === 'FREE');
  const liveMatches = MOCK_MATCHES.filter((m) => m.status === 'LIVE');
  const recommendedMovies = movies.slice(0, 4);

  return (
    <ScreenWrapper edges={['top']}>
      {/* Top Navigation Bar */}
      <View style={styles.topBar}>
        <SomStreamLogo size="sm" showWordmark />
        <View style={styles.topActions}>
          <Pressable
            onPress={() => router.push('/search')}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            accessibilityLabel="Search">
            <Ionicons name="search-outline" size={20} color={colors.text} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/notifications')}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            accessibilityLabel="Notifications">
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
            {unreadNotificationCount > 0 && (
              <View style={[styles.notifBadge, { backgroundColor: colors.live }]}>
                <Text style={styles.notifCount}>{unreadNotificationCount}</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            style={[styles.avatarRing, { borderColor: colors.primary }]}
            accessibilityLabel="User profile">
            <Image source={user.avatar} style={styles.avatarImg} contentFit="cover" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}
        refreshControl={
          <RefreshControl
            refreshing={catalogLoading}
            onRefresh={() => void refreshCatalog()}
            tintColor={colors.primaryLight}
          />
        }>
        {/* Featured Hero Carousel */}
        <FlatList
          data={heroSlides}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          snapToInterval={heroCardWidth + 12}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.heroListPad}
          onMomentumScrollEnd={handleHeroScrollEnd}
          renderItem={({ item }) => (
            <View
              style={[
                styles.heroCard,
                { width: heroCardWidth, borderColor: colors.borderAccent },
              ]}>
              <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="cover" />
              <LinearGradient
                colors={['rgba(8,11,24,0.12)', 'rgba(8,11,24,0.58)', '#080B18']}
                locations={[0, 0.55, 1]}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.heroTopRow}>
                <View
                  style={[
                    styles.heroBadge,
                    {
                      backgroundColor:
                        item.badgeType === 'LIVE'
                          ? colors.live
                          : item.badgeType === 'FREE'
                          ? colors.success
                          : colors.primary,
                    },
                  ]}>
                  {item.badgeType === 'LIVE' && <View style={styles.liveDotWhite} />}
                  <Text style={styles.heroBadgeText}>{item.badgeText}</Text>
                </View>
              </View>

              <View style={styles.heroContent}>
                <Text style={styles.heroTitle}>{item.title}</Text>
                <Text style={styles.heroSubtitle} numberOfLines={2}>
                  {item.subtitle}
                </Text>

                <View style={styles.heroCtaRow}>
                  <GradientButton
                    title={item.badgeType === 'LIVE' ? copy.home.watchLive : copy.home.watchNow}
                    compact
                    onPress={() => router.push(item.watchRoute)}
                    iconRight={<Ionicons name="play" size={14} color="#FFFFFF" />}
                    style={styles.heroPrimaryBtn}
                  />
                  <GradientButton
                    title={copy.home.details}
                    variant="secondary"
                    compact
                    onPress={() => router.push(item.detailsRoute)}
                    style={styles.heroSecondaryBtn}
                  />
                </View>
              </View>
            </View>
          )}
        />

        {/* Hero Dots */}
        <View style={styles.heroDots}>
          {heroSlides.map((s, idx) => (
            <View
              key={s.id}
              style={[
                styles.heroDot,
                idx === heroIndex
                  ? { width: 20, backgroundColor: colors.primary }
                  : { backgroundColor: 'rgba(255,255,255,0.22)' },
              ]}
            />
          ))}
        </View>

        {/* Free Content Quick Hub */}
        <SectionHeader
          title={copy.home.freeContent}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/free-movies')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickHubRow}>
          <QuickHubTile
            icon="film-outline"
            title="Free Movies"
            subtitle="No Plan Needed"
            gradient={['#7C3AED', '#2563EB']}
            onPress={() => router.push('/free-movies')}
          />
          <QuickHubTile
            icon="football-outline"
            title="Live Scores"
            subtitle="Real-Time Feed"
            gradient={['#059669', '#2563EB']}
            onPress={() => router.push('/(tabs)/sports')}
          />
          <QuickHubTile
            icon="cloud-download-outline"
            title="Offline Vault"
            subtitle="Saved Movies"
            gradient={['#9333EA', '#C026D3']}
            onPress={() => router.push('/downloads')}
          />
          <QuickHubTile
            icon="tv-outline"
            title="Free Live TV"
            subtitle="Open Channels"
            gradient={['#EA580C', '#DC2626']}
            onPress={() => router.push('/(tabs)/live')}
          />
        </ScrollView>

        {/* 1. Continue Watching */}
        <SectionHeader
          title={copy.home.continueWatching}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/watch-history')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {continueWatchingMovies.map((movie) => (
            <PosterCard
              key={movie.id}
              title={movie.title}
              poster={movie.poster}
              year={movie.releaseYear}
              genre={movie.genre}
              durationOrSeasons={movie.durationLabel}
              rating={movie.rating}
              accessTier={movie.accessTier}
              progress={movie.continueProgress}
              onPress={() => router.push(`/movie/${movie.id}`)}
            />
          ))}
        </ScrollView>

        {/* 2. Live Now */}
        <SectionHeader
          title={copy.home.liveNow}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/sports')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {liveMatches.map((match) => (
            <Pressable
              key={match.id}
              onPress={() => router.push(`/match/${match.id}`)}
              style={[
                styles.liveMatchCard,
                { backgroundColor: colors.surface, borderColor: 'rgba(239,68,68,0.35)' },
              ]}>
              <View style={styles.liveCardTop}>
                <View style={[styles.livePill, { backgroundColor: 'rgba(239,68,68,0.18)' }]}>
                  <View style={[styles.liveDot, { backgroundColor: colors.live }]} />
                  <Text style={[styles.livePillText, { color: colors.live }]}>
                    {match.minuteOrTime}
                  </Text>
                </View>
                <Text style={[styles.compLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  {match.competition}
                </Text>
              </View>

              <View style={styles.liveScoreRow}>
                <View style={styles.liveTeamCol}>
                  <TeamCrest
                    shortName={match.homeTeam.shortName}
                    primaryColor={match.homeTeam.primaryColor}
                    secondaryColor={match.homeTeam.secondaryColor}
                    size={32}
                  />
                  <Text style={[styles.liveTeamName, { color: colors.text }]} numberOfLines={1}>
                    {match.homeTeam.shortName}
                  </Text>
                </View>

                <Text style={[styles.liveScoreBig, { color: colors.text }]}>
                  {match.homeScore} : {match.awayScore}
                </Text>

                <View style={styles.liveTeamCol}>
                  <TeamCrest
                    shortName={match.awayTeam.shortName}
                    primaryColor={match.awayTeam.primaryColor}
                    secondaryColor={match.awayTeam.secondaryColor}
                    size={32}
                  />
                  <Text style={[styles.liveTeamName, { color: colors.text }]} numberOfLines={1}>
                    {match.awayTeam.shortName}
                  </Text>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* 3. Popular TV Channels */}
        <SectionHeader
          title={copy.home.popularChannels}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/live')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {liveChannels.slice(0, 8).map((ch) => (
            <Pressable
              key={ch.id}
              onPress={() =>
                router.push({
                  pathname: '/player',
                  params: {
                    type: 'channel',
                    id: ch.id,
                    title: ch.name,
                    subtitle: ch.currentProgram,
                    streamUrl: ch.streamUrl,
                  },
                })
              }
              style={[
                styles.channelTile,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.channelTileHeader}>
                <ChannelBadge
                  shortCode={ch.shortCode}
                  primaryColor={ch.brandColor}
                  secondaryColor={ch.secondaryColor}
                  size={44}
                />
                <View style={[styles.liveDotBadge, { backgroundColor: 'rgba(239,68,68,0.16)' }]}>
                  <View style={[styles.liveDot, { backgroundColor: colors.live }]} />
                  <Text style={[styles.liveTiny, { color: colors.live }]}>LIVE</Text>
                </View>
              </View>
              <Text style={[styles.channelTileName, { color: colors.text }]} numberOfLines={1}>
                {ch.name}
              </Text>
              <Text style={[styles.channelTileMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                {ch.category} • {ch.country}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* 4. Free Movies */}
        <SectionHeader
          title={copy.home.freeMovies}
          badgeText="FREE"
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/free-movies')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {freeMovies.map((movie) => (
            <PosterCard
              key={movie.id}
              title={movie.title}
              poster={movie.poster}
              year={movie.releaseYear}
              genre={movie.genre}
              durationOrSeasons={movie.durationLabel}
              rating={movie.rating}
              accessTier={movie.accessTier}
              onPress={() => router.push(`/movie/${movie.id}`)}
            />
          ))}
        </ScrollView>

        {/* 5. Trending Movies */}
        <SectionHeader
          title={copy.home.trendingMovies}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/movies')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {movies.slice().reverse().map((movie) => (
            <PosterCard
              key={`tr_${movie.id}`}
              title={movie.title}
              poster={movie.poster}
              year={movie.releaseYear}
              genre={movie.genre}
              durationOrSeasons={movie.durationLabel}
              rating={movie.rating}
              accessTier={movie.accessTier}
              onPress={() => router.push(`/movie/${movie.id}`)}
            />
          ))}
        </ScrollView>

        {/* 6. Popular Series */}
        <SectionHeader
          title={copy.home.popularSeries}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/movies')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {seriesList.map((series) => (
            <PosterCard
              key={series.id}
              title={series.title}
              poster={series.poster}
              year={series.releaseYear}
              genre={series.genre}
              durationOrSeasons={`${series.seasonsCount} Seasons`}
              rating={series.rating}
              accessTier={series.accessTier}
              onPress={() => router.push(`/series/${series.id}`)}
            />
          ))}
        </ScrollView>

        {/* 7. Sports Highlights */}
        <SectionHeader
          title={copy.home.sportsHighlights}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/sports')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {MOCK_HIGHLIGHTS.map((hl) => (
            <Pressable
              key={hl.id}
              onPress={() =>
                router.push({ pathname: '/player', params: { type: 'highlight', id: hl.id } })
              }
              style={[
                styles.highlightCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.hlThumbWrap}>
                <Image source={hl.thumbnail} style={StyleSheet.absoluteFill} contentFit="cover" />
                <LinearGradient
                  colors={['transparent', 'rgba(8,11,24,0.8)']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.hlPlayBtn}>
                  <Ionicons name="play" size={16} color="#FFFFFF" />
                </View>
                <View style={styles.hlDuration}>
                  <Text style={styles.hlDurationText}>{hl.durationLabel}</Text>
                </View>
              </View>
              <View style={styles.hlBody}>
                <Text style={[styles.hlTitle, { color: colors.text }]} numberOfLines={2}>
                  {hl.title}
                </Text>
                <Text style={[styles.hlMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                  {hl.competition} • {hl.viewsLabel}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* 8. Recommended for You */}
        <SectionHeader
          title={copy.home.recommended}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/movies')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.horizontalRow, { paddingBottom: 24 }]}>
          {recommendedMovies.map((movie) => (
            <PosterCard
              key={`rec_${movie.id}`}
              title={movie.title}
              poster={movie.poster}
              year={movie.releaseYear}
              genre={movie.genre}
              durationOrSeasons={movie.durationLabel}
              rating={movie.rating}
              accessTier={movie.accessTier}
              onPress={() => router.push(`/movie/${movie.id}`)}
            />
          ))}
        </ScrollView>
      </ScrollView>
    </ScreenWrapper>
  );
}

function QuickHubTile({
  icon,
  title,
  subtitle,
  gradient,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  gradient: readonly [string, string];
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickTile,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && { opacity: 0.86 },
      ]}>
      <LinearGradient colors={gradient} style={styles.quickIconCircle}>
        <Ionicons name={icon} size={20} color="#FFFFFF" />
      </LinearGradient>
      <Text style={[styles.quickTitle, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[styles.quickSub, { color: colors.textSecondary }]} numberOfLines={1}>
        {subtitle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  notifCount: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  avatarRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  scrollBody: {
    paddingBottom: 20,
  },
  heroListPad: {
    paddingHorizontal: 16,
    gap: 12,
  },
  heroCard: {
    height: 224,
    borderRadius: RADII.xl,
    overflow: 'hidden',
    borderWidth: 1,
    justifyContent: 'space-between',
    padding: 16,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDotWhite: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroContent: {
    gap: 6,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '500',
  },
  heroCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  heroPrimaryBtn: {
    minWidth: 130,
  },
  heroSecondaryBtn: {
    minWidth: 96,
  },
  heroDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    marginBottom: 18,
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  quickHubRow: {
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 22,
  },
  quickTile: {
    width: 112,
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: 6,
  },
  quickIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  quickSub: {
    fontSize: 10,
    fontWeight: '500',
  },
  horizontalRow: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 22,
  },
  liveMatchCard: {
    width: 244,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  liveCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  livePillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  compLabel: {
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  liveScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveTeamCol: {
    alignItems: 'center',
    gap: 4,
    width: 68,
  },
  liveTeamName: {
    fontSize: 12,
    fontWeight: '700',
  },
  liveScoreBig: {
    fontSize: 22,
    fontWeight: '800',
  },
  channelTile: {
    width: 158,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  channelTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveDotBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  liveTiny: {
    fontSize: 9,
    fontWeight: '800',
  },
  channelTileName: {
    fontSize: 14,
    fontWeight: '700',
  },
  channelTileMeta: {
    fontSize: 11,
    fontWeight: '500',
  },
  highlightCard: {
    width: 240,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hlThumbWrap: {
    height: 126,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hlPlayBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(124, 58, 237, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hlDuration: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(8, 11, 24, 0.82)',
  },
  hlDurationText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  hlBody: {
    padding: 10,
    gap: 4,
  },
  hlTitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
  },
  hlMeta: {
    fontSize: 11,
  },
});
