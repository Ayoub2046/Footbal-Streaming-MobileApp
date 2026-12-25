import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassInput } from '@/src/components/GlassInput';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { apiClient } from '@/src/services/api/client';
import { useAppTheme } from '@/src/theme/ThemeContext';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { phoneNumber = '', code = '' } = useLocalSearchParams<{
    phoneNumber?: string;
    code?: string;
  }>();
  const { colors } = useAppTheme();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleReset = async () => {
    if (password.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!phoneNumber || !code) {
      setErrorMsg('Missing verification session. Please restart Forgot Password.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      await apiClient.resetPassword(phoneNumber, code, password);
      setDone(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>

        <View style={styles.headerBlock}>
          <View style={[styles.iconBadge, { backgroundColor: 'rgba(34, 197, 94, 0.16)' }]}>
            <Ionicons
              name={done ? 'checkmark-circle-outline' : 'shield-checkmark-outline'}
              size={30}
              color={done ? colors.success : colors.primaryLight}
            />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {done ? 'Password Updated' : 'Reset Password'}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {done
              ? 'Your SomStream password has been updated in Supabase Auth. Sign in with your new credentials.'
              : 'Choose a strong new password to protect your SomStream account.'}
          </Text>
        </View>

        {done ? (
          <View style={styles.form}>
            <GradientButton
              title="Back to Sign In"
              onPress={() => router.replace('/(auth)/login')}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <GlassInput
              iconName="lock-closed-outline"
              placeholder="New Password"
              isPassword
              value={password}
              onChangeText={setPassword}
            />
            <GlassInput
              iconName="lock-closed-outline"
              placeholder="Confirm New Password"
              isPassword
              value={confirm}
              onChangeText={setConfirm}
              error={errorMsg}
            />
            <GradientButton
              title={submitting ? 'Updating...' : 'Update Password'}
              loading={submitting}
              onPress={handleReset}
            />
          </View>
        )}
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
  form: {
    gap: 16,
    marginTop: 30,
  },
});
