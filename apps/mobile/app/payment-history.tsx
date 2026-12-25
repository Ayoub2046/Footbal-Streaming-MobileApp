import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { ScreenWrapper } from '@/src/components/ScreenWrapper';
import { apiClient, EvcPaymentRecordDto } from '@/src/services/api/client';
import { useAppTheme } from '@/src/theme/ThemeContext';
import { RADII } from '@/src/theme/tokens';

export default function PaymentHistoryScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [items, setItems] = useState<EvcPaymentRecordDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    apiClient
      .fetchMyPayments()
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch(() => {
        if (active) {
          setErrorMsg(
            'Unable to reach backend payment history right now. Sign in while connected to view verified EVC Plus receipts.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const badgeColorForStatus = (status: EvcPaymentRecordDto['status']) => {
    switch (status) {
      case 'SUCCESS':
        return colors.success;
      case 'PENDING':
      case 'CREATED':
        return colors.warning;
      default:
        return colors.live;
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Payment History</Text>
        <View style={{ width: 22 }} />
      </View>

      {errorMsg ? (
        <View
          style={[
            styles.infoCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.primaryLight} />
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>{errorMsg}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.list}
          ListEmptyComponent={
            <EmptyState
              iconName="receipt-outline"
              title="No Payments Yet"
              description="Your Hormuud EVC Plus subscription receipts will appear here."
              actionLabel="View Plans"
              onActionPress={() => router.push('/subscription')}
            />
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.planLabel, { color: colors.text }]}>
                  {item.planCode.toUpperCase()} PLAN
                </Text>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: `${badgeColorForStatus(item.status)}26` },
                  ]}>
                  <Text
                    style={[
                      styles.statusText,
                      { color: badgeColorForStatus(item.status) },
                    ]}>
                    {item.status}
                  </Text>
                </View>
              </View>

              <Text style={[styles.amount, { color: colors.text }]}>
                ${(item.amountCents / 100).toFixed(2)} {item.currency}
                {item.isTestMode ? ' (TEST MODE)' : ''}
              </Text>

              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                Ref: {item.referenceId} • EVC: {item.payerPhone}
              </Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                Merchant: {item.merchantBusinessNameSnapshot} ({item.merchantReceivingNumberSnapshot})
              </Text>
              <Text style={[styles.dateText, { color: colors.textMuted }]}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </View>
          )}
        />
      )}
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
  headerTitle: { fontSize: 20, fontWeight: '800' },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  infoCard: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  infoText: { flex: 1, fontSize: 12, lineHeight: 17 },
  list: { padding: 16, gap: 12 },
  emptyContainer: { flexGrow: 1 },
  card: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 5,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planLabel: { fontSize: 13, fontWeight: '800' },
  statusPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '800' },
  amount: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  meta: { fontSize: 12 },
  dateText: { fontSize: 11, marginTop: 2 },
});
