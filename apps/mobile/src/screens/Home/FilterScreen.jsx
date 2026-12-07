import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '../../theme';
import { useFilterStore } from '../../stores/filterStore';
import { customerData } from '../../services/customerData';

export default function FilterScreen({ navigation }) {
  const filters = useFilterStore(state => state.filters);
  const setFilter = useFilterStore(state => state.setFilter);
  const resetFilters = useFilterStore(state => state.resetFilters);
  const insets = useSafeAreaInsets();
  const [categories, setCategories] = useState([{ id: 'all', name: 'Tất cả' }]);

  useEffect(() => {
    customerData.categories()
      .then(rows => setCategories([{ id: 'all', name: 'Tất cả' }, ...rows]))
      .catch(() => {});
  }, []);

  const priceRanges = [
    { id: 'all', label: 'Mọi mức giá' },
    { id: 'cheap', label: 'Dưới 200.000 đ' },
    { id: 'expensive', label: 'Từ 200.000 đ trở lên' },
  ];

  const renderFilterGroup = (title, options, selectedId, filterKey) => (
    <View style={styles.filterCard}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.chipGroup}>
        {options.map(option => {
          const isActive = selectedId === option.id;
          return (
            <TouchableOpacity
              key={option.id}
              style={[styles.chip, isActive && styles.chipActive]}
              onPress={() => setFilter(filterKey, option.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                {option.name || option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, Theme.spacing.l) + 100 }]}
      >
        {renderFilterGroup('Danh mục', categories, filters.category, 'category')}
        {renderFilterGroup('Khoảng giá (VND)', priceRanges, filters.priceRange, 'priceRange')}
        <Text style={styles.note}>
          Lưu ý: Để tìm kiếm theo tiền tố tên kết hợp giá chính xác theo từng quán, hãy mở thực đơn của từng quán.
        </Text>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, Theme.spacing.l) }]}>
        <TouchableOpacity style={styles.resetBtn} onPress={resetFilters} activeOpacity={0.8}>
          <Text style={styles.resetText}>Đặt lại</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.applyBtn} onPress={() => navigation.goBack()} activeOpacity={0.85}>
          <Text style={styles.applyText}>Áp dụng</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.colors.background.light },
  scrollContent: { padding: Theme.spacing.l, gap: Theme.spacing.l },
  filterCard: {
    backgroundColor: Theme.colors.surface.light, borderRadius: Theme.radius.large,
    padding: Theme.spacing.l, ...Theme.shadows.light,
  },
  sectionTitle: { ...Theme.typography.h3, color: Theme.colors.text.primaryLight, fontWeight: '700', marginBottom: Theme.spacing.m },
  chipGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: Theme.spacing.s },
  chip: {
    backgroundColor: Theme.colors.background.light, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: Theme.radius.pill, borderWidth: 1, borderColor: Theme.colors.border,
  },
  chipActive: { backgroundColor: '#FFF0ED', borderColor: Theme.colors.primary },
  chipText: { ...Theme.typography.body2, color: Theme.colors.text.primaryLight, fontWeight: '600' },
  chipTextActive: { color: Theme.colors.primary, fontWeight: '800' },
  note: { ...Theme.typography.caption, color: Theme.colors.text.secondary, lineHeight: 18 },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Theme.colors.surface.light,
    flexDirection: 'row', gap: Theme.spacing.m, paddingHorizontal: Theme.spacing.l, paddingTop: Theme.spacing.m,
    ...Theme.shadows.medium,
  },
  resetBtn: {
    flex: 1, height: 52, borderRadius: Theme.radius.pill, borderWidth: 1, borderColor: Theme.colors.border,
    justifyContent: 'center', alignItems: 'center',
  },
  resetText: { color: Theme.colors.text.primaryLight, fontWeight: '700', fontSize: 15 },
  applyBtn: {
    flex: 2, height: 52, borderRadius: Theme.radius.pill, backgroundColor: Theme.colors.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  applyText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
