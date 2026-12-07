import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { Theme } from '../../theme';
import { PriceTag } from '../atoms/PriceTag';
import { imageUrl as resolveImageUrl } from '../../services/customerData';

export const FoodCard = ({
  id,
  name,
  description,
  price,
  priceVnd,
  originalPrice,
  originalPriceVnd,
  imagePath,
  imageUrl,
  legacyImageUrl,
  rating,
  legacyRating,
  availablePortions,
  deliveryTimeText,
  isFavorite = false,
  onToggleFavorite,
  onPress,
  compact = false,
  testID,
}) => {
  const resolvedUri = resolveImageUrl(imagePath, imageUrl ?? legacyImageUrl);
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => setImgFailed(false), [resolvedUri]);

  const currentPrice = priceVnd ?? price ?? 0;
  const oldPrice = originalPriceVnd ?? originalPrice;
  const hasDiscount = oldPrice != null && oldPrice > currentPrice;
  const soldOut = typeof availablePortions === 'number' && availablePortions <= 0;
  const displayRating = rating ?? legacyRating;

  return (
    <TouchableOpacity
      testID={testID ?? `food-${id}`}
      style={[styles.container, compact && styles.compactContainer]}
      onPress={() => onPress?.(id)}
      activeOpacity={0.9}
    >
      <View style={[styles.imageContainer, compact && styles.compactImage]}>
        {resolvedUri && !imgFailed ? (
          <Image
            source={{ uri: resolvedUri }}
            style={styles.image}
            resizeMode="cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View style={styles.imageFallback}>
            <Icon name="fast-food-outline" size={36} color={Theme.colors.text.secondary} />
          </View>
        )}

        {hasDiscount ? (
          <View style={styles.saleBadge}>
            <Text style={styles.saleBadgeText}>
              -{Math.round(((oldPrice - currentPrice) / oldPrice) * 100)}%
            </Text>
          </View>
        ) : null}

        {soldOut ? (
          <View style={styles.soldOutOverlay}>
            <Text style={styles.soldOutText}>Hết suất</Text>
          </View>
        ) : null}

        {onToggleFavorite ? (
          <TouchableOpacity
            style={styles.favoriteBtn}
            onPress={() => onToggleFavorite(id)}
            activeOpacity={0.8}
            accessibilityLabel={isFavorite ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
          >
            <Icon
              name={isFavorite ? 'heart' : 'heart-outline'}
              size={20}
              color={isFavorite ? Theme.colors.feedback.error : Theme.colors.text.primaryLight}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        {description ? (
          <Text style={styles.description} numberOfLines={compact ? 1 : 2}>
            {description}
          </Text>
        ) : null}
        <View style={styles.footer}>
          <PriceTag priceVnd={currentPrice} originalPriceVnd={oldPrice} />
          <View style={styles.metaRight}>
            {displayRating != null ? (
              <View style={styles.ratingContainer}>
                <Icon name="star" size={12} color="#F59E0B" style={styles.starIcon} />
                <Text style={styles.ratingText}>{Number(displayRating).toFixed(1)}</Text>
              </View>
            ) : deliveryTimeText ? (
              <Text style={styles.timeText}>{deliveryTimeText}</Text>
            ) : null}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Theme.colors.surface.light,
    borderRadius: Theme.radius.large,
    ...Theme.shadows.light,
    overflow: 'hidden',
    marginBottom: Theme.spacing.l,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  compactContainer: {
    width: 220,
    marginRight: Theme.spacing.m,
    marginBottom: Theme.spacing.s,
  },
  imageContainer: {
    width: '100%',
    height: 170,
    position: 'relative',
  },
  compactImage: {
    height: 132,
  },
  image: {
    width: '100%',
    height: '100%',
    backgroundColor: Theme.colors.border,
  },
  imageFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3EFEA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saleBadge: {
    position: 'absolute',
    top: Theme.spacing.m,
    left: Theme.spacing.m,
    backgroundColor: Theme.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Theme.radius.pill,
  },
  saleBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  soldOutOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  soldOutText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
    backgroundColor: 'rgba(26,26,26,0.75)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Theme.radius.pill,
  },
  favoriteBtn: {
    position: 'absolute',
    top: Theme.spacing.s,
    right: Theme.spacing.s,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Theme.colors.surface.light,
    justifyContent: 'center',
    alignItems: 'center',
    ...Theme.shadows.light,
  },
  content: {
    padding: Theme.spacing.m,
  },
  name: {
    ...Theme.typography.subtitle1,
    fontWeight: '700',
    color: Theme.colors.text.primaryLight,
    marginBottom: 4,
  },
  description: {
    ...Theme.typography.body2,
    color: Theme.colors.text.secondary,
    marginBottom: Theme.spacing.s,
    lineHeight: 19,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.colors.background.light,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Theme.radius.pill,
  },
  starIcon: {
    marginRight: 3,
  },
  ratingText: {
    ...Theme.typography.caption,
    fontWeight: '700',
    color: Theme.colors.text.primaryLight,
  },
  timeText: {
    ...Theme.typography.caption,
    color: Theme.colors.text.secondary,
  },
});
