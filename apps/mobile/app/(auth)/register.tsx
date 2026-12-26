import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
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

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useApp();
  const { colors } = useAppTheme();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+252');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleCreateAccount = async () => {
    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address (e.g. ayoubadamupdy@gmail.com).');
      return;
    }
    const cleanPhone = phoneNumber.trim();
    if (cleanPhone.replace(/[^0-9]/g, '').length < 8) {
      setErrorMsg('Please enter a valid Somali (+252...) or international phone number.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!agreedTerms) {
      setErrorMsg('Please agree to the Terms & Privacy Policy.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    const result = await register(fullName, cleanEmail, cleanPhone, password);
    setLoading(false);
    if (!result.ok) {
      setErrorMsg(result.error ?? 'Registration failed.');
      return;
    }
    if (result.requiresEmailConfirmation) {
      router.replace({
        pathname: '/(auth)/confirm-email' as any,
        params: {
          email: cleanEmail,
          fullName: fullName.trim(),
          password,
        },
      });
      return;
    }
    if (result.requiresPhoneVerification === false) {
      router.replace('/(tabs)');
      return;
    }
    router.push({
      pathname: '/(auth)/verify-email',
      params: {
        phoneNumber: result.phoneNumber ?? cleanPhone,
        maskedPhone: result.maskedPhone ?? cleanPhone,
        email: cleanEmail,
        flow: 'register',
        password,
        ...(__DEV__ && result.testModeOtpCode ? { devOtp: result.testModeOtpCode } : {}),
      },
    });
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
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>

          <View style={styles.logoWrap}>
            <SomStreamLogo size="md" showWordmark />
          </View>

          <View style={styles.headingBlock}>
            <Text style={[styles.title, { color: colors.text }]}>Create Account</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Register with email and verify your phone via SMS OTP
            </Text>
          </View>

          <View style={styles.form}>
            <GlassInput
              iconName="person-outline"
              placeholder="Full Name"
              value={fullName}
              onChangeText={setFullName}
            />

            <GlassInput
              iconName="mail-outline"
              placeholder="Email Address"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <GlassInput
              iconName="call-outline"
              placeholder="Phone Number (+252615000000)"
              keyboardType="phone-pad"
              autoCapitalize="none"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
            />

            <GlassInput
              iconName="lock-closed-outline"
              placeholder="Password"
              isPassword
              value={password}
              onChangeText={setPassword}
            />

            <GlassInput
              iconName="lock-closed-outline"
              placeholder="Confirm Password"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <Pressable
              onPress={() => setAgreedTerms((v) => !v)}
              style={styles.termsRow}>
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: agreedTerms ? colors.primary : colors.border,
                    backgroundColor: agreedTerms ? colors.primary : 'transparent',
                  },
                ]}>
                {agreedTerms && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
              </View>
              <Text style={[styles.termsText, { color: colors.textSecondary }]}>
                I agree to the{' '}
                <Text
                  style={[styles.termsLink, { color: colors.text }]}
                  onPress={() => router.push('/legal')}>
                  Terms & Privacy Policy
                </Text>
              </Text>
            </Pressable>

            {errorMsg ? (
              <Text style={[styles.errorBanner, { color: colors.live }]}>{errorMsg}</Text>
            ) : null}

            <GradientButton
              title="Create Account & Send SMS OTP"
              onPress={handleCreateAccount}
              loading={loading}
              style={styles.submitBtn}
            />
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Already have an account?{' '}
            </Text>
            <Pressable onPress={() => router.replace('/(auth)/login')}>
              <Text style={[styles.footerLink, { color: colors.primaryLight }]}>
                Sign In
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
    marginTop: 4,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  form: {
    gap: 12,
    marginTop: 16,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  termsText: {
    fontSize: 12,
    flex: 1,
  },
  termsLink: {
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  errorBanner: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  submitBtn: {
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
  },
});
