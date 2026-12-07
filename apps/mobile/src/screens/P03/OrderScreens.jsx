import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { newIntentKey } from '../../api/clientCore';
import { useSession } from '../../auth/SessionContext';
import { SearchBar } from '../../common/atoms/SearchBar';
import { StatusBadge } from '../../common/atoms/StatusBadge';
import { orderData, statusLabel } from '../../services/orderData';
import { realtimeData } from '../../services/realtimeData';
import { Theme } from '../../theme';
import { Button, Card, Field, Heading, Label, money, Muted, Notice, Page, Row, useAction } from '../P02/CustomerUI';
import { LiveList, useLiveFeed, useScopedOrder } from '../P05/LiveRead';

const dateLabel = value => value?.toDate?.()?.toLocaleString('vi-VN') ?? '';
const orderTitle = order => order.shopNameSnapshot || 'Quán';

function statusBadgeTone(status) {
  if (status === 'COMPLETED') return 'success';
  if (status === 'CANCELLED' || status === 'REJECTED') return 'error';
  if (status === 'DELIVERING' || status === 'READY_FOR_PICKUP') return 'warning';
  return 'info';
}

export function OrderSuccessScreen({ navigation, route }) {
  const { receipt, deliveryAddress } = route.params;
  return (
    <Page>
      <View style={styles.successHero}>
        <View style={styles.ringOuter}>
          <View style={styles.ringMiddle}>
            <View style={styles.ringInner}>
              <Ionicons name="checkmark" size={56} color="#FFFFFF" />
            </View>
          </View>
        </View>
        <Heading>Đã gửi đơn cho quán</Heading>
        <Muted>Đơn hàng của bạn đã được ghi nhận trên hệ thống.</Muted>
      </View>

      <Card>
        <View style={styles.rowBetween}>
          <Muted>Trạng thái</Muted>
          <StatusBadge status={statusBadgeTone(receipt.status)} label={statusLabel[receipt.status] ?? receipt.status} />
        </View>
        <View style={styles.rowBetween}>
          <Muted>Mã đơn</Muted>
          <Label>{`Mã đơn · ${receipt.orderId}`}</Label>
        </View>
        <View style={styles.rowBetween}>
          <Muted>Thanh toán</Muted>
          <Text style={styles.totalHighlight}>COD · {money(receipt.amountDueVnd)}</Text>
        </View>
        {deliveryAddress ? (
          <View style={styles.rowBetween}>
            <Muted>Giao đến</Muted>
            <Muted>{deliveryAddress}</Muted>
          </View>
        ) : null}
      </Card>

      <Button
        title="Xem chi tiết đơn"
        testID="open-order-detail"
        onPress={() => navigation.replace('CustomerOrderDetail', { orderId: receipt.orderId })}
      />
      <Button
        outline
        title="Về trang chủ"
        onPress={() => navigation.navigate('MainTabs', { screen: 'customerHome' })}
      />
    </Page>
  );
}

const HISTORY_FILTERS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'ACTIVE', label: 'Đang xử lý' },
  { id: 'COMPLETED', label: 'Hoàn thành' },
  { id: 'CLOSED', label: 'Đã hủy / Từ chối' },
];

export function OrderHistoryScreen({ navigation }) {
  const uid = useSession().user.uid;
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const listen = useCallback((count, next, error) => realtimeData.listenOrders({ uid, role: 'customer' }, count, next, error), [uid]);
  const older = useCallback((count, cursor) => realtimeData.olderOrders({ uid, role: 'customer' }, count, cursor), [uid]);
  const feed = useLiveFeed({ listen, older });

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (feed.rows ?? []).filter(order => {
      if (filter === 'ACTIVE' && ['COMPLETED', 'CANCELLED', 'REJECTED'].includes(order.status)) return false;
      if (filter === 'COMPLETED' && order.status !== 'COMPLETED') return false;
      if (filter === 'CLOSED' && !['CANCELLED', 'REJECTED'].includes(order.status)) return false;
      if (q) {
        const matchId = order.id?.toLowerCase().includes(q);
        const matchShop = order.shopNameSnapshot?.toLowerCase().includes(q);
        if (!matchId && !matchShop) return false;
      }
      return true;
    });
  }, [feed.rows, filter, searchQuery]);

  const header = (
    <View style={styles.historyHeader}>
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Tìm theo mã đơn hoặc tên quán..."
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {HISTORY_FILTERS.map(item => {
          const active = filter === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(item.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <LiveList
      feed={{ ...feed, rows: filteredRows }}
      header={header}
      empty="Bạn chưa có đơn nào phù hợp."
      render={order => (
        <TouchableOpacity
          testID={`order-${order.id}`}
          style={styles.orderCard}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('CustomerOrderDetail', { orderId: order.id })}
        >
          <View style={styles.rowBetween}>
            <Text style={styles.orderShopName} numberOfLines={1}>{orderTitle(order)}</Text>
            <StatusBadge status={statusBadgeTone(order.status)} label={statusLabel[order.status] ?? order.status} />
          </View>
          <Muted>Mã đơn · {order.id}</Muted>
          <View style={styles.rowBetween}>
            <Muted>{dateLabel(order.createdAt)}</Muted>
            <Text style={styles.orderTotal}>{money(order.grandTotalVnd)}</Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

export function OrderDetailScreen({ route, navigation }) {
  const uid = useSession().user.uid;
  const { orderId } = route.params;
  const observe = useCallback((next, error) => realtimeData.order({ uid, role: 'customer' }, orderId, next, error), [uid, orderId]);
  const state = useScopedOrder(observe);
  return (
    <Page>
      {state.waiting ? <><ActivityIndicator color={Theme.colors.primary} /><Muted>Đang xác nhận trạng thái với máy chủ.</Muted></> : null}
      <Notice>{state.error || (state.stale ? 'Mất kết nối. Đang hiển thị trạng thái đã xác nhận gần nhất.' : '')}</Notice>
      {state.error || state.stale ? <Button outline title="Thử lại" onPress={state.retry} /> : null}
      {state.empty ? <Muted>Đơn không khả dụng.</Muted> : null}
      {state.order ? <OrderDetail order={state.order} uid={uid} navigation={navigation} stale={state.stale} /> : null}
    </Page>
  );
}

function OrderDetail({ order, uid, navigation, stale }) {
  const action = useAction();
  const intent = useRef(null);
  const { addressSnapshot: address } = order;
  const cancel = () => Alert.alert('Hủy đơn này?', 'Bạn có thể hủy khi quán chưa xác nhận.', [
    { text: 'Giữ đơn', style: 'cancel' },
    {
      text: 'Hủy đơn',
      style: 'destructive',
      onPress: () => action.run(async () => {
        if (intent.current?.version !== order.statusVersion) intent.current = { version: order.statusVersion, key: newIntentKey() };
        await orderData.cancel(uid, order.id, intent.current.version, intent.current.key);
      }),
    },
  ]);

  return (
    <>
      <Card>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, gap: 4 }}>
            <Heading>{statusLabel[order.status] ?? order.status}</Heading>
            <Muted>{orderTitle(order)} · {dateLabel(order.createdAt)}</Muted>
            <Muted>Mã đơn · {order.id}</Muted>
          </View>
          <StatusBadge status={statusBadgeTone(order.status)} label={order.status} />
        </View>
      </Card>

      <Card>
        <Label>Món đã đặt</Label>
        {order.items.map(line => (
          <View key={line.lineId} style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Muted>{line.quantity} × {line.nameSnapshot}</Muted>
              {line.optionsSnapshot?.length ? (
                <Text style={styles.optNote}>{line.optionsSnapshot.map(option => option.name).join(', ')}</Text>
              ) : null}
            </View>
            <Muted>{money(line.lineTotalVnd)}</Muted>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.rowBetween}><Muted>Phí giao</Muted><Muted>{money(order.deliveryFeeVnd)}</Muted></View>
        {order.discountVnd > 0 ? <View style={styles.rowBetween}><Muted>Ưu đãi</Muted><Muted>−{money(order.discountVnd)}</Muted></View> : null}
        <View style={styles.rowBetween}>
          <Label>Tổng cộng</Label>
          <Text style={styles.totalHighlight}>{money(order.grandTotalVnd)}</Text>
        </View>
        {order.paymentStatus === 'COD_CONFIRMED' ? <Muted>Đã thu COD · {money(order.codCollectedVnd)}</Muted> : null}
      </Card>

      {address ? (
        <Card>
          <Label>Địa chỉ giao hàng</Label>
          <Muted>{address.receiverName} · {address.phone}</Muted>
          <Muted>{address.addressText}</Muted>
        </Card>
      ) : null}
      {order.note ? <Card><Label>Ghi chú</Label><Muted>{order.note}</Muted></Card> : null}
      <Notice>{action.message}</Notice>

      {order.status === 'DELIVERING' ? (
        <Button
          title="Theo dõi giao món"
          testID="open-delivery-tracking"
          disabled={stale}
          onPress={() => navigation.navigate('CustomerDeliveryTracking', { orderId: order.id })}
        />
      ) : null}
      <Button
        outline
        title="Tin nhắn theo đơn"
        testID="open-order-chat"
        disabled={stale}
        onPress={() => navigation.navigate('OrderChat', { orderId: order.id })}
      />
      {order.status === 'PENDING' ? (
        <Button outline title="Hủy đơn" testID="cancel-order" disabled={action.busy || stale} onPress={cancel} />
      ) : null}
      {order.status === 'COMPLETED' && order.paymentStatus === 'COD_CONFIRMED' ? (
        order.reviewId
          ? <Muted>Bạn đã đánh giá đơn này.</Muted>
          : <Button title="Đánh giá đơn" testID="open-review" disabled={stale} onPress={() => navigation.navigate('CustomerReview', { orderId: order.id })} />
      ) : null}
    </>
  );
}

export function ReviewScreen({ navigation, route }) {
  const uid = useSession().user.uid;
  const { orderId } = route.params;
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const intent = useRef(null);
  const action = useAction();

  return (
    <Page>
      <Heading>Đánh giá trải nghiệm</Heading>
      <Card>
        <Label>Chạm để chọn số sao</Label>
        <Row>
          {[1, 2, 3, 4, 5].map(value => {
            const active = rating >= value;
            return (
              <TouchableOpacity
                key={value}
                testID={`review-star-${value}`}
                accessibilityLabel={`${value} sao`}
                disabled={action.busy}
                onPress={() => setRating(value)}
                style={[styles.starChip, rating === value && styles.starChipSelected]}
              >
                <Ionicons name={active ? 'star' : 'star-outline'} size={22} color={active ? '#F59E0B' : Theme.colors.text.secondary} />
                <Text style={styles.starChipLabel}>{value} sao</Text>
              </TouchableOpacity>
            );
          })}
        </Row>
      </Card>
      <Field
        label="Nội dung đánh giá"
        testID="review-text"
        multiline
        maxLength={3000}
        value={text}
        onChangeText={setText}
        editable={!action.busy}
      />
      <Muted>Đánh giá hiển thị công khai. Chỉ ghi nhận xét về món và trải nghiệm đặt hàng.</Muted>
      <Notice>{action.message}</Notice>
      <Button
        title="Gửi đánh giá"
        testID="send-review"
        disabled={!rating || !text.trim() || action.busy}
        onPress={() => action.run(async () => {
          const input = { rating, text: text.trim() };
          const fingerprint = JSON.stringify(input);
          if (intent.current?.fingerprint !== fingerprint) intent.current = { fingerprint, key: newIntentKey() };
          await orderData.review(uid, orderId, input, intent.current.key);
          navigation.goBack();
        })}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  successHero: { alignItems: 'center', paddingVertical: 16, gap: 8 },
  ringOuter: {
    width: 124, height: 124, borderRadius: 62, backgroundColor: '#E8F5E9',
    justifyContent: 'center', alignItems: 'center', marginBottom: 8,
  },
  ringMiddle: {
    width: 96, height: 96, borderRadius: 48, backgroundColor: '#C8E6C9',
    justifyContent: 'center', alignItems: 'center',
  },
  ringInner: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: Theme.colors.feedback.success,
    justifyContent: 'center', alignItems: 'center',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  totalHighlight: { fontSize: 17, fontWeight: '800', color: Theme.colors.primary },
  historyHeader: { gap: 10, marginBottom: 4 },
  filterRow: { gap: 8, paddingVertical: 4 },
  filterChip: {
    backgroundColor: Theme.colors.surface.light, borderWidth: 1, borderColor: Theme.colors.border,
    borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8,
  },
  filterChipActive: { backgroundColor: '#FFF0ED', borderColor: Theme.colors.primary },
  filterChipText: { fontSize: 13, fontWeight: '600', color: Theme.colors.text.secondary },
  filterChipTextActive: { color: Theme.colors.primary, fontWeight: '800' },
  orderCard: {
    backgroundColor: Theme.colors.surface.light, borderRadius: 20, padding: 16, gap: 8, ...Theme.shadows.light,
  },
  orderShopName: { flex: 1, fontSize: 16, fontWeight: '800', color: Theme.colors.text.primaryLight },
  orderTotal: { fontSize: 15, fontWeight: '800', color: Theme.colors.primary },
  divider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 4 },
  optNote: { fontSize: 12, color: Theme.colors.text.secondary },
  starChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 8,
    borderRadius: 999, borderWidth: 1, borderColor: Theme.colors.border, backgroundColor: Theme.colors.surface.light,
  },
  starChipSelected: { borderColor: Theme.colors.primary, backgroundColor: '#FFF0ED' },
  starChipLabel: { fontSize: 13, fontWeight: '700', color: Theme.colors.text.primaryLight },
});
