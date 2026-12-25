import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassInput } from '@/src/components/GlassInput';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { apiClient } from '@/src/services/api/client';
import { useAppTheme } from '@/src/theme/ThemeContext';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const [phoneNumber, setPhoneNumber] = useState('+252');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSendCode = async () => {
    const clean = phoneNumber.trim();
    if (clean.replace(/[^0-9]/g, '').length < 8) {
      setErrorMsg('Enter your registered Somali (+252...) or international phone number.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    let devCode = '';
    try {
      const res = await apiClient.forgotPassword(clean);
      if (__DEV__ && res.testModeResetCode) {
        devCode = res.testModeResetCode;
      }
    } catch {
      // Generic flow — never leak whether a phone number is registered
    } finally {
      setSubmitting(false);
    }
    router.push({
      pathname: '/(auth)/verify-email',
      params: {
        phoneNumber: clean,
        maskedPhone: clean,
        flow: 'reset',
        ...(devCode ? { devOtp: devCode } : {}),
      },
    });
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>

        <View style={styles.logoWrap}>
          <SomStreamLogo size="md" showWordmark />
        </View>

        <View style={styles.headerBlock}>
          <View style={[styles.iconBadge, { backgroundColor: 'rgba(124, 58, 237, 0.16)' }]}>
            <Ionicons name="key-outline" size={28} color={colors.primaryLight} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Forgot Password?</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Enter your registered phone number and we will send a 6-digit SMS OTP to reset your password.
          </Text>
        </View>

        <View style={styles.form}>
          <GlassInput
            iconName="call-outline"
            placeholder="Registered Phone (+25261...)"
            keyboardType="phone-pad"
            autoCapitalize="none"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            error={errorMsg}
          />

          <GradientButton
            title={submitting ? 'Sending SMS OTP...' : 'Send SMS Reset Code'}
            disabled={submitting}
            onPress={handleSendCode}
          />

          <Pressable onPress={() => router.replace('/(auth)/login')} style={styles.backLink}>
            <Text style={[styles.backLinkText, { color: colors.primaryLight }]}>
              Back to Sign In
            </Text>
          </Pressable>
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
  logoWrap: {
    alignItems: 'center',
    marginTop: 8,
  },
  headerBlock: {
    alignItems: 'center',
    gap: 10,
    marginTop: 28,
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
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
    maxWidth: 310,
  },
  form: {
    gap: 18,
    marginTop: 28,
  },
  backLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  backLinkText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
