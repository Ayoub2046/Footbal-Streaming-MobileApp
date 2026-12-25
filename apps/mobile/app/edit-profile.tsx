import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassInput } from '@/src/components/GlassInput';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateUserProfile } = useApp();
  const { colors } = useAppTheme();

  const [fullName, setFullName] = useState(user.fullName);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    updateUserProfile({
      fullName: fullName.trim() || user.fullName,
      username: username.trim() || user.username,
      email: email.trim() || user.email,
    });
    setSaved(true);
    setTimeout(() => router.back(), 600);
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Edit Profile</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.avatarBox}>
          <View style={[styles.avatarRing, { borderColor: colors.primary }]}>
            <Image source={user.avatar} style={styles.avatarImg} contentFit="cover" />
          </View>
          <Text style={[styles.avatarHint, { color: colors.textSecondary }]}>
            Profile photo syncs with your SomStream account
          </Text>
        </View>

        <View style={styles.form}>
          <GlassInput
            label="Full Name"
            iconName="person-outline"
            value={fullName}
            onChangeText={setFullName}
          />
          <GlassInput
            label="Username"
            iconName="at-outline"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />
          <GlassInput
            label="Email Address"
            iconName="mail-outline"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {saved ? (
            <Text style={[styles.savedText, { color: colors.success }]}>
              Profile changes saved!
            </Text>
          ) : null}

          <GradientButton title="Save Changes" onPress={handleSave} style={{ marginTop: 8 }} />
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
    fontSize: 20,
    fontWeight: '800',
  },
  scroll: {
    padding: 20,
    gap: 24,
  },
  avatarBox: {
    alignItems: 'center',
    gap: 10,
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    padding: 3,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 45,
  },
  avatarHint: {
    fontSize: 12,
  },
  form: {
    gap: 14,
  },
  savedText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});
