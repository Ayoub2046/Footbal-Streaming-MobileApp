import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GlassInput } from '@/src/components/GlassInput';
import { GradientButton } from '@/src/components/GradientButton';
import { PhotoUploadButton } from '@/src/components/PhotoUploadButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { TeamCrest } from '@/src/components/TeamCrest';
import { APP_IMAGES } from '@/src/data/assets';
import { FOOTBALL_TEAMS } from '@/src/data/footballTeams';
import { apiClient } from '@/src/services/api/client';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

const COUNTRY_OPTIONS = [
  { code: 'SO', label: 'Somalia' },
  { code: 'KE', label: 'Kenya' },
  { code: 'ET', label: 'Ethiopia' },
  { code: 'DJ', label: 'Djibouti' },
  { code: 'UK', label: 'United Kingdom' },
  { code: 'US', label: 'United States' },
  { code: 'AE', label: 'UAE' },
];

const AVATAR_PRESETS = [
  { id: 'default', label: 'Default', url: '' },
  {
    id: 'pitch',
    label: 'Captain',
    url: 'https://api.dicebear.com/9.x/adventurer/png?seed=CaptainSomStream&backgroundColor=7c3aed',
  },
  {
    id: 'striker',
    label: 'Striker',
    url: 'https://api.dicebear.com/9.x/adventurer/png?seed=Striker10&backgroundColor=2563eb',
  },
  {
    id: 'playmaker',
    label: 'Playmaker',
    url: 'https://api.dicebear.com/9.x/adventurer/png?seed=Playmaker7&backgroundColor=059669',
  },
  {
    id: 'keeper',
    label: 'Keeper',
    url: 'https://api.dicebear.com/9.x/adventurer/png?seed=Keeper1&backgroundColor=dc2626',
  },
  {
    id: 'fan',
    label: 'Ultra Fan',
    url: 'https://api.dicebear.com/9.x/adventurer/png?seed=SomaliUltra&backgroundColor=d97706',
  },
];

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateUserProfile } = useApp();
  const { colors } = useAppTheme();

  const [fullName, setFullName] = useState(user.fullName);
  const [username, setUsername] = useState(user.username.replace(/^@/, ''));
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber ?? '+252');
  const [country, setCountry] = useState(user.country ?? 'SO');
  const [bio, setBio] = useState(user.bio ?? '');
  const [favoriteClubId, setFavoriteClubId] = useState(
    user.favoriteClubId ?? 'tm_north_madrid'
  );
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const previewAvatarSource =
    avatarUrl.trim().startsWith('http') || avatarUrl.trim().startsWith('data:image/')
      ? { uri: avatarUrl.trim() }
      : APP_IMAGES.avatarDefault;

  const handlePhotoPicked = async (dataUrl: string) => {
    setErrorMsg('');
    setSavedMsg('');
    setAvatarUrl(dataUrl);
    setUploadingPhoto(true);
    try {
      const publicUrl = await apiClient.uploadAvatarImage(dataUrl);
      setAvatarUrl(publicUrl);
      await updateUserProfile({ avatarUrl: publicUrl });
      setSavedMsg('Profile photo uploaded & saved!');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not upload photo. Please check your internet connection.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async () => {
    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }

    setErrorMsg('');
    setSavedMsg('');
    setSaving(true);

    const cleanHandle = username.trim().replace(/[^a-zA-Z0-9._]/g, '');
    const safeAvatarUrl =
      avatarUrl.trim() === '' || avatarUrl.trim().startsWith('http')
        ? avatarUrl.trim()
        : user.avatarUrl ?? '';
    const res = await updateUserProfile({
      fullName: cleanName,
      username: cleanHandle ? `@${cleanHandle}` : user.username,
      phoneNumber: phoneNumber.trim(),
      country,
      bio: bio.trim(),
      favoriteClubId,
      avatarUrl: safeAvatarUrl,
    });

    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not update profile.');
      return;
    }

    setSavedMsg('Profile updated & synced to your SomStream account!');
    setTimeout(() => router.back(), 750);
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

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Live Avatar Hero + Gallery Upload */}
          <View style={styles.avatarBox}>
            <View style={[styles.avatarRing, { borderColor: colors.primary }]}>
              <Image source={previewAvatarSource} style={styles.avatarImg} contentFit="cover" />
            </View>
            <Text style={[styles.avatarTitle, { color: colors.text }]}>
              {fullName.trim() || user.fullName}
            </Text>
            <Text style={[styles.avatarHint, { color: colors.textSecondary }]}>
              {user.email}
            </Text>
            <View style={{ marginTop: 8, width: '100%', alignItems: 'center' }}>
              <PhotoUploadButton
                uploading={uploadingPhoto}
                onImagePicked={(dataUrl) => void handlePhotoPicked(dataUrl)}
                onError={(msg) => setErrorMsg(msg)}
              />
            </View>
          </View>

          {/* Avatar Presets */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              CHOOSE AVATAR STYLE
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.avatarPresetRow}>
              {AVATAR_PRESETS.map((preset) => {
                const selected = avatarUrl.trim() === preset.url;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => setAvatarUrl(preset.url)}
                    style={[
                      styles.presetItem,
                      {
                        backgroundColor: colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}>
                    <Image
                      source={preset.url ? { uri: preset.url } : APP_IMAGES.avatarDefault}
                      style={styles.presetImg}
                      contentFit="cover"
                    />
                    <Text
                      style={[
                        styles.presetLabel,
                        { color: selected ? colors.primaryLight : colors.textSecondary },
                      ]}>
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Personal Info Form */}
          <View style={styles.form}>
            <GlassInput
              label="Full Name"
              iconName="person-outline"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
            />

            <GlassInput
              label="Username"
              iconName="at-outline"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="somstream_fan"
            />

            <GlassInput
              label="Phone Number"
              iconName="call-outline"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              keyboardType="phone-pad"
              placeholder="+25261..."
            />

            {/* Bio Field */}
            <View style={styles.bioWrap}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Bio</Text>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Football fan, favorite league, team..."
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={140}
                style={[
                  styles.bioInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            {/* Country Picker Chips */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                COUNTRY / REGION
              </Text>
              <View style={styles.chipGrid}>
                {COUNTRY_OPTIONS.map((c) => {
                  const active = country === c.code;
                  return (
                    <Pressable
                      key={c.code}
                      onPress={() => setCountry(c.code)}
                      style={[
                        styles.countryChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.countryChipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}>
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Favorite Football Club Picker */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                FAVORITE FOOTBALL CLUB
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.clubRow}>
                {FOOTBALL_TEAMS.map((club) => {
                  const active = favoriteClubId === club.id;
                  return (
                    <Pressable
                      key={club.id}
                      onPress={() => setFavoriteClubId(club.id)}
                      style={[
                        styles.clubChip,
                        {
                          backgroundColor: active
                            ? 'rgba(124, 58, 237, 0.22)'
                            : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}>
                      <TeamCrest
                        shortName={club.shortName}
                        primaryColor={club.primaryColor}
                        secondaryColor={club.secondaryColor}
                        size={30}
                      />
                      <Text
                        style={[
                          styles.clubChipName,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                        numberOfLines={1}>
                        {club.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {errorMsg ? (
              <Text style={[styles.errorText, { color: colors.live }]}>{errorMsg}</Text>
            ) : null}

            {savedMsg ? (
              <Text style={[styles.savedText, { color: colors.success }]}>{savedMsg}</Text>
            ) : null}

            <GradientButton
              title={saving ? 'Saving Profile...' : 'Save Profile Changes'}
              loading={saving}
              onPress={handleSave}
              iconLeft={<Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />}
              style={{ marginTop: 6 }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingHorizontal: 18,
    paddingBottom: 34,
    gap: 20,
  },
  avatarBox: {
    alignItems: 'center',
    gap: 6,
  },
  avatarRing: {
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 3,
    padding: 3,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 45,
  },
  avatarTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  avatarHint: {
    fontSize: 12,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  avatarPresetRow: {
    gap: 10,
  },
  presetItem: {
    width: 78,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 5,
  },
  presetImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  presetLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  form: {
    gap: 14,
  },
  bioWrap: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 2,
  },
  bioInput: {
    minHeight: 74,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countryChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  countryChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  clubRow: {
    gap: 10,
  },
  clubChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    maxWidth: 170,
  },
  clubChipName: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  savedText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});
