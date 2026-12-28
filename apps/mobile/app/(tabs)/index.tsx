import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ENRICHED_FOOTBALL_MATCHES,
  FOOTBALL_TEAMS,
  getTeamById,
} from '@/src/data/footballTeams';
import { MOCK_HIGHLIGHTS } from '@/src/data/mockData';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

interface HeroSlide {
  id: string;
  badgeType: 'LIVE' | 'MATCH' | 'FREE' | 'SERIES';
  badgeText: string;
  title: string;
  subtitle: string;
  scoreLabel?: string;
  image: any;
  primaryCta: string;
  secondaryCta: string;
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

  const liveMatches = useMemo(
    () => ENRICHED_FOOTBALL_MATCHES.filter((m) => m.status === 'LIVE'),
    []
  );

  const heroSlides = useMemo<HeroSlide[]>(() => {
    const firstChannel = liveChannels[0];
    const topMatch = liveMatches[0] ?? ENRICHED_FOOTBALL_MATCHES[0];
    const somaliMatch = ENRICHED_FOOTBALL_MATCHES.find((m) => m.id === 'match_som_1');
    const newestMovie = movies[0];
    const firstSeries = seriesList[0];

    const slides: HeroSlide[] = [
      {
        id: 'hero_superstars_live',
        badgeType: 'LIVE',
        badgeText: 'MATCHDAY LIVE',
        title: appBranding?.heroTitle || 'World Football Superstars Live',
        subtitle:
          appBranding?.heroSubtitle ||
          'Ronaldo, Messi, Mbappe & Yamal • Live TV, Lineups & Match Center',
        image: appBranding?.homeBackgroundUrl
          ? { uri: appBranding.homeBackgroundUrl }
          : APP_IMAGES.heroChampions,
        primaryCta: copy.home.watchLive,
        secondaryCta: 'Match Center',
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
        detailsRoute: { pathname: `/match/${topMatch.id}` },
      },
      {
        id: `hero_match_${topMatch.id}`,
        badgeType: 'MATCH',
        badgeText: topMatch.minuteOrTime,
        title: `${topMatch.homeTeam.name} vs ${topMatch.awayTeam.name}`,
        subtitle: `${topMatch.competition} • ${topMatch.venue}`,
        scoreLabel:
          topMatch.homeScore !== null ? `${topMatch.homeScore} - ${topMatch.awayScore}` : 'VS',
        image: topMatch.backdrop,
        primaryCta: 'Lineups & Stats',
        secondaryCta: 'Watch Live',
        watchRoute: { pathname: `/match/${topMatch.id}` },
        detailsRoute: firstChannel
          ? {
              pathname: '/player',
              params: {
                type: 'channel',
                id: firstChannel.id,
                title: firstChannel.name,
                subtitle: `${topMatch.homeTeam.name} vs ${topMatch.awayTeam.name}`,
                streamUrl: firstChannel.streamUrl,
              },
            }
          : { pathname: '/(tabs)/live' },
      },
    ];

    if (somaliMatch) {
      slides.push({
        id: `hero_somalia_${somaliMatch.id}`,
        badgeType: 'MATCH',
        badgeText: 'SOMALIA 18 REGIONS',
        title: `${somaliMatch.homeTeam.name} vs ${somaliMatch.awayTeam.name}`,
        subtitle: `${somaliMatch.venue} • Full Starting XI, Stats & Regional Commentary`,
        scoreLabel:
          somaliMatch.homeScore !== null
            ? `${somaliMatch.homeScore} - ${somaliMatch.awayScore}`
            : 'VS',
        image: APP_IMAGES.sportsArena,
        primaryCta: 'Open Match Center',
        secondaryCta: 'Live TV',
        watchRoute: { pathname: `/match/${somaliMatch.id}` },
        detailsRoute: { pathname: '/(tabs)/live' },
      });
    }

    if (newestMovie) {
      slides.push({
        id: `hero_movie_${newestMovie.id}`,
        badgeType: 'FREE',
        badgeText: newestMovie.accessTier === 'FREE' ? 'FREE MOVIE' : 'FEATURED',
        title: newestMovie.title,
        subtitle: `${newestMovie.genre} • ${newestMovie.durationLabel} • Watch Online or Offline`,
        image: newestMovie.backdrop,
        primaryCta: copy.home.watchNow,
        secondaryCta: copy.home.details,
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
        primaryCta: copy.home.watchNow,
        secondaryCta: copy.home.details,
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
  }, [appBranding, copy.home.details, copy.home.watchLive, copy.home.watchNow, liveChannels, liveMatches, movies, seriesList]);

  const [heroIndex, setHeroIndex] = useState(0);
  const heroListRef = useRef<FlatList<HeroSlide>>(null);
  const isUserDraggingRef = useRef(false);
  const heroCardWidth = Math.min(width - 32, 620);

  // Smooth auto-advancing broadcast hero pager
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const interval = setInterval(() => {
      if (isUserDraggingRef.current) return;
      setHeroIndex((prev) => {
        const next = (prev + 1) % heroSlides.length;
        heroListRef.current?.scrollToOffset({
          offset: next * (heroCardWidth + 12),
          animated: true,
        });
        return next;
      });
    }, 6000);
    return () => clearInterval(interval);
  }, [heroCardWidth, heroSlides.length]);

  const handleHeroScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    isUserDraggingRef.current = false;
    const stride = heroCardWidth + 12;
    const nextIdx = Math.round(e.nativeEvent.contentOffset.x / stride);
    setHeroIndex(Math.max(0, Math.min(heroSlides.length - 1, nextIdx)));
  };

  const jumpToHeroSlide = (idx: number) => {
    setHeroIndex(idx);
    heroListRef.current?.scrollToOffset({
      offset: idx * (heroCardWidth + 12),
      animated: true,
    });
  };

  const continueWatchingMovies = movies.filter((m) => (m.continueProgress ?? 0) > 0);
  const freeMovies = movies.filter((m) => m.accessTier === 'FREE');
  const favoriteClub = getTeamById(user.favoriteClubId);

  return (
    <ScreenWrapper edges={['top']}>
      {/* Top Broadcast Navigation Bar */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <SomStreamLogo size="sm" showWordmark />
          {favoriteClub ? (
            <Pressable
              onPress={() => router.push(`/team/${favoriteClub.id}` as any)}
              style={[
                styles.favClubMini,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <TeamCrest
                shortName={favoriteClub.shortName}
                primaryColor={favoriteClub.primaryColor}
                secondaryColor={favoriteClub.secondaryColor}
                size={18}
              />
              <Text style={[styles.favClubMiniText, { color: colors.textSecondary }]}>
                {favoriteClub.shortName}
              </Text>
            </Pressable>
          ) : null}
        </View>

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
              <View style={[styles.notifDot, { backgroundColor: colors.live }]} />
            )}
          </Pressable>

          <Pressable onPress={() => router.push('/(tabs)/profile')} style={styles.avatarWrap}>
            <Image source={user.avatar} style={styles.avatar} contentFit="cover" />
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
            colors={[colors.primary]}
          />
        }>
        {/* Broadcast Hero Pager */}
        <FlatList
          ref={heroListRef}
          data={heroSlides}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={heroCardWidth + 12}
          decelerationRate="fast"
          onScrollBeginDrag={() => {
            isUserDraggingRef.current = true;
          }}
          onMomentumScrollEnd={handleHeroScrollEnd}
          contentContainerStyle={styles.heroList}
          renderItem={({ item }) => (
            <View
              style={[
                styles.heroCard,
                { width: heroCardWidth, borderColor: colors.borderAccent },
              ]}>
              <Image
                source={item.image}
                placeholder={APP_IMAGES.heroChampions}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <LinearGradient
                colors={[
                  'rgba(8, 11, 24, 0.14)',
                  'rgba(8, 11, 24, 0.56)',
                  'rgba(8, 11, 24, 0.96)',
                ]}
                locations={[0, 0.48, 1]}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.heroTopRow}>
                <View
                  style={[
                    styles.heroBadge,
                    {
                      backgroundColor:
                        item.badgeType === 'LIVE' || item.badgeType === 'MATCH'
                          ? colors.live
                          : item.badgeType === 'FREE'
                          ? colors.success
                          : colors.primary,
                    },
                  ]}>
                  {(item.badgeType === 'LIVE' || item.badgeType === 'MATCH') && (
                    <View style={styles.badgePulseDot} />
                  )}
                  <Text style={styles.heroBadgeText}>{item.badgeText}</Text>
                </View>

                {item.scoreLabel ? (
                  <View style={styles.heroScoreChip}>
                    <Text style={styles.heroScoreText}>{item.scoreLabel}</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.heroContent}>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.heroSubtitle} numberOfLines={2}>
                  {item.subtitle}
                </Text>

                <View style={styles.heroActions}>
                  <GradientButton
                    title={item.primaryCta}
                    compact
                    onPress={() => router.push(item.watchRoute)}
                    iconRight={<Ionicons name="play" size={14} color="#FFFFFF" />}
                    style={styles.heroPrimaryBtn}
                  />
                  <GradientButton
                    title={item.secondaryCta}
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

        {/* Interactive Pager Dots */}
        <View style={styles.heroDots}>
          {heroSlides.map((s, idx) => (
            <Pressable
              key={s.id}
              onPress={() => jumpToHeroSlide(idx)}
              hitSlop={8}
              style={[
                styles.heroDot,
                idx === heroIndex
                  ? { width: 24, backgroundColor: colors.primary }
                  : { backgroundColor: 'rgba(255,255,255,0.22)' },
              ]}
            />
          ))}
        </View>

        {/* Live Matchday Scoreboard Strip */}
        <SectionHeader
          title="Live Matchday & Lineups"
          badgeText={`${liveMatches.length} LIVE`}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/sports')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {ENRICHED_FOOTBALL_MATCHES.map((match) => {
            const isLive = match.status === 'LIVE';
            return (
              <Pressable
                key={match.id}
                onPress={() => router.push(`/match/${match.id}`)}
                style={({ pressed }) => [
                  styles.liveMatchCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isLive ? 'rgba(239,68,68,0.42)' : colors.border,
                  },
                  pressed && { opacity: 0.9 },
                ]}>
                <View style={styles.liveCardTop}>
                  <View
                    style={[
                      styles.livePill,
                      {
                        backgroundColor: isLive
                          ? 'rgba(239,68,68,0.18)'
                          : 'rgba(124,58,237,0.18)',
                      },
                    ]}>
                    {isLive ? (
                      <View style={[styles.liveDot, { backgroundColor: colors.live }]} />
                    ) : null}
                    <Text
                      style={[
                        styles.livePillText,
                        { color: isLive ? colors.live : colors.primaryLight },
                      ]}>
                      {match.minuteOrTime}
                    </Text>
                  </View>
                  <Text
                    style={[styles.compLabel, { color: colors.textSecondary }]}
                    numberOfLines={1}>
                    {match.competition}
                  </Text>
                </View>

                <View style={styles.liveScoreRow}>
                  <View style={styles.liveTeamCol}>
                    <TeamCrest
                      shortName={match.homeTeam.shortName}
                      primaryColor={match.homeTeam.primaryColor}
                      secondaryColor={match.homeTeam.secondaryColor}
                      size={36}
                    />
                    <Text style={[styles.liveTeamName, { color: colors.text }]} numberOfLines={1}>
                      {match.homeTeam.shortName}
                    </Text>
                  </View>

                  <View style={styles.scoreCenterCol}>
                    <Text style={[styles.liveScoreBig, { color: colors.text }]}>
                      {match.homeScore !== null
                        ? `${match.homeScore} : ${match.awayScore}`
                        : 'VS'}
                    </Text>
                    <Text style={[styles.lineupHintText, { color: colors.primaryLight }]}>
                      Lineups • Stats
                    </Text>
                  </View>

                  <View style={styles.liveTeamCol}>
                    <TeamCrest
                      shortName={match.awayTeam.shortName}
                      primaryColor={match.awayTeam.primaryColor}
                      secondaryColor={match.awayTeam.secondaryColor}
                      size={36}
                    />
                    <Text style={[styles.liveTeamName, { color: colors.text }]} numberOfLines={1}>
                      {match.awayTeam.shortName}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Football Clubs, Lineups & W/D/L Form Carousel */}
        <SectionHeader
          title="Clubs, Lineups & Form"
          badgeText={`${FOOTBALL_TEAMS.length} TEAMS`}
          actionLabel="All Clubs"
          onActionPress={() => router.push('/(tabs)/sports')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {FOOTBALL_TEAMS.map((club) => {
            const st = club.seasonStats;
            return (
              <Pressable
                key={club.id}
                onPress={() => router.push(`/team/${club.id}` as any)}
                style={({ pressed }) => [
                  styles.clubCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && { opacity: 0.9 },
                ]}>
                <View style={styles.clubCardHeader}>
                  <TeamCrest
                    shortName={club.shortName}
                    primaryColor={club.primaryColor}
                    secondaryColor={club.secondaryColor}
                    size={42}
                  />
                  {st ? (
                    <View style={styles.clubRankPill}>
                      <Text style={styles.clubRankText}>#{st.leagueRank}</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={[styles.clubCardName, { color: colors.text }]} numberOfLines={1}>
                  {club.name}
                </Text>
                <Text style={[styles.clubCardMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                  {club.formation ?? '4-3-3'} • {club.country}
                </Text>

                {st ? (
                  <View style={styles.clubWdlMini}>
                    <Text style={[styles.wdlMiniTxt, { color: '#4ADE80' }]}>{st.wins}W</Text>
                    <Text style={[styles.wdlMiniSep, { color: colors.textMuted }]}>•</Text>
                    <Text style={[styles.wdlMiniTxt, { color: '#FBBF24' }]}>{st.draws}D</Text>
                    <Text style={[styles.wdlMiniSep, { color: colors.textMuted }]}>•</Text>
                    <Text style={[styles.wdlMiniTxt, { color: '#F87171' }]}>{st.losses}L</Text>
                  </View>
                ) : null}

                <View style={styles.clubFormRow}>
                  {(club.form ?? []).slice(0, 5).map((f, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.clubFormDot,
                        {
                          backgroundColor:
                            f === 'W' ? '#22C55E' : f === 'D' ? '#F59E0B' : '#EF4444',
                        },
                      ]}>
                      <Text style={styles.clubFormChar}>{f}</Text>
                    </View>
                  ))}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Quick Broadcast Hub */}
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
            icon="tv-outline"
            title="Live TV"
            subtitle={`${liveChannels.length} M3U Channels`}
            gradient={['#EA580C', '#DC2626']}
            onPress={() => router.push('/(tabs)/live')}
          />
          <QuickHubTile
            icon="football-outline"
            title="Match Center"
            subtitle="XI & Live Scores"
            gradient={['#059669', '#2563EB']}
            onPress={() => router.push('/(tabs)/sports')}
          />
          <QuickHubTile
            icon="film-outline"
            title="Free Movies"
            subtitle="Watch Free"
            gradient={['#7C3AED', '#2563EB']}
            onPress={() => router.push('/free-movies')}
          />
          <QuickHubTile
            icon="cloud-download-outline"
            title="Offline Vault"
            subtitle="Saved Movies"
            gradient={['#9333EA', '#C026D3']}
            onPress={() => router.push('/downloads')}
          />
        </ScrollView>

        {/* Popular Live TV Channels */}
        {liveChannels.length > 0 ? (
          <>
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
                    <View
                      style={[
                        styles.liveDotBadge,
                        { backgroundColor: 'rgba(239,68,68,0.16)' },
                      ]}>
                      <View style={[styles.liveDot, { backgroundColor: colors.live }]} />
                      <Text style={[styles.liveTiny, { color: colors.live }]}>LIVE</Text>
                    </View>
                  </View>
                  <Text
                    style={[styles.channelTileName, { color: colors.text }]}
                    numberOfLines={1}>
                    {ch.name}
                  </Text>
                  <Text
                    style={[styles.channelTileMeta, { color: colors.textSecondary }]}
                    numberOfLines={1}>
                    {ch.category} • {ch.country}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        {/* Continue Watching */}
        {continueWatchingMovies.length > 0 ? (
          <>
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
          </>
        ) : null}

        {/* Free Movies */}
        {freeMovies.length > 0 ? (
          <>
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
          </>
        ) : null}

        {/* Trending Movies */}
        {movies.length > 0 ? (
          <>
            <SectionHeader
              title={copy.home.trendingMovies}
              actionLabel={copy.home.seeAll}
              onActionPress={() => router.push('/(tabs)/movies')}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRow}>
              {movies
                .slice()
                .reverse()
                .map((movie) => (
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
          </>
        ) : null}

        {/* Popular Series */}
        {seriesList.length > 0 ? (
          <>
            <SectionHeader
              title={copy.home.popularSeries}
              actionLabel={copy.home.seeAll}
              onActionPress={() => router.push('/(tabs)/movies')}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRow}>
              {seriesList.map((ser) => (
                <PosterCard
                  key={ser.id}
                  title={ser.title}
                  poster={ser.poster}
                  year={ser.releaseYear}
                  genre={ser.genre}
                  durationOrSeasons={`${ser.seasonsCount} Season${ser.seasonsCount > 1 ? 's' : ''}`}
                  rating={ser.rating}
                  accessTier={ser.accessTier}
                  onPress={() => router.push(`/series/${ser.id}`)}
                />
              ))}
            </ScrollView>
          </>
        ) : null}

        {/* Sports Highlights */}
        <SectionHeader
          title={copy.home.sportsHighlights}
          actionLabel={copy.home.seeAll}
          onActionPress={() => router.push('/(tabs)/sports')}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}>
          {MOCK_HIGHLIGHTS.map((clip) => (
            <Pressable
              key={clip.id}
              onPress={() =>
                router.push({ pathname: '/player', params: { type: 'highlight', id: clip.id } })
              }
              style={[
                styles.hlCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.hlThumb}>
                <Image source={clip.thumbnail} style={StyleSheet.absoluteFill} contentFit="cover" />
                <View style={styles.hlPlay}>
                  <Ionicons name="play" size={16} color="#FFFFFF" />
                </View>
                <View style={styles.hlDuration}>
                  <Text style={styles.hlDurationText}>{clip.durationLabel}</Text>
                </View>
              </View>
              <View style={styles.hlBody}>
                <Text style={[styles.hlTitle, { color: colors.text }]} numberOfLines={2}>
                  {clip.title}
                </Text>
                <Text style={[styles.hlMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                  {clip.competition} • {clip.viewsLabel}
                </Text>
              </View>
            </Pressable>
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
  gradient: [string, string];
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && { opacity: 0.9 }]}>
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.quickTile}>
        <View style={styles.quickIconCircle}>
          <Ionicons name={icon} size={20} color="#FFFFFF" />
        </View>
        <Text style={styles.quickTileTitle}>{title}</Text>
        <Text style={styles.quickTileSub}>{subtitle}</Text>
      </LinearGradient>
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
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  favClubMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  favClubMiniText: {
    fontSize: 10,
    fontWeight: '800',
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
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  avatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: '#7C3AED',
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  scrollBody: {
    paddingBottom: 28,
  },
  heroList: {
    paddingHorizontal: 16,
    gap: 12,
    paddingTop: 4,
  },
  heroCard: {
    height: 244,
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
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroScoreChip: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 11, 24, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  heroScoreText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroContent: {
    gap: 6,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: '#D1D5DB',
    fontSize: 12,
    lineHeight: 17,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  heroPrimaryBtn: {
    flex: 1.2,
  },
  heroSecondaryBtn: {
    flex: 1,
  },
  heroDots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    marginBottom: 16,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  quickHubRow: {
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 20,
  },
  quickTile: {
    width: 128,
    borderRadius: RADII.lg,
    padding: 13,
    gap: 6,
  },
  quickIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTileTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  quickTileSub: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 10.5,
    fontWeight: '600',
  },
  horizontalRow: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 20,
  },
  liveMatchCard: {
    width: 244,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 13,
    gap: 12,
  },
  liveCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    fontSize: 10.5,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  liveScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveTeamCol: {
    alignItems: 'center',
    gap: 5,
    width: 64,
  },
  liveTeamName: {
    fontSize: 11,
    fontWeight: '800',
  },
  scoreCenterCol: {
    alignItems: 'center',
    gap: 2,
  },
  liveScoreBig: {
    fontSize: 21,
    fontWeight: '900',
  },
  lineupHintText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  clubCard: {
    width: 152,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  clubCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clubRankPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(124, 58, 237, 0.2)',
  },
  clubRankText: {
    color: '#C4B5FD',
    fontSize: 10,
    fontWeight: '800',
  },
  clubCardName: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  clubCardMeta: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  clubWdlMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  wdlMiniTxt: {
    fontSize: 11,
    fontWeight: '800',
  },
  wdlMiniSep: {
    fontSize: 10,
  },
  clubFormRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  clubFormDot: {
    width: 19,
    height: 19,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clubFormChar: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
  },
  channelTile: {
    width: 158,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 6,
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
    paddingVertical: 2,
    borderRadius: 999,
  },
  liveTiny: {
    fontSize: 9,
    fontWeight: '800',
  },
  channelTileName: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  channelTileMeta: {
    fontSize: 11,
  },
  hlCard: {
    width: 224,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hlThumb: {
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hlPlay: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(124, 58, 237, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hlDuration: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: 'rgba(8, 11, 24, 0.85)',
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
  },
  hlMeta: {
    fontSize: 11,
  },
});
