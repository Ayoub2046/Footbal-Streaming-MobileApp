import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { LineupPlayer } from '../types/domain';
import { RADII } from '../theme/tokens';

interface TacticalPitchProps {
  teamName: string;
  formation: string;
  primaryColor: string;
  secondaryColor: string;
  players: LineupPlayer[];
  manager?: string;
}

/**
 * Broadcast-style 2D Football Tactical Pitch showing exact Starting XI positions,
 * jersey numbers, captain badge, and player ratings using react-native-svg.
 */
export function TacticalPitch({
  teamName,
  formation,
  primaryColor,
  secondaryColor,
  players,
  manager,
}: TacticalPitchProps) {
  return (
    <View style={styles.wrapper}>
      {/* Pitch Top Header Bar */}
      <View style={styles.topBar}>
        <View style={styles.teamMeta}>
          <View
            style={[
              styles.colorDot,
              { backgroundColor: primaryColor, borderColor: secondaryColor },
            ]}
          />
          <Text style={styles.teamTitle} numberOfLines={1}>
            {teamName}
          </Text>
        </View>
        <View style={styles.formationPill}>
          <Text style={styles.formationText}>{formation}</Text>
        </View>
      </View>

      {/* SVG Pitch Canvas + Positioned Player Nodes */}
      <View style={styles.pitchContainer}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 340 460"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}>
          {/* Base Grass */}
          <Rect x="0" y="0" width="340" height="460" fill="#0D4A2E" />
          {/* Alternating Mowed Pitch Stripes */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((stripe) => (
            <Rect
              key={stripe}
              x="0"
              y={stripe * 52}
              width="340"
              height="26"
              fill="rgba(255,255,255,0.035)"
            />
          ))}

          {/* Outer Pitch Lines */}
          <Rect
            x="14"
            y="14"
            width="312"
            height="432"
            fill="none"
            stroke="rgba(255,255,255,0.34)"
            strokeWidth="1.5"
          />

          {/* Halfway Line & Center Circle */}
          <Line
            x1="14"
            y1="230"
            x2="326"
            y2="230"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1.4"
          />
          <Circle
            cx="170"
            cy="230"
            r="44"
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1.4"
          />
          <Circle cx="170" cy="230" r="3" fill="rgba(255,255,255,0.5)" />

          {/* Top Penalty Box (Attacking Goal) */}
          <Rect
            x="82"
            y="14"
            width="176"
            height="66"
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1.4"
          />
          <Rect
            x="126"
            y="14"
            width="88"
            height="24"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
          />
          <Path
            d="M 134 80 A 38 38 0 0 0 206 80"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
          />

          {/* Bottom Penalty Box (Own Goalkeeper) */}
          <Rect
            x="82"
            y="380"
            width="176"
            height="66"
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1.4"
          />
          <Rect
            x="126"
            y="422"
            width="88"
            height="24"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
          />
          <Path
            d="M 134 380 A 38 38 0 0 1 206 380"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
          />
        </Svg>

        {/* Positioned Players */}
        {players.map((p) => {
          const leftPct = Math.max(8, Math.min(92, p.x ?? 50));
          const topPct = Math.max(7, Math.min(91, p.y ?? 50));
          const isGk = p.position === 'GK';
          const jerseyBg = isGk ? '#F59E0B' : primaryColor;
          const jerseyBorder = isGk ? '#FEF3C7' : secondaryColor;

          return (
            <View
              key={p.id}
              style={[
                styles.playerNode,
                {
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                },
              ]}>
              <View style={styles.jerseyWrap}>
                <View
                  style={[
                    styles.jerseyCircle,
                    {
                      backgroundColor: jerseyBg,
                      borderColor: jerseyBorder,
                    },
                  ]}>
                  <Text style={styles.jerseyNumber}>{p.number}</Text>
                </View>

                {p.isCaptain ? (
                  <View style={styles.captainBadge}>
                    <Text style={styles.captainText}>C</Text>
                  </View>
                ) : null}

                <View
                  style={[
                    styles.ratingChip,
                    {
                      backgroundColor:
                        p.rating >= 8.0
                          ? '#16A34A'
                          : p.rating >= 7.2
                          ? '#2563EB'
                          : '#4B5563',
                    },
                  ]}>
                  <Text style={styles.ratingText}>{p.rating.toFixed(1)}</Text>
                </View>
              </View>

              <View style={styles.namePill}>
                <Text style={styles.playerName} numberOfLines={1}>
                  {p.shortName}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {manager ? (
        <View style={styles.managerFooter}>
          <Text style={styles.managerLabel}>Head Coach</Text>
          <Text style={styles.managerName}>{manager}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: RADII.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
    backgroundColor: '#0A2E1E',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(8, 11, 24, 0.72)',
  },
  teamMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  teamTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  formationPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(34, 197, 94, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.5)',
  },
  formationText: {
    color: '#86EFAC',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  pitchContainer: {
    width: '100%',
    height: 410,
    position: 'relative',
  },
  playerNode: {
    position: 'absolute',
    width: 68,
    marginLeft: -34,
    marginTop: -24,
    alignItems: 'center',
    gap: 3,
  },
  jerseyWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jerseyCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 4,
  },
  jerseyNumber: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  captainBadge: {
    position: 'absolute',
    left: -5,
    top: -3,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#F59E0B',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captainText: {
    color: '#111827',
    fontSize: 8,
    fontWeight: '900',
  },
  ratingChip: {
    position: 'absolute',
    right: -12,
    top: -5,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },
  namePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
    backgroundColor: 'rgba(8, 11, 24, 0.82)',
    maxWidth: 68,
  },
  playerName: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  managerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: 'rgba(8, 11, 24, 0.72)',
  },
  managerLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '600',
  },
  managerName: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
