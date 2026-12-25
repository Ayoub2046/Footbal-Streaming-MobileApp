import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email = 'member@somstream.demo', flow = 'register' } = useLocalSearchParams<{
    email?: string;
    flow?: string;
  }>();
  const { colors } = useAppTheme();

  const [code, setCode] = useState('482910');
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  const handleVerify = () => {
    if (code.trim().length < 6) {
      setErrorMsg('Enter the 6-digit verification code.');
      return;
    }
    setErrorMsg('');
    if (flow === 'reset') {
      router.replace('/(auth)/reset-password');
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>

        <View style={styles.headerBlock}>
          <View style={[styles.iconBadge, { backgroundColor: 'rgba(124, 58, 237, 0.16)' }]}>
            <Ionicons name="mail-open-outline" size={30} color={colors.primaryLight} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Verify Your Email</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            We sent a 6-digit verification code to{' '}
            <Text style={{ color: colors.text, fontWeight: '700' }}>{email}</Text>
          </Text>
        </View>

        <View style={styles.codeSection}>
          <TextInput
            value={code}
            onChangeText={(text) => setCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            style={[
              styles.otpInput,
              {
                backgroundColor: colors.surface,
                borderColor: errorMsg ? colors.live : colors.primary,
                color: colors.text,
              },
            ]}
            placeholder="000000"
            placeholderTextColor={colors.textMuted}
          />
          {errorMsg ? (
            <Text style={[styles.errorText, { color: colors.live }]}>{errorMsg}</Text>
          ) : null}

          <GradientButton title="Verify & Continue" onPress={handleVerify} />

          <View style={styles.resendRow}>
            <Text style={[styles.resendLabel, { color: colors.textSecondary }]}>
              Didn’t receive a code?{' '}
            </Text>
            {secondsLeft > 0 ? (
              <Text style={[styles.timerText, { color: colors.textMuted }]}>
                Resend in {secondsLeft}s
              </Text>
            ) : (
              <Pressable onPress={() => setSecondsLeft(45)}>
                <Text style={[styles.resendAction, { color: colors.primaryLight }]}>
                  Resend Code
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
  },
  backBtn: {
    alignSelf: 'flex-start',
    padding: 4,
  },
  headerBlock: {
    alignItems: 'center',
    gap: 10,
    marginTop: 40,
  },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  codeSection: {
    gap: 18,
    marginTop: 32,
  },
  otpInput: {
    height: 62,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 14,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resendLabel: {
    fontSize: 13,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  resendAction: {
    fontSize: 13,
    fontWeight: '700',
  },
});
