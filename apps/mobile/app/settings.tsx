import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { AppLanguage } from '@/src/i18n/translations';
import { checkAndApplyOtaUpdate, getCurrentOtaInfo } from '@/src/services/ota/otaUpdater';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

const QUALITIES = ['Auto', '1080p', '720p', '480p'] as const;
const DATA_MODES = ['Ask', 'Standard', 'Data Saver'] as const;

export default function SettingsScreen() {
  const router = useRouter();
  const {
    settings,
    copy,
    usedStorageMb,
    availableStorageMb,
    watchHistory,
    updateSettings,
    clearExpiredDownloads,
    clearAllDownloads,
    clearWatchHistory,
  } = useApp();
  const { colors } = useAppTheme();

  const [modalKind, setModalKind] = useState<'language' | 'quality' | 'data' | null>(null);
  const [otaNotice, setOtaNotice] = useState('');
  const [checkingOta, setCheckingOta] = useState(false);

  const handleCheckOta = async () => {
    if (checkingOta) return;
    setCheckingOta(true);
    setOtaNotice('Checking for over-the-air updates...');
    const res = await checkAndApplyOtaUpdate({ reloadImmediately: true });
    setOtaNotice(res.message);
    setCheckingOta(false);
  };

  const otaInfo = getCurrentOtaInfo();

  const handleClearHistory = () => {
    Alert.alert(
      'Clear Watch History',
      `Remove all ${watchHistory.length} items from your SomStream watch history?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear History', style: 'destructive', onPress: clearWatchHistory },
      ]
    );
  };

  const handleClearStorage = () => {
    Alert.alert(
      'Manage Offline Storage',
      `SomStream is currently using ${(usedStorageMb / 1024).toFixed(2)} GB (${(
        availableStorageMb / 1024
      ).toFixed(1)} GB free).`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear Expired', onPress: clearExpiredDownloads },
        {
          text: 'Delete All Downloads',
          style: 'destructive',
          onPress: clearAllDownloads,
        },
      ]
    );
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {copy.settings.title}
        </Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* App Settings */}
        <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
          {copy.settings.appSettings}
        </Text>
        <View
          style={[
            styles.groupBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <SettingNavRow
            icon="globe-outline"
            label={copy.settings.language}
            value={settings.language === 'en' ? 'English' : 'Somali'}
            onPress={() => setModalKind('language')}
          />
          <Divider />
          <SettingSwitchRow
            icon="moon-outline"
            label={copy.settings.darkMode}
            value={settings.darkMode}
            onValueChange={(v) => updateSettings({ darkMode: v })}
          />
          <Divider />
          <SettingSwitchRow
            icon="notifications-outline"
            label={copy.settings.notifications}
            value={settings.notificationsEnabled}
            onValueChange={(v) => updateSettings({ notificationsEnabled: v })}
          />
          {settings.notificationsEnabled && (
            <>
              <Divider />
              <SettingSwitchRow
                icon="football-outline"
                label="Match & Live Alerts"
                value={settings.matchAlerts}
                onValueChange={(v) => updateSettings({ matchAlerts: v })}
              />
              <Divider />
              <SettingSwitchRow
                icon="film-outline"
                label="New Free Movies Alerts"
                value={settings.freeMovieAlerts}
                onValueChange={(v) => updateSettings({ freeMovieAlerts: v })}
              />
            </>
          )}
        </View>

        {/* Playback & Downloads */}
        <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
          {copy.settings.playbackDownloads}
        </Text>
        <View
          style={[
            styles.groupBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <SettingNavRow
            icon="videocam-outline"
            label={copy.settings.videoQuality}
            value={settings.preferredQuality}
            onPress={() => setModalKind('quality')}
          />
          <Divider />
          <SettingNavRow
            icon="cellular-outline"
            label={copy.settings.mobileData}
            value={settings.mobileDataMode}
            onPress={() => setModalKind('data')}
          />
          <Divider />
          <SettingSwitchRow
            icon="wifi-outline"
            label={copy.settings.wifiOnly}
            value={settings.wifiOnlyDownloads}
            onValueChange={(v) => updateSettings({ wifiOnlyDownloads: v })}
          />
          <Divider />
          <SettingNavRow
            icon="folder-outline"
            label={copy.settings.storage}
            value={`${(usedStorageMb / 1024).toFixed(2)} GB`}
            onPress={handleClearStorage}
          />
        </View>

        {/* Account */}
        <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
          {copy.settings.account}
        </Text>
        <View
          style={[
            styles.groupBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <SettingNavRow
            icon="person-outline"
            label="Edit Profile"
            onPress={() => router.push('/edit-profile')}
          />
          <Divider />
          <SettingNavRow
            icon="lock-closed-outline"
            label="Change Password"
            onPress={() => router.push('/change-password')}
          />
          <Divider />
          <SettingNavRow
            icon="card-outline"
            label="Subscription Plans"
            onPress={() => router.push('/subscription')}
          />
        </View>

        {/* Privacy Settings */}
        <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
          Privacy Settings
        </Text>
        <View
          style={[
            styles.groupBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <SettingSwitchRow
            icon="sparkles-outline"
            label="Personalized Recommendations"
            value={settings.personalizedRecommendations}
            onValueChange={(v) => updateSettings({ personalizedRecommendations: v })}
          />
          <Divider />
          <SettingSwitchRow
            icon="analytics-outline"
            label="Playback Diagnostics"
            value={settings.analyticsConsent}
            onValueChange={(v) => updateSettings({ analyticsConsent: v })}
          />
          <Divider />
          <SettingNavRow
            icon="trash-outline"
            label="Clear Watch History"
            value={`${watchHistory.length} items`}
            onPress={handleClearHistory}
          />
        </View>

        {/* Support & Legal */}
        <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
          {copy.settings.support}
        </Text>
        <View
          style={[
            styles.groupBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <SettingNavRow
            icon="help-circle-outline"
            label="FAQ & Help"
            onPress={() => router.push('/help-support')}
          />
          <Divider />
          <SettingNavRow
            icon="document-text-outline"
            label="Terms & Conditions"
            onPress={() => router.push('/legal')}
          />
          <Divider />
          <SettingNavRow
            icon="shield-checkmark-outline"
            label="Privacy Policy"
            onPress={() => router.push('/legal')}
          />
        </View>

        {/* About */}
        <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>About</Text>
        <View
          style={[
            styles.groupBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <SettingNavRow
            icon="cloud-download-outline"
            label={checkingOta ? 'Checking for Updates...' : 'Check for App Updates (OTA)'}
            value={otaInfo.updateId ? `OTA ${otaInfo.updateId.slice(0, 6)}` : `v${otaInfo.runtimeVersion}`}
            onPress={handleCheckOta}
          />
          {otaNotice ? (
            <Text
              style={{
                paddingHorizontal: 14,
                paddingBottom: 10,
                fontSize: 12,
                color: colors.primaryLight,
                fontWeight: '600',
              }}>
              {otaNotice}
            </Text>
          ) : null}
          <Divider />
          <SettingNavRow
            icon="information-circle-outline"
            label="About SomStream"
            value="Version 1.0.0"
            onPress={() => router.push('/about')}
          />
        </View>
      </ScrollView>

      {/* Selector Modal */}
      <Modal
        visible={modalKind !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModalKind(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setModalKind(null)}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.backgroundSecondary, borderColor: colors.border },
            ]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {modalKind === 'language'
                ? 'Choose Language'
                : modalKind === 'quality'
                ? 'Preferred Video Quality'
                : 'Mobile Data Streaming'}
            </Text>

            {modalKind === 'language' &&
              (
                [
                  { code: 'en', label: 'English' },
                  { code: 'so', label: 'Somali (Af-Soomaali)' },
                ] as { code: AppLanguage; label: string }[]
              ).map((lang) => (
                <ModalOption
                  key={lang.code}
                  label={lang.label}
                  selected={settings.language === lang.code}
                  onPress={() => {
                    updateSettings({ language: lang.code });
                    setModalKind(null);
                  }}
                />
              ))}

            {modalKind === 'quality' &&
              QUALITIES.map((q) => (
                <ModalOption
                  key={q}
                  label={q}
                  selected={settings.preferredQuality === q}
                  onPress={() => {
                    updateSettings({ preferredQuality: q });
                    setModalKind(null);
                  }}
                />
              ))}

            {modalKind === 'data' &&
              DATA_MODES.map((m) => (
                <ModalOption
                  key={m}
                  label={m}
                  selected={settings.mobileDataMode === m}
                  onPress={() => {
                    updateSettings({ mobileDataMode: m });
                    setModalKind(null);
                  }}
                />
              ))}
          </View>
        </Pressable>
      </Modal>
    </ScreenWrapper>
  );
}

function SettingNavRow({
  icon,
  label,
  value,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.78 }]}>
      <Ionicons name={icon} size={19} color={colors.textSecondary} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      {value ? (
        <Text style={[styles.rowValue, { color: colors.textSecondary }]}>{value}</Text>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function SettingSwitchRow({
  icon,
  label,
  value,
  onValueChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={19} color={colors.textSecondary} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#374151', true: colors.primary }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

function Divider() {
  const { colors } = useAppTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

function ModalOption({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.modalOption,
        selected && { backgroundColor: 'rgba(124, 58, 237, 0.2)' },
      ]}>
      <Text style={[styles.modalOptionText, { color: colors.text }]}>{label}</Text>
      {selected && <Ionicons name="checkmark" size={18} color={colors.primaryLight} />}
    </Pressable>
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
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 8,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  groupBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    marginLeft: 44,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
  },
  modalOptionText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
