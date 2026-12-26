import { Ionicons } from '@expo/vector-icons';
import { useEvent, useEventListener } from 'expo';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoSource, VideoView } from 'expo-video';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  GestureResponderEvent,
  LayoutChangeEvent,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { ChannelBadge } from '@/src/components/ChannelBadge';
import { ChannelCard } from '@/src/components/ChannelCard';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { APP_IMAGES, SAFE_SAMPLE_STREAMS } from '@/src/data/assets';
import {
  MOCK_HIGHLIGHTS,
  MOCK_MOVIES,
  MOCK_SERIES,
} from '@/src/data/mockData';
import { apiClient } from '@/src/services/api/client';
import { canPlayOfflineDownload } from '@/src/services/downloads/downloadManager';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';
import { parseExternalLiveUrl } from '@/src/utils/streamEmbed';

const QUALITIES = ['Auto (ABR)', '1080p HD', '720p', '480p', '360p'] as const;
const SUBTITLES = ['Off', 'English', 'Somali', 'Arabic'] as const;
const AUDIO_TRACKS = ['Original', 'Somali Commentary', 'English'] as const;
const SPEEDS = [0.75, 1.0, 1.25, 1.5, 2.0] as const;
const VOLUMES = [
  { label: '100% (Max)', value: 1.0 },
  { label: '75%', value: 0.75 },
  { label: '50%', value: 0.5 },
  { label: '25% (Quiet)', value: 0.25 },
  { label: 'Mute (0%)', value: 0 },
] as const;

const CAPTION_PREVIEW: Record<string, string> = {
  English: 'Welcome to SomStream — Enjoy crystal-clear live & on-demand streaming.',
  Somali: 'Ku soo dhawoow SomStream — Daawo ciyaaraha tooska ah iyo aflaanta tayada sare leh.',
  Arabic: 'مرحباً بكم في SomStream — استمتع بالبث المباشر والأفلام بجودة عالية.',
};

type LiveTab = 'Channels' | 'EPG' | 'Related';
type PickerKind = 'quality' | 'subtitles' | 'audio' | 'speed' | 'volume' | null;

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function VideoPlayerScreen() {
  const router = useRouter();
  const {
    type = 'channel',
    id = 'ch_somsport_1',
    seriesId,
    offline,
    streamUrl: paramStreamUrl,
    title: paramTitle,
    subtitle: paramSubtitle,
  } = useLocalSearchParams<{
    type?: 'channel' | 'movie' | 'trailer' | 'episode' | 'highlight';
    id?: string;
    seriesId?: string;
    offline?: string;
    streamUrl?: string;
    title?: string;
    subtitle?: string;
  }>();

  const {
    isAuthenticated,
    backendConnected,
    movies,
    seriesList,
    liveChannels,
    downloads,
    isFavorite,
    toggleFavorite,
    recordWatchHistory,
  } = useApp();
  const { colors } = useAppTheme();
  const videoViewRef = useRef<VideoView>(null);

  const isLiveMode = type === 'channel';
  const isOfflineMode = offline === 'true';

  const offlineDownloadRecord = useMemo(
    () => (isOfflineMode ? downloads.find((d) => d.movieId === id) ?? null : null),
    [downloads, id, isOfflineMode]
  );

  const offlineCheck = useMemo(() => {
    if (!isOfflineMode) return { playable: true, reason: undefined };
    if (!offlineDownloadRecord) {
      return {
        playable: false,
        reason: 'Offline media file not found. Download this movie first while connected.',
      };
    }
    return canPlayOfflineDownload(offlineDownloadRecord);
  }, [isOfflineMode, offlineDownloadRecord]);

  const resolvedContent = useMemo(() => {
    if (type === 'channel') {
      const ch = liveChannels.find((c) => c.id === id) ?? liveChannels[0] ?? null;
      if (ch) {
        return {
          title: paramTitle || ch.name,
          subtitle: paramSubtitle || ch.currentProgram,
          streamUrl: paramStreamUrl || ch.streamUrl,
          channel: ch,
          movie: null,
          series: null,
          historyType: 'channel' as const,
          historyId: ch.id,
          historyImage: APP_IMAGES.heroChampions,
          nextEpisode: null,
        };
      }
      return {
        title: paramTitle || 'Live M3U Channel',
        subtitle: paramSubtitle || 'Live HLS Broadcast',
        streamUrl: paramStreamUrl || '',
        channel: {
          id,
          name: paramTitle || 'Live M3U Channel',
          shortCode: (paramTitle || 'TV').slice(0, 3).toUpperCase(),
          brandColor: '#7C3AED',
          secondaryColor: '#2563EB',
          category: 'Sports' as const,
          country: 'International',
          language: 'English',
          isLive: true,
          viewerCountLabel: 'LIVE',
          providerId: 'iptv_org',
          streamUrl: paramStreamUrl || '',
          currentProgram: paramSubtitle || 'Live Broadcast',
          epg: [],
          accessTier: 'FREE' as const,
          sourceType: 'IPTV_ORG_DEV' as const,
          isMockData: false,
        },
        movie: null,
        series: null,
        historyType: 'channel' as const,
        historyId: id,
        historyImage: APP_IMAGES.heroChampions,
        nextEpisode: null,
      };
    }
    if (type === 'episode') {
      const ser =
        seriesList.find((s) => s.id === seriesId) ??
        seriesList.find((s) => s.seasons.some((sn) => sn.episodes.some((e) => e.id === id))) ??
        MOCK_SERIES.find((s) => s.id === seriesId) ??
        seriesList[0] ??
        MOCK_SERIES[0];
      const allEps = ser.seasons.flatMap((s) => s.episodes);
      const epIdx = Math.max(
        0,
        allEps.findIndex((e) => e.id === id)
      );
      const ep = allEps[epIdx] ?? allEps[0];
      const nextEp = allEps[epIdx + 1] ?? null;
      return {
        title: paramTitle || `${ser.title} • S${ep.seasonNumber} E${ep.episodeNumber}`,
        subtitle: paramSubtitle || ep.title,
        streamUrl: paramStreamUrl || ep.streamUrl,
        channel: null,
        movie: null,
        series: ser,
        historyType: 'series' as const,
        historyId: ser.id,
        historyImage: ser.poster,
        nextEpisode: nextEp ? { ...nextEp, seriesId: ser.id } : null,
      };
    }
    if (type === 'highlight') {
      const hl = MOCK_HIGHLIGHTS.find((h) => h.id === id) ?? MOCK_HIGHLIGHTS[0];
      return {
        title: hl.title,
        subtitle: `${hl.competition} • ${hl.durationLabel}`,
        streamUrl: hl.streamUrl,
        channel: null,
        movie: null,
        series: null,
        historyType: null,
        historyId: hl.id,
        historyImage: hl.thumbnail,
        nextEpisode: null,
      };
    }
    const mov =
      movies.find((m) => m.id === id) ?? MOCK_MOVIES.find((m) => m.id === id) ?? movies[0] ?? MOCK_MOVIES[0];
    const offlineLocalUri =
      isOfflineMode &&
      offlineDownloadRecord?.localProtectedUri &&
      offlineDownloadRecord.localProtectedUri.startsWith('file://')
        ? offlineDownloadRecord.localProtectedUri
        : null;
    return {
      title: type === 'trailer' ? `${mov.title} (Trailer)` : mov.title,
      subtitle: `${mov.releaseYear} • ${mov.genre} • ${mov.durationLabel}`,
      streamUrl:
        offlineLocalUri ?? (type === 'trailer' ? mov.trailerUrl : mov.streamUrl),
      channel: null,
      movie: mov,
      series: null,
      historyType: 'movie' as const,
      historyId: mov.id,
      historyImage: mov.poster,
      nextEpisode: null,
    };
  }, [
    id,
    isOfflineMode,
    liveChannels,
    movies,
    offlineDownloadRecord,
    paramStreamUrl,
    paramSubtitle,
    paramTitle,
    seriesId,
    seriesList,
    type,
  ]);

  const [quality, setQuality] = useState<string>('720p');
  const [subtitle, setSubtitle] = useState<string>('English');
  const [audioLang, setAudioLang] = useState<string>('Original');
  const [speed, setSpeed] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(1.0);
  const [muted, setMuted] = useState(false);
  const [seekTrackWidth, setSeekTrackWidth] = useState(1);
  const [liveTab, setLiveTab] = useState<LiveTab>('Channels');
  const [picker, setPicker] = useState<PickerKind>(null);
  const [simulatedError, setSimulatedError] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [pipNotice, setPipNotice] = useState('');
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(180);
  const [authorizedStreamUrl, setAuthorizedStreamUrl] = useState<string | null>(null);
  const [entitlementError, setEntitlementError] = useState<string | null>(null);

  useEffect(() => {
    if (isOfflineMode || !isAuthenticated || !backendConnected) return;
    if (type !== 'movie' && type !== 'channel' && type !== 'episode') return;

    let active = true;
    apiClient
      .authorizePlayback(type, id, quality)
      .then((res) => {
        if (!active) return;
        setEntitlementError(null);
        if (res.playableStreamUrl && res.playableStreamUrl.startsWith('http')) {
          setAuthorizedStreamUrl(res.playableStreamUrl);
        }
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : '';
        if (
          msg.toLowerCase().includes('subscription') ||
          msg.toLowerCase().includes('not authorized') ||
          msg.toLowerCase().includes('territory') ||
          msg.toLowerCase().includes('premium')
        ) {
          setEntitlementError(msg);
        }
      });

    return () => {
      active = false;
    };
  }, [backendConnected, id, isAuthenticated, isOfflineMode, quality, type]);

  useEffect(() => {
    if (!resolvedContent.historyType) return;
    recordWatchHistory({
      contentType: resolvedContent.historyType,
      contentId: resolvedContent.historyId,
      title: resolvedContent.title,
      subtitle: resolvedContent.subtitle,
      image: resolvedContent.historyImage,
      progress: isLiveMode ? 1 : 0.15,
    });
  }, [
    isLiveMode,
    recordWatchHistory,
    resolvedContent.historyId,
    resolvedContent.historyImage,
    resolvedContent.historyType,
    resolvedContent.subtitle,
    resolvedContent.title,
  ]);

  const effectivePlaybackUri = isOfflineMode
    ? resolvedContent.streamUrl || SAFE_SAMPLE_STREAMS.bigBuckBunny
    : isLiveMode
    ? paramStreamUrl || resolvedContent.streamUrl || authorizedStreamUrl || SAFE_SAMPLE_STREAMS.bigBuckBunny
    : paramStreamUrl || authorizedStreamUrl || resolvedContent.streamUrl || SAFE_SAMPLE_STREAMS.bigBuckBunny;

  const externalStream = useMemo(
    () => (isOfflineMode ? parseExternalLiveUrl('') : parseExternalLiveUrl(effectivePlaybackUri)),
    [effectivePlaybackUri, isOfflineMode]
  );
  const isExternalEmbed =
    externalStream.kind === 'youtube' || externalStream.kind === 'facebook';

  const isHlsStream = !isExternalEmbed && effectivePlaybackUri.toLowerCase().includes('.m3u8');

  const source: VideoSource = useMemo(
    () =>
      isExternalEmbed
        ? null
        : {
            uri: effectivePlaybackUri,
            contentType: isHlsStream ? 'hls' : 'auto',
            metadata: {
              title: resolvedContent.title,
              artist: isOfflineMode ? 'SomStream Offline Sandbox' : 'SomStream Player',
            },
            useCaching: isOfflineMode,
          },
    [effectivePlaybackUri, isExternalEmbed, isHlsStream, isOfflineMode, resolvedContent.title]
  );

  const player = useVideoPlayer(source, (p) => {
    p.loop = isLiveMode;
    p.timeUpdateEventInterval = 0.5;
    if (!isExternalEmbed && offlineCheck.playable && !entitlementError) {
      p.play();
    }
  });

  const playerRef = useRef(player);
  useEffect(() => {
    playerRef.current = player;
  }, [player]);

  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status, error: playerError } = useEvent(player, 'statusChange', {
    status: player.status,
  });

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    setPositionSec(currentTime);
    if (player.duration > 0) {
      setDurationSec(player.duration);
    }
  });

  const handleTogglePlay = () => {
    if (isPlaying) playerRef.current.pause();
    else playerRef.current.play();
  };

  const handleToggleMute = () => {
    const next = !muted;
    playerRef.current.muted = next;
    setMuted(next);
  };

  const handleSetVolume = (val: number) => {
    setVolume(val);
    playerRef.current.volume = val;
    const isZero = val === 0;
    playerRef.current.muted = isZero;
    setMuted(isZero);
  };

  const handleSeekOffset = (deltaSec: number) => {
    if (isLiveMode) return;
    const next = Math.max(0, Math.min(durationSec, positionSec + deltaSec));
    playerRef.current.currentTime = next;
    setPositionSec(next);
  };

  const handleSeekBarPress = (event: GestureResponderEvent) => {
    if (isLiveMode || seekTrackWidth <= 0) return;
    const x = event.nativeEvent.locationX;
    const ratio = Math.max(0, Math.min(1, x / seekTrackWidth));
    const target = ratio * Math.max(1, durationSec);
    playerRef.current.currentTime = target;
    setPositionSec(target);
  };

  const handleSeekTrackLayout = (event: LayoutChangeEvent) => {
    setSeekTrackWidth(Math.max(1, event.nativeEvent.layout.width));
  };

  const handleReconnect = () => {
    setSimulatedError(false);
    setReconnecting(true);
    setTimeout(() => {
      setReconnecting(false);
      player.replaceAsync(source).then(() => player.play()).catch(() => {});
    }, 900);
  };

  const handlePiP = async () => {
    try {
      await videoViewRef.current?.startPictureInPicture();
      setPipNotice('Picture-in-Picture requested.');
    } catch {
      setPipNotice('Picture-in-Picture requires Android 12+ / iOS native player support.');
    }
  };

  const currentChannel = resolvedContent.channel;
  const relatedChannels = currentChannel
    ? liveChannels.filter((c) => c.id !== currentChannel.id)
    : [];

  const nextPlayableChannel = useMemo(() => {
    if (!currentChannel || liveChannels.length <= 1) return null;
    const idx = liveChannels.findIndex((c) => c.id === currentChannel.id);
    return liveChannels[(idx + 1) % liveChannels.length] ?? null;
  }, [currentChannel, liveChannels]);

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {isLiveMode ? 'Live TV' : isOfflineMode ? 'Offline Player' : 'SomStream Player'}
        </Text>
        <View style={styles.topRightIcons}>
          <Pressable onPress={handlePiP} hitSlop={8}>
            <Ionicons name="albums-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => videoViewRef.current?.enterFullscreen().catch(() => {})}
            hitSlop={8}>
            <Ionicons name="expand-outline" size={20} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {/* Video Player Surface */}
      <View style={styles.playerBox}>
        {!offlineCheck.playable || entitlementError ? (
          <View style={styles.errorOverlay}>
            <Ionicons name="lock-closed-outline" size={32} color={colors.primaryLight} />
            <Text style={styles.errorTitle}>
              {!offlineCheck.playable ? 'Offline License Unavailable' : 'Playback Restricted'}
            </Text>
            <Text style={styles.errorSub}>
              {!offlineCheck.playable ? offlineCheck.reason : entitlementError}
            </Text>
            <GradientButton
              title={!offlineCheck.playable ? 'Go to Downloads' : 'View Subscription Plans'}
              compact
              onPress={() =>
                router.push(!offlineCheck.playable ? '/downloads' : '/subscription')
              }
            />
          </View>
        ) : isExternalEmbed ? (
          <>
            <WebView
              source={{ uri: externalStream.embedUrl }}
              style={StyleSheet.absoluteFill}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              allowsFullscreenVideo
              startInLoadingState
              renderLoading={() => (
                <View style={styles.bufferingCenter}>
                  <ActivityIndicator size="large" color={colors.primaryLight} />
                  <Text style={styles.bufferingText}>
                    Loading {externalStream.label}...
                  </Text>
                </View>
              )}
            />
            <View style={styles.overlayTop} pointerEvents="box-none">
              <View
                style={[
                  styles.liveBadge,
                  {
                    backgroundColor:
                      externalStream.kind === 'youtube' ? '#DC2626' : '#1877F2',
                  },
                ]}>
                <View style={styles.whiteDot} />
                <Text style={styles.liveBadgeText}>
                  {externalStream.kind === 'youtube' ? 'YOUTUBE LIVE' : 'FACEBOOK LIVE'}
                </Text>
              </View>
              <Pressable
                onPress={() => void Linking.openURL(externalStream.originalUrl)}
                style={styles.qualityPill}>
                <Ionicons name="open-outline" size={12} color="#FFFFFF" />
                <Text style={styles.qualityPillText}>Open App</Text>
              </Pressable>
            </View>
          </>
        ) : simulatedError || playerError ? (
          <View style={styles.errorOverlay}>
            <Ionicons name="wifi-outline" size={32} color={colors.live} />
            <Text style={styles.errorTitle}>Stream Unavailable</Text>
            <Text style={styles.errorSub}>
              {playerError?.message ?? 'This M3U stream timed out or is temporarily offline.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <GradientButton title="Reconnect" compact onPress={handleReconnect} />
              {isLiveMode && nextPlayableChannel ? (
                <GradientButton
                  title="Next Channel"
                  variant="secondary"
                  compact
                  onPress={() =>
                    router.replace({
                      pathname: '/player',
                      params: {
                        type: 'channel',
                        id: nextPlayableChannel.id,
                        title: nextPlayableChannel.name,
                        subtitle: nextPlayableChannel.currentProgram,
                        streamUrl: nextPlayableChannel.streamUrl,
                      },
                    })
                  }
                />
              ) : null}
            </View>
          </View>
        ) : (
          <>
            <VideoView
              ref={videoViewRef}
              player={player}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              surfaceType="textureView"
              nativeControls={false}
              fullscreenOptions={{ enable: true }}
              allowsPictureInPicture
            />

            {/* Video Overlays */}
            <View style={styles.overlayTop}>
              <View style={styles.overlayLeftBadges}>
                {isLiveMode ? (
                  <>
                    <View style={[styles.liveBadge, { backgroundColor: colors.live }]}>
                      <View style={styles.whiteDot} />
                      <Text style={styles.liveBadgeText}>LIVE</Text>
                    </View>
                    {currentChannel && (
                      <View style={styles.viewerPill}>
                        <Ionicons name="eye" size={12} color="#FFFFFF" />
                        <Text style={styles.viewerText}>
                          {currentChannel.viewerCountLabel}
                        </Text>
                      </View>
                    )}
                  </>
                ) : (
                  <View
                    style={[
                      styles.liveBadge,
                      {
                        backgroundColor: isOfflineMode ? colors.success : colors.primary,
                      },
                    ]}>
                    <Text style={styles.liveBadgeText}>
                      {isOfflineMode ? 'OFFLINE' : 'VOD'}
                    </Text>
                  </View>
                )}
              </View>

              <Pressable
                onPress={() => setPicker('quality')}
                style={styles.qualityPill}>
                <Text style={styles.qualityPillText}>{quality}</Text>
                <Ionicons name="chevron-down" size={12} color="#FFFFFF" />
              </Pressable>
            </View>

            {(status === 'loading' || reconnecting) && (
              <View style={styles.bufferingCenter}>
                <ActivityIndicator size="large" color={colors.primaryLight} />
                <Text style={styles.bufferingText}>
                  {reconnecting ? 'Reconnecting...' : 'Buffering stream...'}
                </Text>
              </View>
            )}

            {/* Live Caption Preview when subtitles enabled */}
            {subtitle !== 'Off' && CAPTION_PREVIEW[subtitle] ? (
              <View style={styles.captionOverlay} pointerEvents="none">
                <Text style={styles.captionText}>{CAPTION_PREVIEW[subtitle]}</Text>
              </View>
            ) : null}

            {/* Bottom Player Controls */}
            <View style={styles.overlayBottom}>
              <View style={styles.controlsRow}>
                <Pressable onPress={handleTogglePlay} hitSlop={10}>
                  <Ionicons
                    name={isPlaying ? 'pause' : 'play'}
                    size={24}
                    color="#FFFFFF"
                  />
                </Pressable>

                {!isLiveMode && (
                  <>
                    <Pressable onPress={() => handleSeekOffset(-10)} hitSlop={8}>
                      <Ionicons name="play-back" size={19} color="#FFFFFF" />
                    </Pressable>
                    <Pressable onPress={() => handleSeekOffset(10)} hitSlop={8}>
                      <Ionicons name="play-forward" size={19} color="#FFFFFF" />
                    </Pressable>
                  </>
                )}

                <View style={styles.seekWrap}>
                  <Pressable
                    onLayout={handleSeekTrackLayout}
                    onPress={handleSeekBarPress}
                    style={styles.seekHitArea}
                    accessibilityLabel="Seek video timeline">
                    <View style={styles.seekTrack}>
                      <View
                        style={[
                          styles.seekFill,
                          {
                            width: isLiveMode
                              ? '100%'
                              : `${Math.min(
                                  100,
                                  Math.round((positionSec / Math.max(1, durationSec)) * 100)
                                )}%`,
                            backgroundColor: isLiveMode ? colors.live : colors.primary,
                          },
                        ]}
                      />
                    </View>
                  </Pressable>
                  {!isLiveMode && (
                    <Text style={styles.timeReadout}>
                      {formatSeconds(positionSec)} / {formatSeconds(durationSec)}
                    </Text>
                  )}
                </View>

                <Pressable
                  onPress={handleToggleMute}
                  onLongPress={() => setPicker('volume')}
                  hitSlop={8}>
                  <Ionicons
                    name={muted || volume === 0 ? 'volume-mute' : volume < 0.5 ? 'volume-low' : 'volume-high'}
                    size={20}
                    color="#FFFFFF"
                  />
                </Pressable>
              </View>
            </View>
          </>
        )}
      </View>

      {/* Media Control Chips (Subtitles, Audio, Quality, Speed, Reconnect Demo) */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}>
          <ControlChip
            icon="closed-captioning-outline"
            label={`Sub: ${subtitle}`}
            onPress={() => setPicker('subtitles')}
          />
          <ControlChip
            icon="musical-notes-outline"
            label={`Audio: ${audioLang}`}
            onPress={() => setPicker('audio')}
          />
          <ControlChip
            icon="settings-outline"
            label={`Quality: ${quality}`}
            onPress={() => setPicker('quality')}
          />
          <ControlChip
            icon={muted || volume === 0 ? 'volume-mute-outline' : 'volume-high-outline'}
            label={`Vol: ${muted ? '0%' : `${Math.round(volume * 100)}%`}`}
            onPress={() => setPicker('volume')}
          />
          {!isLiveMode && (
            <ControlChip
              icon="speedometer-outline"
              label={`Speed: ${speed}x`}
              onPress={() => setPicker('speed')}
            />
          )}
          {isLiveMode && (
            <ControlChip
              icon="refresh-outline"
              label={simulatedError ? 'Reconnect' : 'Test Network Drop'}
              onPress={() =>
                simulatedError ? handleReconnect() : setSimulatedError(true)
              }
            />
          )}
        </ScrollView>
      </View>

      {pipNotice ? (
        <Text style={[styles.pipNote, { color: colors.textSecondary }]}>{pipNotice}</Text>
      ) : null}

      {/* Details & Tabs Below Player */}
      {isLiveMode && currentChannel ? (
        <View style={styles.liveBody}>
          <View style={styles.channelBannerRow}>
            <ChannelBadge
              shortCode={currentChannel.shortCode}
              primaryColor={currentChannel.brandColor}
              secondaryColor={currentChannel.secondaryColor}
              size={44}
            />
            <View style={styles.channelTitleCol}>
              <Text style={[styles.channelName, { color: colors.text }]}>
                {currentChannel.name}
              </Text>
              <Text style={[styles.channelProg, { color: colors.textSecondary }]} numberOfLines={1}>
                {currentChannel.currentProgram}
              </Text>
            </View>
            <Pressable
              onPress={() => toggleFavorite('channel', currentChannel.id)}
              hitSlop={10}>
              <Ionicons
                name={isFavorite('channel', currentChannel.id) ? 'heart' : 'heart-outline'}
                size={22}
                color={
                  isFavorite('channel', currentChannel.id)
                    ? colors.primaryLight
                    : colors.textSecondary
                }
              />
            </Pressable>
          </View>

          {/* Segmented Tabs: Channels | EPG | Related */}
          <View style={[styles.segTabs, { borderColor: colors.border }]}>
            {(['Channels', 'EPG', 'Related'] as LiveTab[]).map((tab) => {
              const active = liveTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setLiveTab(tab)}
                  style={[
                    styles.segTab,
                    active && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
                  ]}>
                  <Text
                    style={[
                      styles.segTabText,
                      { color: active ? colors.text : colors.textSecondary },
                    ]}>
                    {tab}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView contentContainerStyle={styles.tabContent}>
            {liveTab === 'Channels' &&
              liveChannels.map((ch) => (
                <ChannelCard
                  key={ch.id}
                  channel={ch}
                  isActive={ch.id === currentChannel.id}
                  isFavorite={isFavorite('channel', ch.id)}
                  onToggleFavorite={() => toggleFavorite('channel', ch.id)}
                  onPress={() =>
                    router.replace({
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
                />
              ))}

            {liveTab === 'EPG' &&
              currentChannel.epg.map((prog) => (
                <View
                  key={prog.id}
                  style={[
                    styles.epgCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: prog.isLiveNow ? colors.primary : colors.border,
                    },
                  ]}>
                  <View style={styles.epgHeader}>
                    <Text style={[styles.epgTime, { color: colors.primaryLight }]}>
                      {prog.startTime} - {prog.endTime}
                    </Text>
                    {prog.isLiveNow && (
                      <View style={[styles.epgLiveChip, { backgroundColor: colors.live }]}>
                        <Text style={styles.epgLiveText}>ON AIR</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.epgTitle, { color: colors.text }]}>{prog.title}</Text>
                  <Text style={[styles.epgDesc, { color: colors.textSecondary }]}>
                    {prog.description}
                  </Text>
                </View>
              ))}

            {liveTab === 'Related' &&
              relatedChannels
                .filter((c) => c.category === currentChannel.category || c.accessTier === 'FREE')
                .map((ch) => (
                  <ChannelCard
                    key={ch.id}
                    channel={ch}
                    isFavorite={isFavorite('channel', ch.id)}
                    onToggleFavorite={() => toggleFavorite('channel', ch.id)}
                    onPress={() =>
                      router.replace({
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
                  />
                ))}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.vodBody}>
          <View style={styles.vodHeaderRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.vodTitle, { color: colors.text }]}>
                {resolvedContent.title}
              </Text>
              <Text style={[styles.vodSub, { color: colors.textSecondary }]}>
                {resolvedContent.subtitle}
              </Text>
            </View>
            {(resolvedContent.movie || resolvedContent.series) && (
              <Pressable
                onPress={() => {
                  if (resolvedContent.movie) toggleFavorite('movie', resolvedContent.movie.id);
                  else if (resolvedContent.series) toggleFavorite('series', resolvedContent.series.id);
                }}
                style={[styles.vodFavBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons
                  name={
                    (resolvedContent.movie && isFavorite('movie', resolvedContent.movie.id)) ||
                    (resolvedContent.series && isFavorite('series', resolvedContent.series.id))
                      ? 'heart'
                      : 'heart-outline'
                  }
                  size={20}
                  color={colors.primaryLight}
                />
              </Pressable>
            )}
          </View>

          {resolvedContent.nextEpisode && (
            <View
              style={[
                styles.nextEpCard,
                { backgroundColor: colors.surface, borderColor: colors.borderAccent },
              ]}>
              <View style={styles.nextEpInfo}>
                <Text style={[styles.nextEpLabel, { color: colors.primaryLight }]}>
                  NEXT EPISODE
                </Text>
                <Text style={[styles.nextEpTitle, { color: colors.text }]}>
                  S{resolvedContent.nextEpisode.seasonNumber} E
                  {resolvedContent.nextEpisode.episodeNumber}:{' '}
                  {resolvedContent.nextEpisode.title}
                </Text>
              </View>
              <GradientButton
                title="Play Next"
                compact
                onPress={() =>
                  router.replace({
                    pathname: '/player',
                    params: {
                      type: 'episode',
                      id: resolvedContent.nextEpisode!.id,
                      seriesId: resolvedContent.nextEpisode!.seriesId,
                    },
                  })
                }
              />
            </View>
          )}
        </ScrollView>
      )}

      {/* Selection Modal */}
      <Modal
        visible={picker !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPicker(null)}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.backgroundSecondary, borderColor: colors.border },
            ]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {picker === 'quality'
                ? 'Video Quality'
                : picker === 'subtitles'
                ? 'Subtitles'
                : picker === 'audio'
                ? 'Audio Language'
                : picker === 'volume'
                ? 'Volume Level'
                : 'Playback Speed'}
            </Text>

            {picker === 'quality' &&
              QUALITIES.map((q) => (
                <ModalOption
                  key={q}
                  label={q}
                  selected={quality === q}
                  onPress={() => {
                    setQuality(q);
                    setPicker(null);
                  }}
                />
              ))}

            {picker === 'subtitles' &&
              SUBTITLES.map((s) => (
                <ModalOption
                  key={s}
                  label={s}
                  selected={subtitle === s}
                  onPress={() => {
                    setSubtitle(s);
                    setPicker(null);
                  }}
                />
              ))}

            {picker === 'audio' &&
              AUDIO_TRACKS.map((a) => (
                <ModalOption
                  key={a}
                  label={a}
                  selected={audioLang === a}
                  onPress={() => {
                    setAudioLang(a);
                    setPicker(null);
                  }}
                />
              ))}

            {picker === 'speed' &&
              SPEEDS.map((sp) => (
                <ModalOption
                  key={sp}
                  label={`${sp}x`}
                  selected={speed === sp}
                  onPress={() => {
                    setSpeed(sp);
                    player.playbackRate = sp;
                    setPicker(null);
                  }}
                />
              ))}

            {picker === 'volume' &&
              VOLUMES.map((vol) => (
                <ModalOption
                  key={vol.label}
                  label={vol.label}
                  selected={muted ? vol.value === 0 : Math.abs(volume - vol.value) < 0.05}
                  onPress={() => {
                    handleSetVolume(vol.value);
                    setPicker(null);
                  }}
                />
              ))}
          </View>
        </Pressable>
      </Modal>
    </ScreenWrapper>
  );
}

function ControlChip({
  icon,
  label,
  onPress,
}: {
  icon: any;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.controlChip,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <Ionicons name={icon} size={14} color={colors.primaryLight} />
      <Text style={[styles.controlChipText, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function ModalOption({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.modalOption,
        selected && { backgroundColor: 'rgba(124, 58, 237, 0.2)' },
      ]}>
      <Text style={[styles.modalOptionText, { color: colors.text }]}>{label}</Text>
      {selected && <Ionicons name="checkmark" size={18} color={colors.primaryLight} />}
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
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 12,
  },
  topRightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  playerBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#04060E',
    justifyContent: 'space-between',
  },
  errorOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  errorSub: {
    color: '#9CA3AF',
    fontSize: 12,
    textAlign: 'center',
  },
  overlayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  overlayLeftBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  whiteDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  liveBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  viewerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(8, 11, 24, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  viewerText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  qualityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(8, 11, 24, 0.75)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  qualityPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  bufferingCenter: {
    alignItems: 'center',
    gap: 6,
  },
  bufferingText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
  },
  captionOverlay: {
    alignSelf: 'center',
    backgroundColor: 'rgba(8, 11, 24, 0.78)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    marginHorizontal: 16,
    marginBottom: 4,
  },
  captionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  overlayBottom: {
    backgroundColor: 'rgba(8, 11, 24, 0.65)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  seekWrap: {
    flex: 1,
    gap: 3,
  },
  seekHitArea: {
    paddingVertical: 6,
  },
  seekTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  seekFill: {
    height: '100%',
  },
  timeReadout: {
    color: '#E5E7EB',
    fontSize: 10,
    fontWeight: '600',
  },
  chipsScroll: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  controlChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  controlChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pipNote: {
    paddingHorizontal: 16,
    fontSize: 11,
    marginBottom: 4,
  },
  liveBody: {
    flex: 1,
  },
  channelBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  channelTitleCol: {
    flex: 1,
    gap: 2,
  },
  channelName: {
    fontSize: 16,
    fontWeight: '700',
  },
  channelProg: {
    fontSize: 12,
  },
  segTabs: {
    flexDirection: 'row',
    marginHorizontal: 16,
    borderBottomWidth: 1,
  },
  segTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  segTabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  tabContent: {
    padding: 16,
    gap: 10,
    paddingBottom: 28,
  },
  epgCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 5,
  },
  epgHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  epgTime: {
    fontSize: 12,
    fontWeight: '700',
  },
  epgLiveChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  epgLiveText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  epgTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  epgDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  vodBody: {
    padding: 16,
    gap: 12,
  },
  vodHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  vodFavBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vodTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  vodSub: {
    fontSize: 13,
  },
  nextEpCard: {
    marginTop: 8,
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nextEpInfo: {
    flex: 1,
    gap: 3,
  },
  nextEpLabel: {
    fontSize: 10,
    fontWeight: '800',
  },
  nextEpTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
  },
  modalOptionText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
