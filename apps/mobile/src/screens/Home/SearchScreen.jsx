import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { SearchBar } from '../../common/atoms/SearchBar';
import { FoodCard } from '../../common/organisms/FoodCard';
import { Theme } from '../../theme';
import { customerData } from '../../services/customerData';
import { normalizePrefix } from '../../services/customerQueries';
import { useFilterStore } from '../../stores/filterStore';

export default function SearchScreen({ navigation }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [allFoods, setAllFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const filters = useFilterStore(state => state.filters);

  const loadFoods = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await customerData.discoveryFoods(50);
      setAllFoods(rows);
    } catch {
      setError('Không tải được danh sách món. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFoods();
  }, [loadFoods]);

  useEffect(() => {
    const qPrefix = normalizePrefix(query);
    const filtered = allFoods.filter(food => {
      if (filters.category && filters.category !== 'all' && food.categoryId !== filters.category) return false;
      if (filters.priceRange === 'cheap' && food.priceVnd >= 200000) return false;
      if (filters.priceRange === 'expensive' && food.priceVnd < 200000) return false;
      if (qPrefix) {
        const key = food.nameKey || normalizePrefix(food.name || '');
        if (!key.startsWith(qPrefix) && !key.includes(qPrefix)) return false;
      }
      return true;
    });
    setResults(filtered);
  }, [allFoods, query, filters]);

  const handleFoodPress = id => {
    navigation.navigate('Food', { foodId: id });
  };

  const recentSearches = ['Burger', 'Pizza', 'Coffee'];
  const popularKeywords = ['Cheese', 'BBQ', 'Lemonade', 'Tiramisu'];
  const isIdle = !query && filters.category === 'all' && filters.priceRange === 'all';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.searchWrapper}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Tìm món theo tên..."
          onFilterPress={() => navigation.navigate('FilterModal')}
        />
      </View>

      {error ? (
        <View style={styles.emptyBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadFoods}>
            <Text style={styles.retryText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <ActivityIndicator size="large" color={Theme.colors.primary} style={{ marginTop: 32 }} />
      ) : isIdle ? (
        <View style={styles.suggestionsContainer}>
          <Text style={styles.sectionTitle}>Tìm kiếm gần đây</Text>
          <View style={styles.chipGroup}>
            {recentSearches.map(item => (
              <TouchableOpacity key={item} style={styles.chip} onPress={() => setQuery(item)} activeOpacity={0.8}>
                <Icon name="time-outline" size={18} color={Theme.colors.text.secondary} />
                <Text style={styles.chipText}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { marginTop: Theme.spacing.xxl }]}>Từ khóa phổ biến</Text>
          <View style={styles.chipGroup}>
            {popularKeywords.map(item => (
              <TouchableOpacity key={item} style={styles.chip} onPress={() => setQuery(item)} activeOpacity={0.8}>
                <Icon name="trending-up-outline" size={18} color={Theme.colors.text.secondary} />
                <Text style={styles.chipText}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          onScroll={() => Keyboard.dismiss()}
          scrollEventThrottle={16}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Không tìm thấy món phù hợp.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <FoodCard {...item} onPress={handleFoodPress} />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.colors.background.light },
  searchWrapper: { paddingHorizontal: Theme.spacing.l, paddingTop: Theme.spacing.m, marginBottom: Theme.spacing.m },
  suggestionsContainer: { paddingHorizontal: Theme.spacing.l, marginTop: Theme.spacing.s },
  sectionTitle: { ...Theme.typography.h3, color: Theme.colors.text.primaryLight, fontWeight: '700', marginBottom: Theme.spacing.m },
  chipGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: Theme.spacing.s },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Theme.colors.surface.light,
    paddingHorizontal: Theme.spacing.l, paddingVertical: 10, borderRadius: Theme.radius.pill,
    borderWidth: 1, borderColor: Theme.colors.border,
  },
  chipText: { ...Theme.typography.body2, color: Theme.colors.text.primaryLight, fontWeight: '600' },
  listContent: { paddingHorizontal: Theme.spacing.l, paddingBottom: Theme.spacing.xxxl },
  emptyBox: { padding: Theme.spacing.xl, alignItems: 'center', gap: 12 },
  emptyText: { ...Theme.typography.body1, color: Theme.colors.text.secondary },
  errorText: { color: Theme.colors.feedback.error, textAlign: 'center' },
  retryBtn: { backgroundColor: Theme.colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: Theme.radius.pill },
  retryText: { color: '#FFFFFF', fontWeight: '700' },
});
