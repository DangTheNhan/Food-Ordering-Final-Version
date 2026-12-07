import React, { useCallback, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { newIntentKey } from '../../api/clientCore';
import { useSession } from '../../auth/SessionContext';
import { PAYMENT_METHODS } from '../../constants/paymentMethods';
import { customerData } from '../../services/customerData';
import { orderData } from '../../services/orderData';
import { Theme } from '../../theme';
import { Button, Card, Choice, Field, Heading, Label, money, Muted, Notice, Page, Status, useAction, useRead } from '../P02/CustomerUI';

const ambiguousResponse = error => ['NETWORK_ERROR', 'TIMEOUT', 'DATA_SERVICE_UNAVAILABLE', 'INTERNAL_ERROR'].includes(error.code);

function Totals({ quote }) {
  return (
    <Card>
      <Label>{quote.shopName}</Label>
      {quote.items.map(item => (
        <View key={item.lineId} style={styles.rowBetween}>
          <Muted>{item.quantity} × {item.nameSnapshot}</Muted>
          <Muted>{money(item.lineTotalVnd)}</Muted>
        </View>
      ))}
      <View style={styles.divider} />
      <View style={styles.rowBetween}><Muted>Tiền món</Muted><Muted>{money(quote.subtotalVnd)}</Muted></View>
      {quote.discountVnd > 0 ? (
        <View style={styles.rowBetween}><Muted>Ưu đãi</Muted><Text style={styles.discountText}>−{money(quote.discountVnd)}</Text></View>
      ) : null}
      <View style={styles.rowBetween}><Muted>Phí giao</Muted><Muted>{money(quote.deliveryFeeVnd)}</Muted></View>
      <View style={styles.rowBetween}>
        <Label>Thu khi nhận món</Label>
        <Text style={styles.totalAmount}>{money(quote.grandTotalVnd)}</Text>
      </View>
      <Muted>{quote.address.receiverName} · {quote.address.addressText}</Muted>
    </Card>
  );
}

export function CheckoutScreen({ navigation }) {
  const uid = useSession().user.uid;
  const load = useCallback(async () => {
    const [cart, addresses] = await Promise.all([customerData.cart(uid), customerData.addresses(uid)]);
    return { cart, addresses };
  }, [uid]);
  const resource = useRead(load);
  const [addressId, setAddressId] = useState('');
  const [note, setNote] = useState('');
  const [voucher, setVoucher] = useState('');
  const [paymentId, setPaymentId] = useState('cod');
  const [priced, setPriced] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const attempt = useRef(null);
  const action = useAction();

  const selectedMethod = PAYMENT_METHODS.find(m => m.id === paymentId) ?? PAYMENT_METHODS[0];

  function place(payload, quote, version) {
    Keyboard.dismiss();
    if (selectedMethod.demoOnly) {
      AlertDemo();
      return;
    }
    action.run(async () => {
      if (!attempt.current) {
        attempt.current = {
          key: newIntentKey(),
          input: {
            ...payload,
            note: note.trim(),
            paymentMethod: 'COD',
            expectedGrandTotalVnd: quote.grandTotalVnd,
            expectedCartVersion: version,
            expectedQuoteKey: quote.quoteKey,
          },
        };
      }
      const { input, key } = attempt.current;
      try {
        const result = await orderData.place(uid, input, key);
        attempt.current = null;
        setRetrying(false);
        navigation.replace('CustomerOrderSuccess', { receipt: result, deliveryAddress: quote.address?.addressText });
      } catch (error) {
        if (ambiguousResponse(error)) {
          setRetrying(true);
          throw new Error('Chưa nhận được kết quả. Thử lại hoặc kiểm tra lịch sử đơn hàng.');
        }
        attempt.current = null;
        setRetrying(false);
        if (error.code === 'PRICE_CHANGED' && error.details?.quote) {
          setPriced({ quote: error.details.quote, version, payload });
        } else {
          setPriced(null);
          if (error.code === 'CART_VERSION_CONFLICT') resource.retry();
        }
        throw error;
      }
    });
  }

  function AlertDemo() {
    action.run(async () => {
      throw new Error('Card / E-Wallet đang ở chế độ giao diện mẫu (Demo). Hãy chọn COD để đặt đơn thật.');
    });
  }

  return (
    <Page>
      <Heading>Thông tin giao hàng</Heading>
      <Notice>{action.message}</Notice>
      {retrying && priced ? (
        <>
          <Totals quote={priced.quote} />
          <Button
            title="Thử nhận kết quả đặt đơn"
            testID="retry-order-create"
            disabled={action.busy}
            onPress={() => place(priced.payload, priced.quote, priced.version)}
          />
          <Button outline title="Xem lịch sử đơn" onPress={() => navigation.navigate('MainTabs', { screen: 'CustomerOrderHistory' })} />
        </>
      ) : (
        <Status resource={resource}>
          {({ cart, addresses }) => {
            if (!cart.items.length) {
              return (
                <>
                  <Muted>Giỏ đang trống. Xem lịch sử nếu bạn vừa gửi đơn.</Muted>
                  <Button outline title="Xem lịch sử đơn" onPress={() => navigation.navigate('MainTabs', { screen: 'CustomerOrderHistory' })} />
                </>
              );
            }
            const address = addresses.rows.find(row => row.id === addressId)
              ?? addresses.rows.find(row => row.id === addresses.defaultId) ?? addresses.rows[0];
            const payload = {
              shopId: cart.shopId,
              items: cart.items,
              addressId: address?.id,
              ...(voucher.trim() ? { voucherCode: voucher.trim() } : {}),
            };
            const quote = priced?.version === cart.version && priced.payload.addressId === address?.id ? priced.quote : null;

            return (
              <>
                <Label>Địa chỉ nhận</Label>
                {addresses.rows.map(row => (
                  <Choice
                    key={row.id}
                    title={`${row.label} · ${row.addressText}`}
                    selected={row.id === address?.id}
                    onPress={() => { if (!action.busy) { setAddressId(row.id); setPriced(null); } }}
                  />
                ))}
                {!address ? <Muted>Thêm địa chỉ để nhận hàng.</Muted> : null}
                <Button
                  outline
                  title="Quản lý địa chỉ"
                  disabled={action.busy}
                  onPress={() => { setPriced(null); navigation.navigate('CustomerAddresses'); }}
                />

                <Field label="Ghi chú cho quán" value={note} onChangeText={setNote} editable={!action.busy} multiline maxLength={500} />
                <Field
                  label="Mã ưu đãi"
                  testID="checkout-voucher"
                  value={voucher}
                  editable={!action.busy}
                  onChangeText={value => { setVoucher(value); setPriced(null); }}
                  maxLength={40}
                />

                <Label>Phương thức thanh toán</Label>
                <View style={styles.methodList}>
                  {PAYMENT_METHODS.map(method => {
                    const selected = paymentId === method.id;
                    return (
                      <TouchableOpacity
                        key={method.id}
                        testID={`payment-method-${method.id}`}
                        style={[styles.methodCard, selected && styles.methodSelected]}
                        disabled={action.busy}
                        onPress={() => setPaymentId(method.id)}
                        activeOpacity={0.85}
                      >
                        <View style={[styles.methodIcon, selected && styles.methodIconSelected]}>
                          <Ionicons name={method.icon} size={22} color={selected ? '#fff' : Theme.colors.text.secondary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.methodTitleRow}>
                            <Text style={[styles.methodLabel, selected && styles.methodLabelSelected]}>{method.label}</Text>
                            {method.demoOnly ? (
                              <View style={styles.demoBadge}><Text style={styles.demoBadgeText}>Demo</Text></View>
                            ) : null}
                          </View>
                          <Text style={styles.methodSub}>{method.subtitle}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedMethod.demoOnly ? (
                  <Notice>Phương thức {selectedMethod.label} chỉ hiển thị minh họa (Demo). Vui lòng chọn COD để đặt đơn thật.</Notice>
                ) : null}

                {quote ? (
                  <>
                    <Totals quote={quote} />
                    <Button
                      title={action.busy ? 'Đang gửi…' : 'Xác nhận đặt đơn COD'}
                      testID="confirm-order"
                      disabled={action.busy || selectedMethod.demoOnly}
                      onPress={() => place(payload, quote, cart.version)}
                    />
                  </>
                ) : (
                  <Button
                    title={action.busy ? 'Đang kiểm tra…' : 'Kiểm tra giá và ưu đãi'}
                    testID="quote-order"
                    disabled={!address || action.busy}
                    onPress={() => {
                      Keyboard.dismiss();
                      action.run(async () => setPriced({ quote: await orderData.quote(uid, payload), version: cart.version, payload }));
                    }}
                  />
                )}
              </>
            );
          }}
        </Status>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  divider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 4 },
  discountText: { color: Theme.colors.feedback.success, fontWeight: '700', fontSize: 14 },
  totalAmount: { fontSize: 18, fontWeight: '800', color: Theme.colors.primary },
  methodList: { gap: 10 },
  methodCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Theme.colors.surface.light,
    borderRadius: 18, padding: 14, borderWidth: 1.5, borderColor: '#EAEAEF', ...Theme.shadows.light,
  },
  methodSelected: { borderColor: Theme.colors.primary, backgroundColor: '#FFF5F2' },
  methodIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: Theme.colors.background.light,
    justifyContent: 'center', alignItems: 'center',
  },
  methodIconSelected: { backgroundColor: Theme.colors.primary },
  methodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  methodLabel: { fontSize: 15, fontWeight: '700', color: Theme.colors.text.primaryLight },
  methodLabelSelected: { color: Theme.colors.primary },
  methodSub: { fontSize: 12, color: Theme.colors.text.secondary, marginTop: 2 },
  demoBadge: {
    backgroundColor: '#FFF3CD', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2,
  },
  demoBadgeText: { color: '#996500', fontSize: 10, fontWeight: '800' },
});
