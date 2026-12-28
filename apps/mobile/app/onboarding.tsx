import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientButton } from '@/src/components/GradientButton';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { APP_IMAGES } from '@/src/data/assets';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

interface OnboardingSlide {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: keyof typeof Ionicons.glyphMap;
  image: any;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 'live-tv',
    badge: 'LIVE BROADCASTS',
    title: 'Discover Live TV',
    subtitle:
      'Stream international news, live sports, kids programming, and Somali entertainment channels anywhere.',
    icon: 'tv-outline',
    image: APP_IMAGES.heroChampions,
  },
  {
    id: 'movies-series',
    badge: 'CINEMA & ORIGINALS',
    title: 'Watch Movies & Series',
    subtitle:
      'Explore a curated catalog of admin-uploaded FREE movies alongside premium blockbusters and multi-season series.',
    icon: 'film-outline',
    image: APP_IMAGES.posterMogadishu,
  },
  {
    id: 'offline-downloads',
    badge: 'OFFLINE READY',
    title: 'Download & Watch Offline',
    subtitle:
      'Save authorized movies securely to your device and watch without internet on flights, commutes, or low data.',
    icon: 'cloud-download-outline',
    image: APP_IMAGES.posterHorizon,
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { authHydrated, isAuthenticated, completeOnboarding } = useApp();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (authHydrated && isAuthenticated) {
      router.replace('/(tabs)');
    }
  }, [authHydrated, isAuthenticated, router]);

  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<OnboardingSlide>>(null);

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const nextIdx = Math.round(e.nativeEvent.contentOffset.x / width);
    setActiveIndex(Math.max(0, Math.min(SLIDES.length - 1, nextIdx)));
  };

  const finishOnboarding = () => {
    completeOnboarding();
    router.replace('/welcome');
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      finishOnboarding();
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <SomStreamLogo size="sm" showWordmark />
          <Pressable onPress={finishOnboarding} hitSlop={10}>
            <Text style={[styles.skipText, { color: colors.textSecondary }]}>Skip</Text>
          </Pressable>
        </View>

        <FlatList
          ref={listRef}
          data={SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          renderItem={({ item }) => (
            <View style={[styles.slide, { width }]}>
              <View style={[styles.visualCard, { borderColor: colors.borderAccent }]}>
                <Image
                  source={item.image}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <LinearGradient
                  colors={['rgba(8,11,24,0.12)', 'rgba(8,11,24,0.5)', '#080B18']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.iconFloatingWrap}>
                  <LinearGradient
                    colors={['#C026D3', '#7C3AED', '#2563EB']}
                    style={styles.iconFloating}>
                    <Ionicons name={item.icon} size={30} color="#FFFFFF" />
                  </LinearGradient>
                </View>
                <View style={styles.badgePill}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              </View>

              <View style={styles.copyBox}>
                <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  {item.subtitle}
                </Text>
              </View>
            </View>
          )}
        />

        <View style={styles.footer}>
          <View style={styles.dotsRow}>
            {SLIDES.map((s, idx) => (
              <View
                key={s.id}
                style={[
                  styles.dot,
                  idx === activeIndex
                    ? [styles.dotActive, { backgroundColor: colors.primary }]
                    : { backgroundColor: 'rgba(255,255,255,0.22)' },
                ]}
              />
            ))}
          </View>

          <View style={styles.btnRow}>
            {activeIndex < SLIDES.length - 1 ? (
              <>
                <GradientButton
                  title="Skip"
                  variant="secondary"
                  onPress={finishOnboarding}
                  style={styles.flexBtn}
                />
                <GradientButton
                  title="Next"
                  onPress={handleNext}
                  style={styles.flexBtn}
                  iconRight={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
                />
              </>
            ) : (
              <GradientButton
                title="Get Started"
                onPress={finishOnboarding}
                style={styles.fullBtn}
                iconRight={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
              />
            )}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
  },
  slide: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
    gap: 24,
  },
  visualCard: {
    height: '56%',
    minHeight: 280,
    borderRadius: RADII.xl,
    overflow: 'hidden',
    borderWidth: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: 20,
    gap: 12,
  },
  iconFloatingWrap: {
    borderRadius: 99,
    padding: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  iconFloating: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(124, 58, 237, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(159, 103, 255, 0.5)',
  },
  badgeText: {
    color: '#E9D5FF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  copyBox: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 20,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 24,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  flexBtn: {
    flex: 1,
  },
  fullBtn: {
    flex: 1,
  },
});
