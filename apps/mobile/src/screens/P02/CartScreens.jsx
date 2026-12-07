import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSession } from '../../auth/SessionContext';
import { cartLineKey, customerData, imageUrl, linePreview } from '../../services/customerData';
import { Theme } from '../../theme';
import { useNotifications } from '../P05/NotificationCenter';
import { Button, Card, Heading, Label, money, Muted, Notice, Page, Status, useAction, useRead } from './CustomerUI';

function cartTotals({ cart, shop, foods }) {
  const quantities = new Map();
  for (const line of cart.items) quantities.set(line.foodId, (quantities.get(line.foodId) ?? 0) + line.quantity);
  let subtotal = 0;
  let valid = Boolean(shop?.acceptingOrders);
  for (const line of cart.items) {
    const food = foods[line.foodId];
    const preview = linePreview(food, line);
    if (!preview || food?.shopId !== cart.shopId || (food?.availablePortions ?? 0) < quantities.get(line.foodId)) valid = false;
    if (preview) subtotal += preview.total;
  }
  return { subtotal, valid: valid && Number.isSafeInteger(subtotal + shop?.deliveryFeeVnd), quantities };
}

function CartThumb({ path, fallbackUrl }) {
  const uri = imageUrl(path, fallbackUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  if (uri && !failed) {
    return <Image source={{ uri }} style={styles.thumb} resizeMode="cover" onError={() => setFailed(true)} />;
  }
  return (
    <View style={[styles.thumb, styles.thumbFallback]}>
      <Ionicons name="fast-food-outline" size={26} color={Theme.colors.text.secondary} />
    </View>
  );
}

export function CartScreen({ navigation }) {
  const { user } = useSession();
  const resource = useRead(useCallback(() => customerData.cartDetails(user.uid), [user.uid]));
  const action = useAction();

  function change(cart, line, quantity) {
    action.run(async () => {
      const key = cartLineKey(line);
      const items = quantity === 0 ? cart.items.filter(item => cartLineKey(item) !== key)
        : cart.items.map(item => cartLineKey(item) === key ? { ...item, quantity } : item);
      if (items.length) {
        await customerData.mutate(user.uid, 'put', '/me/cart', { shopId: cart.shopId, items, expectedCartVersion: cart.version });
      } else {
        await customerData.mutate(user.uid, 'delete', '/me/cart', { expectedCartVersion: cart.version });
      }
      resource.retry();
    });
  }

  return (
    <Page>
      <Notice>{action.message}</Notice>
      {action.message ? <Button title="Tải lại giỏ" outline onPress={resource.retry} /> : null}
      <Status resource={resource}>
        {data => {
          const { cart, shop, foods } = data;
          if (!cart.items.length) {
            return (
              <View style={styles.emptyBox}>
                <View style={styles.emptyCircle}>
                  <Ionicons name="cart-outline" size={64} color={Theme.colors.primary} />
                </View>
                <Heading>Giỏ hàng trống</Heading>
                <Muted>Hãy chọn những món yêu thích từ các quán đang mở.</Muted>
                <View style={styles.emptyCta}>
                  <Button title="Chọn món" onPress={() => navigation.navigate('customerHome')} />
                </View>
              </View>
            );
          }
          const { subtotal, valid, quantities } = cartTotals(data);
          return (
            <>
              <View style={styles.shopBanner}>
                <Ionicons name="storefront" size={20} color={Theme.colors.primary} />
                <Text style={styles.shopTitle}>{shop?.name || 'Quán không còn hoạt động'}</Text>
              </View>

              {cart.items.map(line => {
                const food = foods[line.foodId];
                const preview = linePreview(food, line);
                const enough = (food?.availablePortions ?? 0) > quantities.get(line.foodId);
                return (
                  <View key={cartLineKey(line)} style={styles.cartCard}>
                    <CartThumb path={food?.imagePath} fallbackUrl={food?.legacyImageUrl} />
                    <View style={styles.itemInfo}>
                      <View style={styles.itemTop}>
                        <Text style={styles.itemName} numberOfLines={1}>{food?.name || 'Món không còn hiển thị'}</Text>
                        <TouchableOpacity
                          disabled={action.busy}
                          onPress={() => change(cart, line, 0)}
                          accessibilityLabel="Xóa món"
                          style={styles.removeIcon}
                        >
                          <Ionicons name="close" size={18} color={Theme.colors.text.secondary} />
                        </TouchableOpacity>
                      </View>
                      {preview?.options.length ? <Muted>{preview.options.map(option => option.name).join(' · ')}</Muted> : null}
                      <Text style={styles.itemPrice}>{preview ? money(preview.total) : 'Món hoặc tùy chọn không còn khả dụng'}</Text>
                      <View style={styles.qtyRow}>
                        <TouchableOpacity
                          style={[styles.qtyBtn, (action.busy || line.quantity <= 1) && styles.qtyDisabled]}
                          disabled={action.busy || line.quantity <= 1}
                          onPress={() => change(cart, line, line.quantity - 1)}
                        >
                          <Ionicons name="remove" size={16} color={Theme.colors.text.primaryLight} />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{line.quantity} suất</Text>
                        <TouchableOpacity
                          testID={`plus-${line.foodId}`}
                          style={[styles.qtyBtn, (action.busy || !preview || !enough || line.quantity >= 99 || !shop?.acceptingOrders) && styles.qtyDisabled]}
                          disabled={action.busy || !preview || !enough || line.quantity >= 99 || !shop?.acceptingOrders}
                          onPress={() => change(cart, line, line.quantity + 1)}
                        >
                          <Ionicons name="add" size={16} color={Theme.colors.text.primaryLight} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}

              <Card>
                <View style={styles.sumRow}>
                  <Muted>Tạm tính tiền món</Muted>
                  <Label>{money(subtotal)}</Label>
                </View>
                {shop ? (
                  <View style={styles.sumRow}>
                    <Muted>Phí giao dự kiến</Muted>
                    <Muted>{money(shop.deliveryFeeVnd)}</Muted>
                  </View>
                ) : null}
                {!valid ? <Notice>Hãy kiểm tra lại các món, số suất hoặc tình trạng nhận đơn của quán.</Notice> : null}
              </Card>
              <Button
                title="Thanh toán COD"
                testID="open-checkout"
                disabled={!valid || action.busy}
                onPress={() => navigation.navigate('CheckoutDraft')}
              />
            </>
          );
        }}
      </Status>
    </Page>
  );
}

const getInitials = (fullName = '') => fullName
  .trim()
  .split(/\s+/)
  .slice(0, 2)
  .map(word => word[0]?.toUpperCase() ?? '')
  .join('') || 'U';

function AccountActionRow({ icon, label, detail, onPress, testID, badge, isLast }) {
  return (
    <TouchableOpacity
      testID={testID}
      style={[styles.actionRow, !isLast && styles.actionBorder]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.actionIconBox}>
        <Ionicons name={icon} size={20} color={Theme.colors.primary} />
      </View>
      <View style={styles.flexOne}>
        <Text style={styles.actionLabel}>{label}</Text>
        {detail ? <Text style={styles.actionDetail}>{detail}</Text> : null}
      </View>
      {badge > 0 ? (
        <View style={styles.rowBadge}><Text style={styles.rowBadgeText}>{badge}</Text></View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={Theme.colors.text.secondary} />
    </TouchableOpacity>
  );
}

export function CustomerAccountScreen({ navigation }) {
  const session = useSession();
  const { unreadCount } = useNotifications();
  const action = useAction();
  const hasPassword = session.user.providerData?.some(provider => provider.providerId === 'password');

  return (
    <Page>
      <View style={styles.profileHeader}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{getInitials(session.profile.displayName)}</Text>
        </View>
        <View style={styles.profileMeta}>
          <Text style={styles.profileName}>{session.profile.displayName}</Text>
          <Text style={styles.profileEmail}>{session.user.email}</Text>
          <Text style={styles.profilePhone}>{session.profile.phone || 'Chưa cập nhật số điện thoại'}</Text>
        </View>
      </View>

      <View style={styles.menuGroup}>
        <AccountActionRow icon="person-outline" label="Chỉnh sửa hồ sơ" testID="profile-edit" onPress={() => navigation.navigate('EditProfile')} />
        <AccountActionRow icon="heart-outline" label="Món yêu thích" onPress={() => navigation.navigate('CustomerFavorites')} />
        <AccountActionRow icon="location-outline" label="Sổ địa chỉ" testID="open-addresses" onPress={() => navigation.navigate('CustomerAddresses')} />
        <AccountActionRow icon="receipt-outline" label="Lịch sử đơn hàng" onPress={() => navigation.navigate('MainTabs', { screen: 'CustomerOrderHistory' })} />
        <AccountActionRow icon="notifications-outline" label="Hộp thư thông báo" badge={unreadCount} onPress={() => navigation.navigate('NotificationInbox')} isLast={!hasPassword} />
        {hasPassword ? (
          <AccountActionRow icon="lock-closed-outline" label="Đổi mật khẩu" testID="open-change-password" onPress={() => navigation.navigate('ChangePassword')} isLast />
        ) : null}
      </View>

      <View style={styles.menuGroup}>
        <AccountActionRow icon="settings-outline" label="Cài đặt và hỗ trợ" onPress={() => navigation.navigate('CustomerSettings')} />
        <AccountActionRow icon="help-circle-outline" label="Trợ giúp & Thông tin" onPress={() => navigation.navigate('CustomerHelp')} isLast />
      </View>

      <Notice>{action.message}</Notice>
      <Button outline title="Đăng xuất" testID="logout" disabled={action.busy} onPress={() => action.run(session.logout)} />
    </Page>
  );
}

const styles = StyleSheet.create({
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyCircle: {
    width: 112, height: 112, borderRadius: 56, backgroundColor: '#FFF0ED',
    justifyContent: 'center', alignItems: 'center', marginBottom: 6,
  },
  shopBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  shopTitle: { fontSize: 19, fontWeight: '800', color: Theme.colors.text.primaryLight },
  cartCard: {
    flexDirection: 'row', backgroundColor: Theme.colors.surface.light, borderRadius: 20,
    padding: 12, gap: 12, ...Theme.shadows.light,
  },
  thumb: { width: 84, height: 84, borderRadius: 14, backgroundColor: '#F3EFEA' },
  thumbFallback: { justifyContent: 'center', alignItems: 'center' },
  itemInfo: { flex: 1, gap: 5 },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemName: { flex: 1, fontSize: 16, fontWeight: '700', color: Theme.colors.text.primaryLight },
  removeIcon: { padding: 4 },
  itemPrice: { fontSize: 15, fontWeight: '800', color: Theme.colors.primary },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  qtyBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: Theme.colors.background.light,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Theme.colors.border,
  },
  qtyDisabled: { opacity: 0.4 },
  qtyText: { fontSize: 14, fontWeight: '700', color: Theme.colors.text.primaryLight },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  profileHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: Theme.colors.surface.light,
    borderRadius: 24, padding: 18, ...Theme.shadows.light,
  },
  avatarCircle: {
    width: 66, height: 66, borderRadius: 33, backgroundColor: Theme.colors.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  profileName: { fontSize: 19, fontWeight: '800', color: Theme.colors.text.primaryLight },
  profileEmail: { fontSize: 13, color: Theme.colors.text.secondary },
  profilePhone: { fontSize: 13, color: Theme.colors.text.secondary },
  menuGroup: {
    backgroundColor: Theme.colors.surface.light, borderRadius: 20, paddingHorizontal: 14, ...Theme.shadows.light,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  actionBorder: { borderBottomWidth: 1, borderBottomColor: '#F2F2F5' },
  actionIconBox: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFF0ED',
    justifyContent: 'center', alignItems: 'center',
  },
  actionLabel: { fontSize: 15, fontWeight: '700', color: Theme.colors.text.primaryLight },
  actionDetail: { fontSize: 12, color: Theme.colors.text.secondary },
  emptyCta: { width: '100%', marginTop: 8 },
  flexOne: { flex: 1 },
  profileMeta: { flex: 1, gap: 3 },
  rowBadge: {
    backgroundColor: Theme.colors.primary, borderRadius: 999, minWidth: 22, height: 22,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6,
  },
  rowBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
