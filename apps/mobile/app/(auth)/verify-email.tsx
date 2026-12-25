import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { apiClient } from '@/src/services/api/client';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function VerifyPhoneOtpScreen() {
  const router = useRouter();
  const { verifyPhoneOtp } = useApp();
  const {
    phoneNumber = '',
    maskedPhone = '',
    email = '',
    flow = 'register',
    password = '',
    devOtp = '',
  } = useLocalSearchParams<{
    phoneNumber?: string;
    maskedPhone?: string;
    email?: string;
    flow?: string;
    password?: string;
    devOtp?: string;
  }>();
  const { colors } = useAppTheme();

  const [code, setCode] = useState(__DEV__ && devOtp ? devOtp : '');
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  const targetDisplay = maskedPhone || phoneNumber || email || 'your registered phone';

  const handleVerify = async () => {
    const cleanCode = code.trim();
    if (cleanCode.length !== 6) {
      setErrorMsg('Enter the 6-digit SMS verification code.');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');

    if (flow === 'reset') {
      router.replace({
        pathname: '/(auth)/reset-password',
        params: {
          phoneNumber: phoneNumber || email,
          code: cleanCode,
        },
      });
      return;
    }

    setVerifying(true);
    const result = await verifyPhoneOtp(phoneNumber, cleanCode, password || undefined);
    setVerifying(false);

    if (!result.ok) {
      setErrorMsg(result.error ?? 'Verification failed. Please check the SMS code.');
      return;
    }

    router.replace('/(tabs)');
  };

  const handleResend = async () => {
    if (resending || secondsLeft > 0) return;
    setResending(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      if (flow === 'reset') {
        const res = await apiClient.forgotPassword(phoneNumber || email);
        if (__DEV__ && res.testModeResetCode) setCode(res.testModeResetCode);
        setInfoMsg('A new 6-digit SMS reset code has been dispatched.');
      } else {
        const res = await apiClient.resendPhoneOtp(phoneNumber);
        if (__DEV__ && res.testModeOtpCode) setCode(res.testModeOtpCode);
        setInfoMsg(res.message || 'A new 6-digit SMS code has been dispatched.');
      }
      setSecondsLeft(45);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend OTP right now.');
    } finally {
      setResending(false);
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
            <Ionicons name="chatbox-ellipses-outline" size={30} color={colors.primaryLight} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Verify Phone Number</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Enter the 6-digit SMS OTP code sent to{' '}
            <Text style={{ color: colors.text, fontWeight: '700' }}>{targetDisplay}</Text>.
            Codes expire in 5 minutes.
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
          {infoMsg ? (
            <Text style={[styles.infoText, { color: colors.success }]}>{infoMsg}</Text>
          ) : null}

          <GradientButton
            title={verifying ? 'Verifying...' : 'Verify SMS Code'}
            loading={verifying}
            onPress={handleVerify}
          />

          <View style={styles.resendRow}>
            <Text style={[styles.resendLabel, { color: colors.textSecondary }]}>
              Didn’t receive an SMS?{' '}
            </Text>
            {secondsLeft > 0 ? (
              <Text style={[styles.timerText, { color: colors.textMuted }]}>
                Resend in {secondsLeft}s
              </Text>
            ) : (
              <Pressable onPress={handleResend} disabled={resending}>
                <Text style={[styles.resendAction, { color: colors.primaryLight }]}>
                  {resending ? 'Sending...' : 'Resend OTP'}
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
    maxWidth: 310,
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
  infoText: {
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
