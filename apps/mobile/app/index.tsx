import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';

export default function SplashScreenRoute() {
  const router = useRouter();
  const { authHydrated, hasSeenOnboarding, isAuthenticated, copy } = useApp();
  const { colors } = useAppTheme();

  const [splashReady, setSplashReady] = useState(false);
  const hasNavigatedRef = useRef(false);

  const scale = useSharedValue(0.86);
  const opacity = useSharedValue(0);
  const glowScale = useSharedValue(1);

  const navigateNext = useCallback(() => {
    if (hasNavigatedRef.current) return;
    hasNavigatedRef.current = true;
    if (isAuthenticated) {
      router.replace('/(tabs)');
    } else if (!hasSeenOnboarding) {
      router.replace('/onboarding');
    } else {
      router.replace('/welcome');
    }
  }, [hasSeenOnboarding, isAuthenticated, router]);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 600 });
    scale.value = withTiming(1, { duration: 700 });
    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.16, { duration: 950 }),
        withTiming(0.96, { duration: 950 })
      ),
      -1,
      true
    );

    const timer = setTimeout(() => {
      setSplashReady(true);
    }, 950);

    return () => clearTimeout(timer);
  }, [glowScale, opacity, scale]);

  useEffect(() => {
    if (!authHydrated || !splashReady) return;
    navigateNext();
  }, [authHydrated, splashReady, navigateNext]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const glowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
  }));

  const skipNow = () => {
    if (!authHydrated) return;
    navigateNext();
  };

  return (
    <Pressable style={[styles.container, { backgroundColor: colors.background }]} onPress={skipNow}>
      <LinearGradient
        colors={['rgba(124, 58, 237, 0.28)', 'rgba(37, 99, 235, 0.10)', 'transparent']}
        style={styles.topGradient}
      />

      <Animated.View style={[styles.glowOrb, glowAnimStyle]} />

      <Animated.View style={[styles.centerWrap, logoAnimStyle]}>
        <SomStreamLogo size="lg" showWordmark showTagline tagline={copy.tagline} />
      </Animated.View>

      <View style={styles.footer}>
        <View style={styles.loadingBarTrack}>
          <LinearGradient
            colors={['#C026D3', '#7C3AED', '#2563EB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.loadingBarFill}
          />
        </View>
        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          Live TV • Sports • Movies & Series
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 360,
  },
  glowOrb: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(124, 58, 237, 0.16)',
  },
  centerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 54,
    alignItems: 'center',
    gap: 12,
  },
  loadingBarTrack: {
    width: 140,
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  loadingBarFill: {
    width: '68%',
    height: '100%',
    borderRadius: 99,
  },
  footerNote: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
});
