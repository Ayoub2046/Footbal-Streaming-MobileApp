import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';
import { GRADIENTS, RADII } from '../theme/tokens';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  iconRight?: React.ReactNode;
  iconLeft?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  compact?: boolean;
}

export function GradientButton({
  title,
  onPress,
  variant = 'primary',
  iconRight,
  iconLeft,
  loading = false,
  disabled = false,
  style,
  compact = false,
}: GradientButtonProps) {
  const { colors } = useAppTheme();

  const handlePress = () => {
    if (disabled || loading) return;
    Haptics.selectionAsync().catch(() => {});
    onPress();
  };

  if (variant === 'primary') {
    return (
      <Pressable
        onPress={handlePress}
        disabled={disabled || loading}
        style={({ pressed }) => [
          styles.pressable,
          pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
          disabled && { opacity: 0.55 },
          style,
        ]}>
        <LinearGradient
          colors={GRADIENTS.primaryButton}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[
            styles.gradientFill,
            compact ? styles.compactHeight : styles.regularHeight,
          ]}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <View style={styles.contentRow}>
              {iconLeft}
              <Text style={styles.primaryLabel}>{title}</Text>
              {iconRight}
            </View>
          )}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.secondaryBox,
        compact ? styles.compactHeight : styles.regularHeight,
        {
          backgroundColor:
            variant === 'secondary' ? 'rgba(23, 29, 53, 0.72)' : 'transparent',
          borderColor:
            variant === 'secondary' ? 'rgba(255, 255, 255, 0.22)' : 'transparent',
        },
        pressed && { opacity: 0.85 },
        disabled && { opacity: 0.5 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors.text} size="small" />
      ) : (
        <View style={styles.contentRow}>
          {iconLeft}
          <Text style={[styles.secondaryLabel, { color: colors.text }]}>{title}</Text>
          {iconRight}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: RADII.pill,
    overflow: 'hidden',
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  gradientFill: {
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.pill,
  },
  secondaryBox: {
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  regularHeight: {
    height: 52,
  },
  compactHeight: {
    height: 40,
    paddingHorizontal: 16,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  secondaryLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
});
