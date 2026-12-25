import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageProps } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';
import { GRADIENTS, RADII } from '../theme/tokens';
import { AccessTier } from '../types/domain';

interface PosterCardProps {
  title: string;
  poster: ImageProps['source'];
  year: number;
  genre: string;
  durationOrSeasons: string;
  rating: number;
  accessTier: AccessTier;
  progress?: number;
  width?: number;
  height?: number;
  onPress: () => void;
}

export function PosterCard({
  title,
  poster,
  year,
  genre,
  durationOrSeasons,
  rating,
  accessTier,
  progress,
  width = 148,
  height = 216,
  onPress,
}: PosterCardProps) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          height,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        pressed && { opacity: 0.9, transform: [{ scale: 0.975 }] },
      ]}>
      <Image source={poster} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />

      <LinearGradient
        colors={GRADIENTS.posterOverlay}
        style={StyleSheet.absoluteFill}
        locations={[0.25, 0.62, 1]}
      />

      <View style={styles.topRow}>
        <View
          style={[
            styles.tierBadge,
            {
              backgroundColor:
                accessTier === 'FREE' ? colors.success : 'rgba(124, 58, 237, 0.92)',
            },
          ]}>
          <Text style={styles.tierText}>{accessTier}</Text>
        </View>

        <View style={styles.ratingPill}>
          <Ionicons name="star" size={10} color={colors.gold} />
          <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
        </View>
      </View>

      <View style={styles.bottomInfo}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {year} • {genre} • {durationOrSeasons}
        </Text>
        {typeof progress === 'number' && progress > 0 && progress < 1 ? (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(progress * 100)}%`, backgroundColor: colors.primary },
              ]}
            />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    overflow: 'hidden',
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 8,
  },
  tierBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tierText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(8, 11, 24, 0.72)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  bottomInfo: {
    padding: 10,
    gap: 3,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  meta: {
    color: '#D1D5DB',
    fontSize: 10,
    fontWeight: '500',
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
