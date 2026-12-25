import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { apiClient } from '@/src/services/api/client';
import { getSupabaseConfig } from '@/src/services/supabase/client';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function AboutScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const supabaseCfg = getSupabaseConfig();

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>About SomStream</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.brandCenter}>
          <SomStreamLogo size="lg" showWordmark showTagline />
          <Text style={[styles.version, { color: colors.textMuted }]}>
            SomStream Mobile v1.0.0
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Platform Mission</Text>
          <Text style={[styles.cardBody, { color: colors.textSecondary }]}>
            SomStream brings live television channels, international sports, curated series,
            and free authorized movies together in a fast, dark-first streaming experience built
            for Somali and global audiences.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Platform Configuration
          </Text>
          <InfoLine label="Backend API" value={apiClient.isConnected() ? 'Configured (HTTPS/REST)' : 'Offline'} />
          <InfoLine
            label="Supabase Auth"
            value={supabaseCfg.isConfigured ? 'Configured' : 'Backend JWT + Supabase Ready'}
          />
          <InfoLine label="Video Engine" value="Expo Video (HLS/MP4 + App Sandbox Offline)" />
          <InfoLine label="Payments" value="Hormuud EVC Plus Merchant Adapter" />
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.infoLine}>
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  scroll: {
    padding: 16,
    gap: 16,
  },
  brandCenter: {
    alignItems: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  version: {
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    padding: 16,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardBody: {
    fontSize: 13,
    lineHeight: 20,
  },
  infoLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
  },
  infoValue: {
    fontSize: 12,
    fontWeight: '700',
  },
});
