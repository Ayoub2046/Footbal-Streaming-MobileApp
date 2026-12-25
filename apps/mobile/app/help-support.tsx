import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

const FAQS = [
  {
    q: 'How do Free Movies and Offline Downloads work?',
    a: 'Movies marked FREE can be streamed without a subscription. When offline rights are enabled by SomStream administrators, you can download them into your protected offline vault and play them without internet until the expiration window ends.',
  },
  {
    q: 'Can I watch Live TV or Live Sports offline?',
    a: 'No. Live TV channels and Live Sports broadcasts require an active internet connection and cannot be downloaded offline.',
  },
  {
    q: 'How do I switch between English and Somali?',
    a: 'Open Profile → Settings → Language and choose between English and Somali (Af-Soomaali).',
  },
  {
    q: 'Why does a match show live scores without a video stream?',
    a: 'Sports score feeds and live video broadcasting rights are licensed separately. When a fixture includes a licensed broadcast channel, a Watch Live Stream button is displayed.',
  },
];

export default function HelpSupportScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [ticketSent, setTicketSent] = useState(false);

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Help & Support</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Frequently Asked Questions
        </Text>

        {FAQS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <Pressable
              key={item.q}
              onPress={() => setOpenIdx(open ? null : idx)}
              style={[
                styles.faqCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.faqTop}>
                <Text style={[styles.faqQ, { color: colors.text }]}>{item.q}</Text>
                <Ionicons
                  name={open ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textSecondary}
                />
              </View>
              {open && (
                <Text style={[styles.faqA, { color: colors.textSecondary }]}>{item.a}</Text>
              )}
            </Pressable>
          );
        })}

        <View
          style={[
            styles.supportBox,
            { backgroundColor: colors.surface, borderColor: colors.borderAccent },
          ]}>
          <Text style={[styles.supportTitle, { color: colors.text }]}>
            Need Direct Assistance?
          </Text>
          <Text style={[styles.supportSub, { color: colors.textSecondary }]}>
            Our Somali & English support team responds via support@somstream.demo.
          </Text>
          {ticketSent ? (
            <Text style={[styles.sentMsg, { color: colors.success }]}>
              Support request logged (demo mode).
            </Text>
          ) : (
            <GradientButton
              title="Contact Support"
              compact
              onPress={() => setTicketSent(true)}
            />
          )}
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
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  faqCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 8,
  },
  faqTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqQ: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  faqA: {
    fontSize: 13,
    lineHeight: 19,
  },
  supportBox: {
    marginTop: 8,
    padding: 16,
    borderRadius: RADII.xl,
    borderWidth: 1,
    gap: 10,
  },
  supportTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  supportSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  sentMsg: {
    fontSize: 13,
    fontWeight: '700',
  },
});
