import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';
import { RADII } from '../theme/tokens';
import { Channel } from '../types/domain';
import { parseExternalLiveUrl } from '../utils/streamEmbed';
import { ChannelBadge } from './ChannelBadge';

interface ChannelCardProps {
  channel: Channel;
  isFavorite: boolean;
  isActive?: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
}

export function ChannelCard({
  channel,
  isFavorite,
  isActive = false,
  onPress,
  onToggleFavorite,
}: ChannelCardProps) {
  const { colors } = useAppTheme();
  const streamMeta = parseExternalLiveUrl(channel.streamUrl);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: isActive ? colors.primary : colors.border,
        },
        pressed && { opacity: 0.88 },
      ]}>
      <ChannelBadge
        shortCode={channel.shortCode}
        primaryColor={channel.brandColor}
        secondaryColor={channel.secondaryColor}
        size={48}
      />

      <View style={styles.info}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {channel.name}
          </Text>
          {streamMeta.kind === 'youtube' ? (
            <View style={[styles.freeTag, { backgroundColor: 'rgba(220, 38, 38, 0.22)' }]}>
              <Text style={[styles.freeTagText, { color: '#F87171' }]}>YOUTUBE</Text>
            </View>
          ) : streamMeta.kind === 'facebook' ? (
            <View style={[styles.freeTag, { backgroundColor: 'rgba(24, 119, 242, 0.22)' }]}>
              <Text style={[styles.freeTagText, { color: '#60A5FA' }]}>FACEBOOK</Text>
            </View>
          ) : null}
          {channel.accessTier === 'FREE' && (
            <View style={[styles.freeTag, { backgroundColor: 'rgba(34, 197, 94, 0.16)' }]}>
              <Text style={[styles.freeTagText, { color: colors.success }]}>FREE</Text>
            </View>
          )}
        </View>

        <View style={styles.statusRow}>
          <View
            style={[
              styles.dot,
              { backgroundColor: channel.isLive ? colors.live : colors.textMuted },
            ]}
          />
          <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
            {channel.isLive ? 'Live' : 'Offline'} • {channel.category} • {channel.country}
          </Text>
        </View>

        <Text style={[styles.program, { color: colors.textMuted }]} numberOfLines={1}>
          {channel.currentProgram}
        </Text>
      </View>

      <Pressable
        onPress={onToggleFavorite}
        hitSlop={10}
        accessibilityLabel={`Favorite ${channel.name}`}>
        <Ionicons
          name={isFavorite ? 'heart' : 'heart-outline'}
          size={20}
          color={isFavorite ? colors.primaryLight : colors.textSecondary}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12,
  },
  info: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
  },
  freeTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  freeTagText: {
    fontSize: 9,
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  meta: {
    fontSize: 12,
    fontWeight: '500',
  },
  program: {
    fontSize: 11,
  },
});
