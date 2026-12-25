import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';
import { RADII } from '../theme/tokens';
import { GradientButton } from './GradientButton';

export function LoadingState({ label = 'Loading SomStream...' }: { label?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

export function ErrorState({
  title = 'Connection Interrupted',
  message = 'Unable to reach the streaming service right now. Please check your internet connection.',
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.errorCard,
        { backgroundColor: colors.surface, borderColor: 'rgba(239, 68, 68, 0.35)' },
      ]}>
      <Ionicons name="cloud-offline-outline" size={34} color={colors.live} />
      <Text style={[styles.errorTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.errorMsg, { color: colors.textSecondary }]}>{message}</Text>
      {onRetry ? (
        <GradientButton title="Retry Connection" onPress={onRetry} compact />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  errorCard: {
    margin: 16,
    padding: 20,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: 10,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  errorMsg: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
