import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function LegalScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Terms & Privacy Policy
        </Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.title, { color: colors.text }]}>1. Terms of Service</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            SomStream delivers licensed television streams, sports broadcasts, and authorized
            on-demand movies and series. Offline downloads are restricted to titles with
            explicit administrator offline distribution rights and expire according to
            licensing windows. Live TV and live sports require an active internet connection.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.title, { color: colors.text }]}>2. Privacy & Security</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            Authentication tokens are stored in encrypted device storage (Keychain / Android
            Keystore). SomStream never stores provider API secrets or payment card credentials
            inside the mobile app.
          </Text>
        </View>
      </ScrollView>
    </ScreenWrapper>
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
    fontSize: 19,
    fontWeight: '800',
  },
  scroll: {
    padding: 16,
    gap: 14,
  },
  card: {
    padding: 16,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  body: {
    fontSize: 13,
    lineHeight: 20,
  },
});
