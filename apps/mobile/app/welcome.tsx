import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientButton } from '@/src/components/GradientButton';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { APP_IMAGES } from '@/src/data/assets';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';

export default function WelcomeScreen() {
  const router = useRouter();
  const { authHydrated, isAuthenticated, copy, signIn, appBranding } = useApp();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (authHydrated && isAuthenticated) {
      router.replace('/(tabs)');
    }
  }, [authHydrated, isAuthenticated, router]);

  const handleQuickPreview = async () => {
    if (!__DEV__) return;
    await signIn('free@somstream.demo', 'Free123!');
    router.replace('/(tabs)');
  };

  const welcomeBgSource = appBranding?.welcomeBackgroundUrl
    ? { uri: appBranding.welcomeBackgroundUrl }
    : APP_IMAGES.welcomeStadium;

  return (
    <View style={styles.root}>
      <Image
        source={welcomeBgSource}
        placeholder={APP_IMAGES.welcomeStadium}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />

      <LinearGradient
        colors={[
          'rgba(8, 11, 24, 0.85)',
          'rgba(8, 11, 24, 0.25)',
          'rgba(18, 15, 48, 0.72)',
          '#080B18',
        ]}
        locations={[0, 0.35, 0.68, 0.94]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safe}>
        <View style={styles.topBrand}>
          <SomStreamLogo size="lg" showWordmark showTagline tagline={copy.tagline} />
        </View>

        <View style={styles.bottomSection}>
          <Text style={styles.heading}>{copy.welcomeHeading}</Text>
          <Text style={styles.description}>{copy.welcomeDesc}</Text>

          <View style={styles.dots}>
            <View style={[styles.dot, styles.dotActive]} />
            <View style={styles.dot} />
            <View style={styles.dot} />
          </View>

          <View style={styles.actions}>
            <GradientButton
              title={copy.getStarted}
              onPress={() => router.push('/(auth)/register')}
              iconRight={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
            />

            <GradientButton
              title={copy.signIn}
              variant="secondary"
              onPress={() => router.push('/(auth)/login')}
            />

            {__DEV__ ? (
              <Pressable onPress={handleQuickPreview} style={styles.previewLink}>
                <Text style={[styles.previewText, { color: colors.primaryLight }]}>
                  Explore Dev Preview →
                </Text>
              </Pressable>
            ) : null}
          </View>

          <Pressable onPress={() => router.push('/legal')} style={styles.legalWrap}>
            <Text style={styles.legalText}>
              By continuing, you agree to our{' '}
              <Text style={styles.legalLink}>Terms & Privacy Policy</Text>
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B18',
  },
  safe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 16,
  },
  topBrand: {
    alignItems: 'center',
    marginTop: 10,
  },
  bottomSection: {
    alignItems: 'center',
    gap: 12,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 33,
    letterSpacing: -0.4,
  },
  description: {
    color: '#D1D5DB',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  dots: {
    flexDirection: 'row',
    gap: 7,
    marginVertical: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  dotActive: {
    width: 18,
    backgroundColor: '#FFFFFF',
  },
  actions: {
    width: '100%',
    gap: 12,
    marginTop: 6,
  },
  previewLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  previewText: {
    fontSize: 13,
    fontWeight: '600',
  },
  legalWrap: {
    paddingTop: 2,
  },
  legalText: {
    color: '#9CA3AF',
    fontSize: 11,
    textAlign: 'center',
  },
  legalLink: {
    color: '#FFFFFF',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
