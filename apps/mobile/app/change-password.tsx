import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassInput } from '@/src/components/GlassInput';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { apiClient } from '@/src/services/api/client';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { user } = useApp();
  const { colors } = useAppTheme();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleUpdate = async () => {
    if (!currentPassword) {
      setErrorMsg('Enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg('New password must be different from your current password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setErrorMsg('');
    setSaved(false);
    setSaving(true);
    try {
      await apiClient.changePassword(currentPassword, newPassword, user.email);
      setSaved(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => router.back(), 1100);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update password. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Change Password</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={[styles.hintText, { color: colors.textSecondary }]}>
          Updates your SomStream password directly in Supabase Auth. Your old password will stop
          working immediately.
        </Text>

        <GlassInput
          label="Current Password"
          iconName="lock-closed-outline"
          isPassword
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <GlassInput
          label="New Password"
          iconName="key-outline"
          isPassword
          value={newPassword}
          onChangeText={setNewPassword}
        />
        <GlassInput
          label="Confirm New Password"
          iconName="shield-checkmark-outline"
          isPassword
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          error={errorMsg}
        />

        {saved ? (
          <Text style={[styles.savedText, { color: colors.success }]}>
            Password updated in Supabase! Use your new password next time you sign in.
          </Text>
        ) : null}

        <GradientButton
          title={saving ? 'Updating Password...' : 'Update Password'}
          loading={saving}
          disabled={saving}
          onPress={handleUpdate}
          style={{ marginTop: 8 }}
        />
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
    fontSize: 20,
    fontWeight: '800',
  },
  hintText: {
    fontSize: 12,
    lineHeight: 18,
  },
  scroll: {
    padding: 20,
    gap: 16,
  },
  savedText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});
