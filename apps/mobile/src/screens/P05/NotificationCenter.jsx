import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { navigationRef } from '../../navigation/navigationRef';
import { openInboxEvent, realtimeData } from '../../services/realtimeData';
import { palette } from '../P02/CustomerUI';
import { PushBridge } from './PushScreens';

const NotificationContext = createContext({ unreadCount: 0 });

export function useNotifications() {
  return useContext(NotificationContext);
}

export function NotificationProvider({ uid, enabled, children }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [banner, setBanner] = useState(null);
  const initialized = useRef(false);
  const seenIds = useRef(new Set());
  const timerRef = useRef(null);

  const dismissBanner = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setBanner(null);
  }, []);

  const showBanner = useCallback(item => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setBanner(item);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setBanner(null);
    }, 6500);
  }, []);

  useEffect(() => {
    initialized.current = false;
    seenIds.current = new Set();
    setUnreadCount(0);
    setBanner(null);
    let active = true;
    let unsubscribe;
    try {
      unsubscribe = realtimeData.listenInbox(uid, 20, page => {
        if (!active) return;
        const rows = page.rows || [];
        const unread = rows.filter(row => !row.readAt).length;
        setUnreadCount(unread);
        if (page.stale) return;
        if (!initialized.current) {
          initialized.current = true;
          for (const row of rows) seenIds.current.add(row.id);
          return;
        }
        const incoming = rows.find(row => !row.readAt && !seenIds.current.has(row.id));
        for (const row of rows) seenIds.current.add(row.id);
        if (seenIds.current.size > 120) {
          seenIds.current = new Set(rows.map(row => row.id));
        }
        if (incoming) {
          showBanner({
            id: incoming.id,
            orderId: incoming.orderId,
            title: incoming.title || 'Có cập nhật đơn hàng',
            body: incoming.body || 'Chạm để xem chi tiết.',
          });
        } else {
          // If an FCM fallback banner is currently visible, enrich it once the Firestore row arrives.
          setBanner(current => {
            if (!current) return current;
            const match = rows.find(row => row.id === current.id);
            if (!match) return current;
            if (match.readAt) return null;
            if (match.title && (current.title !== match.title || current.body !== match.body)) {
              return { ...current, title: match.title, body: match.body || current.body };
            }
            return current;
          });
        }
      }, () => {});
    } catch {
      // Listener is non-fatal when auth/runtime transitions mid-logout.
    }
    return () => {
      active = false;
      unsubscribe?.();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [uid, showBanner]);

  const handleForegroundPush = useCallback(({ eventId, orderId }) => {
    if (!eventId || seenIds.current.has(eventId)) return;
    seenIds.current.add(eventId);
    showBanner({
      id: eventId,
      orderId,
      title: 'Có cập nhật đơn hàng',
      body: 'Chạm để mở chi tiết đơn hàng ngay.',
    });
  }, [showBanner]);

  const openBanner = useCallback(() => {
    if (!banner) return;
    const current = banner;
    dismissBanner();
    if (!navigationRef.isReady()) return;
    openInboxEvent(uid, current.id, (screen, params) => {
      if (navigationRef.isReady()) navigationRef.navigate(screen, params);
    }, current.orderId).catch(() => {
      if (navigationRef.isReady()) navigationRef.navigate('MainTabs', { screen: 'NotificationInbox' });
    });
  }, [banner, dismissBanner, uid]);

  const value = useMemo(() => ({ unreadCount }), [unreadCount]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <PushBridge uid={uid} enabled={enabled} onForegroundPush={handleForegroundPush} />
      {banner ? <NotificationBanner banner={banner} onPress={openBanner} onDismiss={dismissBanner} /> : null}
    </NotificationContext.Provider>
  );
}

function NotificationBanner({ banner, onPress, onDismiss }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: Math.max(insets.top + 8, 16) }]}>
      <Pressable testID="in-app-notification-banner" accessibilityRole="button" onPress={onPress}
        style={({ pressed }) => [styles.banner, pressed && styles.pressed]}>
        <View style={styles.iconCircle}>
          <Ionicons name="notifications" size={20} color="#FFFFFF" />
        </View>
        <View style={styles.copy}>
          <Text numberOfLines={1} style={styles.title}>{banner.title}</Text>
          <Text numberOfLines={2} style={styles.body}>{banner.body}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng thông báo" hitSlop={10}
          onPress={onDismiss} style={styles.close}>
          <Ionicons name="close" size={18} color={palette.muted} />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14, zIndex: 1000 },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 13,
    borderWidth: 1, borderColor: '#F1D4C0',
    shadowColor: '#272017', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.16, shadowRadius: 12,
    elevation: 8,
  },
  pressed: { opacity: 0.9 },
  iconCircle: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: palette.orange, alignItems: 'center', justifyContent: 'center',
  },
  copy: { flex: 1, gap: 2 },
  title: { color: palette.ink, fontWeight: '800', fontSize: 15 },
  body: { color: palette.muted, fontSize: 13, lineHeight: 18 },
  close: { padding: 4 },
});
