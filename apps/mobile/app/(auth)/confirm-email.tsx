import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { apiClient } from '@/src/services/api/client';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function ConfirmEmailScreen() {
  const router = useRouter();
  const { signIn } = useApp();
  const { colors } = useAppTheme();
  const {
    email = '',
    fullName = '',
    password = '',
  } = useLocalSearchParams<{
    email?: string;
    fullName?: string;
    password?: string;
  }>();

  const [secondsLeft, setSecondsLeft] = useState(45);
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  const handleOpenMailApp = async () => {
    try {
      await Linking.openURL('mailto:');
    } catch {
      setInfoMsg('Open your Gmail or Mail app and look for the confirmation email from SomStream.');
    }
  };

  const handleConfirmedSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');

    if (email && password) {
      setChecking(true);
      const res = await signIn(email, password);
      setChecking(false);
      if (res.ok) {
        router.replace('/(tabs)');
        return;
      }
      if ((res.error ?? '').toLowerCase().includes('confirm')) {
        setErrorMsg(
          'Your email is not confirmed yet. Tap the confirmation link inside your inbox first, then try again.'
        );
        return;
      }
    }

    router.replace({
      pathname: '/(auth)/login',
      params: email ? { email } : undefined,
    });
  };

  const handleResendEmail = async () => {
    if (!email || resending || secondsLeft > 0) return;
    setResending(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await apiClient.resendEmailConfirmation(email);
      setInfoMsg(res.message);
      setSecondsLeft(45);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not resend confirmation email right now. Try again shortly.'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>

        <View style={styles.logoWrap}>
          <SomStreamLogo size="sm" showWordmark />
        </View>

        <View style={styles.heroBlock}>
          <View style={[styles.iconRing, { backgroundColor: 'rgba(124, 58, 237, 0.16)', borderColor: 'rgba(124, 58, 237, 0.45)' }]}>
            <Ionicons name="mail-open-outline" size={38} color={colors.primaryLight} />
          </View>

          <Text style={[styles.title, { color: colors.text }]}>Confirm Your Email</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {fullName ? `Welcome ${fullName}! ` : ''}We sent a confirmation link to:
          </Text>

          <View style={[styles.emailPill, { backgroundColor: colors.surface, borderColor: colors.borderAccent }]}>
            <Ionicons name="mail-outline" size={16} color={colors.primaryLight} />
            <Text style={[styles.emailText, { color: colors.text }]} numberOfLines={1}>
              {email || 'your registered email address'}
            </Text>
          </View>
        </View>

        {/* Step-by-step instructions */}
        <View style={[styles.stepsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <StepRow
            num="1"
            text="Open your email inbox (check Spam or Junk if you do not see it in Primary)."
            colors={colors}
          />
          <StepRow
            num="2"
            text="Tap the 'Confirm your mail' button inside the email."
            colors={colors}
          />
          <StepRow
            num="3"
            text="Return to SomStream and tap the button below to enter your account."
            colors={colors}
          />
        </View>

        {errorMsg ? (
          <Text style={[styles.errorText, { color: colors.live }]}>{errorMsg}</Text>
        ) : null}
        {infoMsg ? (
          <Text style={[styles.infoText, { color: colors.success }]}>{infoMsg}</Text>
        ) : null}

        <View style={styles.actions}>
          <GradientButton
            title={checking ? 'Checking Confirmation...' : 'I Confirmed My Email — Sign In'}
            loading={checking}
            onPress={handleConfirmedSignIn}
            iconRight={<Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />}
          />

          <GradientButton
            title="Open Email App"
            variant="secondary"
            onPress={handleOpenMailApp}
            iconLeft={<Ionicons name="mail-outline" size={17} color="#FFFFFF" />}
          />

          <View style={styles.resendRow}>
            <Text style={[styles.resendLabel, { color: colors.textSecondary }]}>
              Didn’t receive the email?{' '}
            </Text>
            {secondsLeft > 0 ? (
              <Text style={[styles.timerText, { color: colors.textMuted }]}>
                Resend in {secondsLeft}s
              </Text>
            ) : (
              <Pressable onPress={handleResendEmail} disabled={resending}>
                <Text style={[styles.resendAction, { color: colors.primaryLight }]}>
                  {resending ? 'Sending...' : 'Resend Confirmation'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

function StepRow({
  num,
  text,
  colors,
}: {
  num: string;
  text: string;
  colors: ReturnType<typeof useAppTheme>['colors'];
}) {
  return (
    <View style={styles.stepRow}>
      <View style={[styles.stepDot, { backgroundColor: colors.primary }]}>
        <Text style={styles.stepNum}>{num}</Text>
      </View>
      <Text style={[styles.stepText, { color: colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 20,
  },
  backBtn: {
    alignSelf: 'flex-start',
    padding: 4,
  },
  logoWrap: {
    alignItems: 'center',
  },
  heroBlock: {
    alignItems: 'center',
    gap: 10,
  },
  iconRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  emailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    maxWidth: '100%',
  },
  emailText: {
    fontSize: 14,
    fontWeight: '700',
  },
  stepsCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNum: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  infoText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  actions: {
    gap: 12,
    marginTop: 4,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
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
