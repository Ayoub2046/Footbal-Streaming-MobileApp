import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeContext';

interface ScreenWrapperProps {
  children: React.ReactNode;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  style?: ViewStyle;
  withAmbientGlow?: boolean;
}

export function ScreenWrapper({
  children,
  edges = ['top'],
  style,
  withAmbientGlow = true,
}: ScreenWrapperProps) {
  const { colors, isDark } = useAppTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {withAmbientGlow && isDark && (
        <>
          <LinearGradient
            colors={['rgba(124, 58, 237, 0.20)', 'rgba(37, 99, 235, 0.06)', 'transparent']}
            style={styles.topGlow}
            pointerEvents="none"
          />
          <LinearGradient
            colors={['transparent', 'rgba(124, 58, 237, 0.14)', 'rgba(37, 99, 235, 0.12)']}
            style={styles.bottomGlow}
            pointerEvents="none"
          />
        </>
      )}
      <SafeAreaView edges={edges} style={[styles.safe, style]}>
        {children}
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
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
  },
  bottomGlow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 180,
  },
});
