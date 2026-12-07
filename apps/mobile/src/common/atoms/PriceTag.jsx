import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Theme } from '../../theme';

const vndFormatter = new Intl.NumberFormat('vi-VN');

export function formatVnd(amount) {
  const value = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return `${vndFormatter.format(value)} đ`;
}

export const PriceTag = ({ price, priceVnd, originalPrice, originalPriceVnd, style, textStyle }) => {
  const current = priceVnd ?? price ?? 0;
  const original = originalPriceVnd ?? originalPrice;
  return (
    <View style={[styles.container, style]}>
      {original != null && original > current ? (
        <Text style={[styles.originalPrice, textStyle]}>
          {formatVnd(original)}
        </Text>
      ) : null}
      <Text style={[styles.price, textStyle]}>{formatVnd(current)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
  },
  price: {
    ...Theme.typography.subtitle1,
    fontWeight: '800',
    color: Theme.colors.primary,
  },
  originalPrice: {
    ...Theme.typography.caption,
    color: Theme.colors.text.secondary,
    textDecorationLine: 'line-through',
    marginRight: 6,
  },
});
