import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';
import { useAppTheme } from '../theme/ThemeContext';

interface SomStreamLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showTagline?: boolean;
  tagline?: string;
}

export function SomStreamLogo({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  tagline = 'Watch • Enjoy • Be Together',
}: SomStreamLogoProps) {
  const { colors } = useAppTheme();
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 56 : 42;
  const fontSize = size === 'sm' ? 17 : size === 'lg' ? 30 : 22;

  return (
    <View style={styles.wrapper}>
      <View style={size === 'sm' ? styles.inlineRow : styles.columnCenter}>
        <View
          style={[
            styles.iconGlow,
            {
              width: iconSize,
              height: iconSize,
              shadowColor: colors.primary,
            },
          ]}>
          <Svg width={iconSize} height={iconSize} viewBox="0 0 64 64" fill="none">
            <Defs>
              <SvgLinearGradient id="somLogoGrad" x1="6" y1="8" x2="58" y2="56" gradientUnits="userSpaceOnUse">
                <Stop offset="0%" stopColor="#EC4899" />
                <Stop offset="48%" stopColor="#8B5CF6" />
                <Stop offset="100%" stopColor="#2563EB" />
              </SvgLinearGradient>
            </Defs>
            <Path
              d="M16 11.8C16 7.5 20.8 4.9 24.4 7.2L53.2 25.4C56.6 27.6 56.6 32.4 53.2 34.6L24.4 52.8C20.8 55.1 16 52.5 16 48.2V11.8Z"
              stroke="url(#somLogoGrad)"
              strokeWidth="6.5"
              strokeLinejoin="round"
            />
            <Path
              d="M27 22.2L41.5 30L27 37.8V22.2Z"
              fill="url(#somLogoGrad)"
            />
          </Svg>
        </View>
        {showWordmark && (
          <View style={styles.wordmarkRow}>
            <Text style={[styles.wordmark, { color: colors.text, fontSize }]}>
              SomStream
            </Text>
            <Text style={[styles.trademark, { color: colors.textSecondary }]}>™</Text>
          </View>
        )}
      </View>
      {showTagline && (
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>{tagline}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  columnCenter: {
    alignItems: 'center',
    gap: 8,
  },
  iconGlow: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  trademark: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
    marginLeft: 1,
  },
  tagline: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
    letterSpacing: 0.3,
  },
});
