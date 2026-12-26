import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GradientButton } from '@/src/components/GradientButton';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { MOCK_SUBSCRIPTION_PLANS } from '@/src/data/mockData';
import {
  apiClient,
  EvcCheckoutConfig,
  EvcPaymentRecordDto,
} from '@/src/services/api/client';
import { useApp } from '@/src/state/AppContext';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { GRADIENTS, RADII } from '@/src/theme/tokens';

export default function SubscriptionScreen() {
  const router = useRouter();
  const { user, refreshUserFromBackend } = useApp();
  const { colors } = useAppTheme();

  const [checkoutConfig, setCheckoutConfig] = useState<EvcCheckoutConfig | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<'weekly' | 'monthly' | 'yearly' | null>(null);
  const [evcPhone, setEvcPhone] = useState(() => {
    const digits = (user.phoneNumber ?? '').replace(/[^0-9]/g, '');
    return digits.length >= 9 ? digits : '25261';
  });
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [activePayment, setActivePayment] = useState<EvcPaymentRecordDto | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    apiClient
      .getEvcCheckoutConfig()
      .then((cfg) => {
        if (active) setCheckoutConfig(cfg);
      })
      .catch(() => {
        // Fallback displays local plan summary and informs user backend is required for payment
      });
    return () => {
      active = false;
    };
  }, []);

  const openEvcCheckout = (planId: 'free' | 'weekly' | 'monthly' | 'yearly') => {
    if (planId === 'free') {
      setGatewayNotice(
        'Free tier includes approved Free Live TV channels and eligible FREE MOVIES.'
      );
      return;
    }
    setErrorMsg('');
    setActivePayment(null);
    setSelectedPlan(planId);
  };

  const selectedBackendPlan = checkoutConfig?.plans.find((p) => p.code === selectedPlan);
  const selectedFallbackPlan = MOCK_SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlan);

  const handleConfirmEvcPayment = async () => {
    if (!selectedPlan) return;
    const cleaned = evcPhone.replace(/[^0-9+]/g, '');
    if (cleaned.length < 9) {
      setErrorMsg('Enter a valid Somali EVC Plus phone number (e.g., 252615000111).');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const idempotencyKey = `mob_${selectedPlan}_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const res = await apiClient.initiateEvcPayment({
        planCode: selectedPlan,
        payerPhone: cleaned,
        idempotencyKey,
      });

      setActivePayment(res.payment);
      setGatewayNotice(res.authorizationPrompt);
      if (res.payment.status === 'SUCCESS') {
        await refreshUserFromBackend();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to initiate Hormuud EVC Plus payment. Ensure backend API is reachable and you are signed in.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshPaymentStatus = async () => {
    if (!activePayment) return;
    setCheckingStatus(true);
    try {
      const res = await apiClient.getEvcPaymentStatus(activePayment.referenceId);
      setActivePayment(res.payment);
      if (res.payment.status === 'SUCCESS') {
        await refreshUserFromBackend();
        setGatewayNotice('Payment verified by backend! Your SomStream subscription is now active.');
      } else {
        setGatewayNotice(
          `Transaction ${res.payment.referenceId} status: ${res.payment.status}. Subscriptions activate only after verified Hormuud confirmation.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status check failed.');
    } finally {
      setCheckingStatus(false);
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>My Subscription</Text>
        <Pressable onPress={() => router.push('/payment-history')} hitSlop={10}>
          <Ionicons name="receipt-outline" size={21} color={colors.primaryLight} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Current Plan Summary */}
        <LinearGradient
          colors={GRADIENTS.freeBanner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.currentCard, { borderColor: colors.borderAccent }]}>
          <View style={styles.currentTop}>
            <View>
              <Text style={styles.currentLabel}>CURRENT PLAN</Text>
              <Text style={styles.currentPlanName}>{user.subscriptionTier}</Text>
            </View>
            <View style={[styles.statusChip, { backgroundColor: colors.success }]}>
              <Text style={styles.statusChipText}>{user.subscriptionStatus}</Text>
            </View>
          </View>
          <Text style={styles.currentValid}>
            {user.subscriptionExpiresAt
              ? `Valid until ${user.subscriptionExpiresAt}`
              : 'Free access active — pay securely via Hormuud EVC Plus to upgrade'}
          </Text>
        </LinearGradient>

        {/* EVC Plus Provider Mode Banner */}
        <View
          style={[
            styles.evcBanner,
            {
              backgroundColor: checkoutConfig?.isTestMode
                ? 'rgba(245, 158, 11, 0.14)'
                : 'rgba(34, 197, 94, 0.12)',
              borderColor: checkoutConfig?.isTestMode
                ? 'rgba(245, 158, 11, 0.4)'
                : 'rgba(34, 197, 94, 0.35)',
            },
          ]}>
          <Ionicons
            name="phone-portrait-outline"
            size={18}
            color={checkoutConfig?.isTestMode ? colors.warning : colors.success}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.evcTitle, { color: colors.text }]}>
              Hormuud EVC Plus {checkoutConfig?.isTestMode ? '(TEST MODE)' : ''}
            </Text>
            <Text style={[styles.evcSub, { color: colors.textSecondary }]}>
              {checkoutConfig
                ? `Merchant: ${checkoutConfig.merchant.businessName} (${checkoutConfig.merchant.receivingNumber}) • Never enter your EVC PIN in SomStream.`
                : 'Authoritative plan pricing and EVC Plus checkout verification are enforced by the SomStream backend.'}
            </Text>
          </View>
        </View>

        {gatewayNotice ? (
          <View
            style={[
              styles.noticeBox,
              { backgroundColor: 'rgba(124, 58, 237, 0.16)', borderColor: colors.borderAccent },
            ]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primaryLight} />
            <Text style={[styles.noticeText, { color: colors.text }]}>{gatewayNotice}</Text>
          </View>
        ) : null}

        {/* Plans List */}
        {MOCK_SUBSCRIPTION_PLANS.map((plan) => {
          const backendPlan = checkoutConfig?.plans.find((p) => p.code === plan.id);
          const authoritativePrice = backendPlan
            ? backendPlan.priceCents === 0
              ? '$0'
              : `$${(backendPlan.priceCents / 100).toFixed(2)}`
            : plan.priceLabel;
          const isCurrent = user.subscriptionTier.toLowerCase() === plan.id;

          return (
            <View
              key={plan.id}
              style={[
                styles.planCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: plan.highlighted ? colors.primary : colors.border,
                },
              ]}>
              <View style={styles.planTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.planNameRow}>
                    <Text style={[styles.planName, { color: colors.text }]}>{plan.name}</Text>
                    {plan.badge && (
                      <View style={[styles.planBadge, { backgroundColor: colors.primary }]}>
                        <Text style={styles.planBadgeText}>{plan.badge}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.planDesc, { color: colors.textSecondary }]}>
                    {plan.description}
                  </Text>
                </View>

                <View style={styles.priceCol}>
                  <Text style={[styles.priceText, { color: colors.text }]}>
                    {authoritativePrice}
                  </Text>
                  <Text style={[styles.periodText, { color: colors.textMuted }]}>
                    {plan.periodLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.featuresList}>
                {plan.features.map((feat) => (
                  <View key={feat} style={styles.featRow}>
                    <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                    <Text style={[styles.featText, { color: colors.textSecondary }]}>{feat}</Text>
                  </View>
                ))}
              </View>

              <GradientButton
                title={
                  isCurrent
                    ? 'Current Plan (Renew via EVC Plus)'
                    : plan.id === 'free'
                    ? 'Included Free Tier'
                    : `Pay with Hormuud EVC Plus`
                }
                variant={plan.highlighted ? 'primary' : 'secondary'}
                compact
                onPress={() => openEvcCheckout(plan.id)}
              />
            </View>
          );
        })}

        <Pressable
          onPress={() => router.push('/payment-history')}
          style={[
            styles.historyLink,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="receipt-outline" size={18} color={colors.primaryLight} />
          <Text style={[styles.historyLinkText, { color: colors.text }]}>
            View EVC Plus Payment History
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </ScrollView>

      {/* Hormuud EVC Plus Checkout Confirmation Modal */}
      <Modal
        visible={selectedPlan !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedPlan(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.backgroundSecondary, borderColor: colors.border },
            ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Hormuud EVC Plus Checkout
              </Text>
              <Pressable onPress={() => setSelectedPlan(null)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            {checkoutConfig?.isTestMode && (
              <View style={styles.testPill}>
                <Text style={styles.testPillText}>
                  TEST MODE — Awaiting Official Hormuud Live Credentials
                </Text>
              </View>
            )}

            <View
              style={[
                styles.summaryBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <SummaryLine
                label="Subscription Plan"
                value={selectedBackendPlan?.name ?? selectedFallbackPlan?.name ?? ''}
              />
              <SummaryLine
                label="Authoritative Amount"
                value={
                  selectedBackendPlan
                    ? `$${(selectedBackendPlan.priceCents / 100).toFixed(2)} ${selectedBackendPlan.currency}`
                    : selectedFallbackPlan?.priceLabel ?? ''
                }
              />
              <SummaryLine
                label="Merchant Business"
                value={checkoutConfig?.merchant.businessName ?? 'SomStream Media Ltd'}
              />
              <SummaryLine
                label="Receiving Account"
                value={checkoutConfig?.merchant.receivingNumber ?? 'Configured on Backend'}
              />
            </View>

            {!activePayment ? (
              <>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                  Your EVC Plus Phone Number (Never enter your EVC PIN)
                </Text>
                <TextInput
                  value={evcPhone}
                  onChangeText={setEvcPhone}
                  keyboardType="phone-pad"
                  placeholder="252615000111"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.phoneInput,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.borderAccent,
                      color: colors.text,
                    },
                  ]}
                />

                {errorMsg ? (
                  <Text style={[styles.errText, { color: colors.live }]}>{errorMsg}</Text>
                ) : null}

                <GradientButton
                  title={submitting ? 'Initiating EVC Plus...' : 'Confirm & Request EVC Prompt'}
                  loading={submitting}
                  onPress={handleConfirmEvcPayment}
                />
              </>
            ) : (
              <View style={styles.statusBox}>
                <Text style={[styles.txRef, { color: colors.primaryLight }]}>
                  Transaction Ref: {activePayment.referenceId}
                </Text>
                <Text style={[styles.txStatus, { color: colors.text }]}>
                  Status: {activePayment.status}
                </Text>
                <Text style={[styles.txHelp, { color: colors.textSecondary }]}>
                  Complete authorization on your Hormuud handset. Your subscription activates
                  automatically only once payment confirmation is verified.
                </Text>

                {activePayment.status === 'PENDING' ? (
                  <GradientButton
                    title={`Dial *712*${activePayment.merchantReceivingNumberSnapshot.replace(/^252/, '')}*${(activePayment.amountCents / 100).toFixed(2)}#`}
                    variant="secondary"
                    compact
                    onPress={() => {
                      const num = activePayment.merchantReceivingNumberSnapshot.replace(/^252/, '');
                      const amt = (activePayment.amountCents / 100).toFixed(2);
                      const ussd = `*712*${num}*${amt}#`;
                      void Linking.openURL(`tel:${encodeURIComponent(ussd)}`);
                    }}
                  />
                ) : null}

                {errorMsg ? (
                  <Text style={[styles.errText, { color: colors.live }]}>{errorMsg}</Text>
                ) : null}

                <GradientButton
                  title={checkingStatus ? 'Verifying...' : 'Verify Transaction Status'}
                  loading={checkingStatus}
                  onPress={handleRefreshPaymentStatus}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.sumRow}>
      <Text style={[styles.sumLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.sumVal, { color: colors.text }]}>{value}</Text>
    </View>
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
  headerTitle: { fontSize: 20, fontWeight: '800' },
  scroll: { paddingHorizontal: 16, paddingBottom: 32, gap: 14 },
  currentCard: { padding: 18, borderRadius: RADII.xl, borderWidth: 1, gap: 8 },
  currentTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  currentLabel: { color: '#C4B5FD', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  currentPlanName: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  currentValid: { color: '#E5E7EB', fontSize: 12 },
  evcBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  evcTitle: { fontSize: 13, fontWeight: '800' },
  evcSub: { fontSize: 11, lineHeight: 16 },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  noticeText: { flex: 1, fontSize: 12, lineHeight: 17 },
  planCard: { padding: 16, borderRadius: RADII.xl, borderWidth: 1.5, gap: 14 },
  planTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  planNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  planName: { fontSize: 17, fontWeight: '800' },
  planBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  planBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  planDesc: { fontSize: 12, lineHeight: 17 },
  priceCol: { alignItems: 'flex-end' },
  priceText: { fontSize: 20, fontWeight: '800' },
  periodText: { fontSize: 11 },
  featuresList: { gap: 7 },
  featRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featText: { flex: 1, fontSize: 12, lineHeight: 16 },
  historyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 10,
  },
  historyLinkText: { flex: 1, fontSize: 14, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  testPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 8,
  },
  testPillText: { color: '#FCD34D', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  summaryBox: { padding: 13, borderRadius: RADII.lg, borderWidth: 1, gap: 8 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  sumLabel: { fontSize: 12 },
  sumVal: { fontSize: 12, fontWeight: '700', textAlign: 'right', flex: 1 },
  inputLabel: { fontSize: 12, fontWeight: '600' },
  phoneInput: {
    height: 48,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '700',
  },
  errText: { fontSize: 12, fontWeight: '600' },
  statusBox: { gap: 10 },
  txRef: { fontSize: 13, fontWeight: '800' },
  txStatus: { fontSize: 16, fontWeight: '800' },
  txHelp: { fontSize: 12, lineHeight: 18 },
});
