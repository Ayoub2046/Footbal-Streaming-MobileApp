import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

interface ChannelBadgeProps {
  shortCode: string;
  primaryColor: string;
  secondaryColor: string;
  size?: number;
}

export function ChannelBadge({
  shortCode,
  primaryColor,
  secondaryColor,
  size = 46,
}: ChannelBadgeProps) {
  return (
    <LinearGradient
      colors={[primaryColor, secondaryColor]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
        },
      ]}>
      <Text
        style={[
          styles.code,
          { fontSize: shortCode.length > 3 ? size * 0.24 : size * 0.3 },
        ]}>
        {shortCode}
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  code: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: -0.3,
  },
});
