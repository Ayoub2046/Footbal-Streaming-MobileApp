import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GlassInput } from '@/src/components/GlassInput';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { SomStreamLogo } from '@/src/components/SomStreamLogo';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';

export default function LoginScreen() {
  const router = useRouter();
  const { email: prefillEmail } = useLocalSearchParams<{ email?: string }>();
  const { signIn } = useApp();
  const { colors } = useAppTheme();

  const [identifier, setIdentifier] = useState(
    prefillEmail ? String(prefillEmail) : __DEV__ ? 'ayuob@somstream.demo' : ''
  );
  const [password, setPassword] = useState(__DEV__ ? 'Stream123!' : '');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSignIn = async () => {
    const clean = identifier.trim();
    if (!clean || clean.length < 4) {
      setErrorMsg('Please enter your registered email address or phone number (+252...).');
      return;
    }
    if (!password.trim() || password.length < 4) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    const result = await signIn(clean, password);
    setLoading(false);
    if (!result.ok) {
      if ((result.error ?? '').toLowerCase().includes('email not confirmed') && clean.includes('@')) {
        router.push({
          pathname: '/(auth)/confirm-email' as any,
          params: { email: clean, password },
        });
        return;
      }
      setErrorMsg(result.error ?? 'Unable to sign in.');
      return;
    }
    router.replace('/(tabs)');
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>

          <View style={styles.logoWrap}>
            <SomStreamLogo size="md" showWordmark />
          </View>

          <View style={styles.headingBlock}>
            <Text style={[styles.title, { color: colors.text }]}>Welcome Back!</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Sign in with Email or Phone Number
            </Text>
          </View>

          <View style={styles.form}>
            <GlassInput
              iconName="person-circle-outline"
              placeholder="Email or Phone (+25261...)"
              keyboardType="email-address"
              autoCapitalize="none"
              value={identifier}
              onChangeText={setIdentifier}
            />

            <GlassInput
              iconName="lock-closed-outline"
              placeholder="Password"
              isPassword
              value={password}
              onChangeText={setPassword}
            />

            <View style={styles.rowBetween}>
              <Pressable
                onPress={() => setRememberMe((v) => !v)}
                style={styles.checkboxRow}>
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: rememberMe ? colors.primary : colors.border,
                      backgroundColor: rememberMe ? colors.primary : 'transparent',
                    },
                  ]}>
                  {rememberMe && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                </View>
                <Text style={[styles.rememberText, { color: colors.textSecondary }]}>
                  Remember me
                </Text>
              </Pressable>

              <Pressable onPress={() => router.push('/(auth)/forgot-password')}>
                <Text style={[styles.forgotText, { color: colors.primaryLight }]}>
                  Forgot Password?
                </Text>
              </Pressable>
            </View>

            {errorMsg ? (
              <Text style={[styles.errorBanner, { color: colors.live }]}>{errorMsg}</Text>
            ) : null}

            <GradientButton
              title="Sign In"
              onPress={handleSignIn}
              loading={loading}
              style={styles.submitBtn}
            />
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Don’t have an account?{' '}
            </Text>
            <Pressable onPress={() => router.replace('/(auth)/register')}>
              <Text style={[styles.footerLink, { color: colors.primaryLight }]}>
                Sign Up
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  backBtn: {
    alignSelf: 'flex-start',
    padding: 4,
  },
  logoWrap: {
    alignItems: 'center',
    marginTop: 8,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 6,
    marginTop: 18,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
  },
  form: {
    gap: 14,
    marginTop: 22,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: {
    fontSize: 13,
    fontWeight: '500',
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  submitBtn: {
    marginTop: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 30,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
  },
});
