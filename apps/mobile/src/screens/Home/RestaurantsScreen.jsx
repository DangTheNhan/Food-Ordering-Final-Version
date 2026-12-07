import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { Theme } from '../../theme';
import { customerData, imageUrl } from '../../services/customerData';
import { formatVnd } from '../../common/atoms/PriceTag';
import { PagedList } from '../P02/CustomerUI';

function ShopImage({ path, fallbackUrl }) {
  const uri = imageUrl(path, fallbackUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  if (uri && !failed) {
    return <Image source={{ uri }} style={styles.image} resizeMode="cover" onError={() => setFailed(true)} />;
  }
  return (
    <View style={[styles.image, styles.fallback]}>
      <Icon name="storefront-outline" size={32} color={Theme.colors.primary} />
    </View>
  );
}

export default function RestaurantsScreen({ navigation }) {
  const load = useCallback(cursor => customerData.shops(cursor), []);

  return (
    <PagedList
      load={load}
      empty="Chưa có quán nào đang hoạt động."
      render={item => (
        <TouchableOpacity
          testID={`shop-${item.id}`}
          style={styles.card}
          activeOpacity={0.9}
          onPress={() => navigation.navigate('Shop', { shopId: item.id })}
        >
          <ShopImage path={item.imagePath} fallbackUrl={item.legacyImageUrl} />
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.address} numberOfLines={1}>{item.addressText || 'Khuôn viên'}</Text>
            <View style={styles.meta}>
              <Icon name="star" size={14} color="#F59E0B" />
              <Text style={styles.rating}>
                {item.ratingCount > 0 ? item.ratingAverage.toFixed(1) : item.legacyRating ? `${item.legacyRating.toFixed(1)} (kế thừa)` : 'Mới'}
              </Text>
              <Text style={styles.fee}>· Phí giao {formatVnd(item.deliveryFeeVnd)}</Text>
            </View>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', backgroundColor: Theme.colors.surface.light, borderRadius: Theme.radius.large,
    padding: Theme.spacing.m, marginBottom: Theme.spacing.s, alignItems: 'center', ...Theme.shadows.light,
  },
  image: { width: 82, height: 82, borderRadius: 16, backgroundColor: Theme.colors.border },
  fallback: { justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF0ED' },
  info: { flex: 1, marginLeft: Theme.spacing.m, gap: 4 },
  name: { ...Theme.typography.h3, color: Theme.colors.text.primaryLight, fontWeight: '800', fontSize: 17 },
  address: { ...Theme.typography.body2, color: Theme.colors.text.secondary },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rating: { ...Theme.typography.caption, color: Theme.colors.text.primaryLight, fontWeight: '700' },
  fee: { ...Theme.typography.caption, color: Theme.colors.text.secondary },
});
