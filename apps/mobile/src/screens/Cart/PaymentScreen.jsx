import React, { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { Theme } from '../../theme';
import { LoadingOverlay } from '../../common';
import { formatVnd } from '../../common/atoms/PriceTag';
import { PAYMENT_METHODS } from '../../constants/paymentMethods';
import { useSession } from '../../auth/SessionContext';
import { newIntentKey } from '../../api/clientCore';
import { orderData } from '../../services/orderData';

const SummaryRow = ({ label, value, isTotal = false, isDiscount = false }) => (
  <View style={[styles.summaryRow, isTotal && styles.summaryRowTotal]}>
    <Text style={[styles.summaryLabel, isTotal && styles.summaryLabelBold]}>{label}</Text>
    <Text style={[styles.summaryValue, isTotal && styles.summaryValueBold, isDiscount && { color: Theme.colors.feedback.success }]}>
      {value}
    </Text>
  </View>
);

const PaymentOptionCard = ({ method, isSelected, onSelect }) => (
  <TouchableOpacity
    style={[styles.methodCard, isSelected && styles.methodCardSelected]}
    onPress={() => onSelect(method.id)}
    activeOpacity={0.85}
  >
    <View style={[styles.methodIconCircle, isSelected && styles.methodIconCircleSelected]}>
      <Icon name={method.icon} size={24} color={isSelected ? Theme.colors.surface.light : Theme.colors.text.secondary} />
    </View>
    <View style={{ flex: 1 }}>
      <View style={styles.titleRow}>
        <Text style={[styles.methodLabel, isSelected && styles.methodLabelSelected]}>{method.label}</Text>
        {method.demoOnly ? <View style={styles.demoBadge}><Text style={styles.demoBadgeText}>Demo</Text></View> : null}
      </View>
      <Text style={styles.methodSubtitle}>{method.subtitle}</Text>
    </View>
    <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
      {isSelected ? <View style={styles.radioInner} /> : null}
    </View>
  </TouchableOpacity>
);

const PaymentScreen = ({ navigation, route }) => {
  const uid = useSession().user.uid;
  const insets = useSafeAreaInsets();
  const { quote, payload, note = '', cartVersion } = route.params ?? {};
  const [selectedMethodId, setSelectedMethodId] = useState('cod');
  const [isProcessing, setIsProcessing] = useState(false);
  const intentKeyRef = useRef(newIntentKey());

  const selectedMethod = PAYMENT_METHODS.find(m => m.id === selectedMethodId) ?? PAYMENT_METHODS[0];
  const grandTotalVnd = quote?.grandTotalVnd ?? 0;

  const handleConfirmOrder = async () => {
    if (selectedMethod.demoOnly) {
      Alert.alert(
        'Chế độ giao diện mẫu (Demo)',
        'Thẻ tín dụng và Ví điện tử chưa kết nối cổng thanh toán thật. Vui lòng chọn COD để đặt đơn.',
      );
      return;
    }
    if (!quote || !payload) {
      Alert.alert('Thiếu báo giá', 'Quay lại màn Checkout để lấy báo giá từ máy chủ.');
      return;
    }
    setIsProcessing(true);
    try {
      const result = await orderData.place(uid, {
        ...payload,
        note: String(note).trim(),
        paymentMethod: 'COD',
        expectedGrandTotalVnd: quote.grandTotalVnd,
        expectedCartVersion: cartVersion,
        expectedQuoteKey: quote.quoteKey,
      }, intentKeyRef.current);
      navigation.replace('CustomerOrderSuccess', {
        receipt: result,
        deliveryAddress: quote.address?.addressText || '',
      });
    } catch (error) {
      Alert.alert('Chưa đặt được đơn', error.message || 'Vui lòng thử lại.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <LoadingOverlay isVisible={isProcessing} message="Đang gửi đơn COD..." />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Chọn phương thức thanh toán</Text>
          <View style={styles.methodList}>
            {PAYMENT_METHODS.map(method => (
              <PaymentOptionCard
                key={method.id}
                method={method}
                isSelected={selectedMethodId === method.id}
                onSelect={setSelectedMethodId}
              />
            ))}
          </View>
        </View>

        {quote ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Chi tiết thanh toán</Text>
            <View style={styles.summaryCard}>
              <SummaryRow label="Tiền món" value={formatVnd(quote.subtotalVnd)} />
              <SummaryRow label="Phí giao" value={formatVnd(quote.deliveryFeeVnd)} />
              {quote.discountVnd > 0 ? <SummaryRow label="Ưu đãi" value={`−${formatVnd(quote.discountVnd)}`} isDiscount /> : null}
              <SummaryRow label="Tổng cộng" value={formatVnd(grandTotalVnd)} isTotal />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.bottomSheet, { paddingBottom: Math.max(insets.bottom, Theme.spacing.l) }]}>
        <View style={styles.bottomTotalWrapper}>
          <Text style={styles.bottomTotalLabel}>Tổng thanh toán</Text>
          <Text style={styles.bottomTotalAmount}>{formatVnd(grandTotalVnd)}</Text>
        </View>
        <TouchableOpacity
          testID="confirm-order"
          style={[styles.confirmBtn, selectedMethod.demoOnly && styles.confirmBtnDisabled]}
          onPress={handleConfirmOrder}
          activeOpacity={0.85}
        >
          <Text style={styles.confirmBtnText}>{selectedMethod.demoOnly ? 'Chỉ hỗ trợ COD' : 'Xác nhận đặt COD'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default PaymentScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.colors.background.light },
  scrollContent: { padding: Theme.spacing.l, paddingBottom: 140 },
  section: { marginBottom: Theme.spacing.xl },
  sectionTitle: { ...Theme.typography.h3, color: Theme.colors.text.primaryLight, marginBottom: Theme.spacing.m, fontWeight: '800' },
  methodList: { gap: Theme.spacing.m },
  methodCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Theme.colors.surface.light,
    borderRadius: Theme.radius.large, padding: 16, borderWidth: 2, borderColor: '#FFFFFF', ...Theme.shadows.light,
  },
  methodCardSelected: { borderColor: Theme.colors.primary, backgroundColor: '#FFF0ED' },
  methodIconCircle: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: Theme.colors.background.light,
    justifyContent: 'center', alignItems: 'center', marginRight: Theme.spacing.m,
  },
  methodIconCircleSelected: { backgroundColor: Theme.colors.primary },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  methodLabel: { ...Theme.typography.subtitle1, color: Theme.colors.text.primaryLight, fontWeight: '700', fontSize: 15 },
  methodLabelSelected: { color: Theme.colors.primary },
  methodSubtitle: { fontSize: 12, color: Theme.colors.text.secondary, marginTop: 2 },
  demoBadge: { backgroundColor: '#FFF3CD', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  demoBadgeText: { color: '#996500', fontSize: 10, fontWeight: '800' },
  radioOuter: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Theme.colors.border, justifyContent: 'center', alignItems: 'center' },
  radioOuterSelected: { borderColor: Theme.colors.primary },
  radioInner: { width: 11, height: 11, borderRadius: 5.5, backgroundColor: Theme.colors.primary },
  summaryCard: { backgroundColor: Theme.colors.surface.light, borderRadius: Theme.radius.large, padding: Theme.spacing.l, ...Theme.shadows.light },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Theme.spacing.s },
  summaryRowTotal: { marginTop: Theme.spacing.m, marginBottom: 0, paddingTop: Theme.spacing.m, borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  summaryLabel: { ...Theme.typography.body2, color: Theme.colors.text.secondary },
  summaryLabelBold: { ...Theme.typography.subtitle1, color: Theme.colors.text.primaryLight, fontWeight: '800' },
  summaryValue: { ...Theme.typography.body2, color: Theme.colors.text.primaryLight, fontWeight: '700' },
  summaryValueBold: { ...Theme.typography.h3, color: Theme.colors.primary, fontWeight: '800' },
  bottomSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Theme.colors.surface.light,
    paddingHorizontal: Theme.spacing.l, paddingTop: Theme.spacing.l, flexDirection: 'row', alignItems: 'center',
    borderTopLeftRadius: 28, borderTopRightRadius: 28, ...Theme.shadows.large,
  },
  bottomTotalWrapper: { flex: 1 },
  bottomTotalLabel: { ...Theme.typography.caption, color: Theme.colors.text.secondary, marginBottom: 2 },
  bottomTotalAmount: { ...Theme.typography.h3, color: Theme.colors.text.primaryLight, fontWeight: '800' },
  confirmBtn: { backgroundColor: Theme.colors.primary, borderRadius: Theme.radius.pill, paddingHorizontal: 22, height: 52, justifyContent: 'center', alignItems: 'center' },
  confirmBtnDisabled: { opacity: 0.5 },
  confirmBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});
