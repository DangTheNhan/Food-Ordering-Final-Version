import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Theme } from '../../theme';
import { customerData } from '../../services/customerData';
import { FoodCard } from '../../common/organisms/FoodCard';
import { Button, Notice } from '../P02/CustomerUI';

export default function RecommendedFoodsScreen({ navigation }) {
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await customerData.discoveryFoods(50);
      setFoods([...rows].sort((a, b) => (b.legacyRating ?? 0) - (a.legacyRating ?? 0)));
    } catch {
      setError('Không tải được món gợi ý.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={Theme.colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {error ? <View style={styles.pad}><Notice>{error}</Notice><Button title="Thử lại" outline onPress={load} /></View> : (
        <FlatList
          data={foods}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={<Text style={styles.caption}>Gợi ý theo điểm đánh giá thực đơn (không phải trợ lý AI)</Text>}
          ListEmptyComponent={<Text style={styles.empty}>Chưa có món đề xuất.</Text>}
          renderItem={({ item }) => <FoodCard {...item} onPress={id => navigation.navigate('Food', { foodId: id })} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.colors.background.light },
  center: { flex: 1, backgroundColor: Theme.colors.background.light, justifyContent: 'center', alignItems: 'center' },
  pad: { padding: 18, gap: 10 },
  listContent: { padding: Theme.spacing.l, paddingBottom: Theme.spacing.xxxl },
  caption: { ...Theme.typography.body2, color: Theme.colors.text.secondary, marginBottom: Theme.spacing.m },
  empty: { textAlign: 'center', color: Theme.colors.text.secondary, marginTop: 32 },
});
