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

  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSendCode = async () => {
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter the email associated with your SomStream account.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    let devCode = '';
    try {
      const res = await apiClient.forgotPassword(email);
      if (__DEV__ && res.testModeResetCode) {
        devCode = res.testModeResetCode;
      }
    } catch {
      // Proceed to verification UI without leaking account existence
    } finally {
      setSubmitting(false);
    }
    router.push({
      pathname: '/(auth)/verify-email',
      params: { email, flow: 'reset', ...(devCode ? { resetCode: devCode } : {}) },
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
            Enter your email address and we will send a 6-digit verification code to reset your password.
          </Text>
        </View>

        <View style={styles.form}>
          <GlassInput
            iconName="mail-outline"
            placeholder="Email Address"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            error={errorMsg}
          />

          <GradientButton
            title={submitting ? 'Sending...' : 'Send Verification Code'}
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
