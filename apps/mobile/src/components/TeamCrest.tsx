import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface TeamCrestProps {
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: number;
}

export function TeamCrest({
  shortName,
  primaryColor,
  secondaryColor,
  size = 38,
}: TeamCrestProps) {
  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path
          d="M20 3L35 8.5V19.5C35 28.4 28.6 34.8 20 38C11.4 34.8 5 28.4 5 19.5V8.5L20 3Z"
          fill={primaryColor}
          stroke={secondaryColor}
          strokeWidth="2"
        />
      </Svg>
      <Text
        style={[
          styles.label,
          {
            fontSize: shortName.length > 3 ? size * 0.22 : size * 0.26,
            color: '#FFFFFF',
          },
        ]}>
        {shortName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    fontWeight: '800',
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
