import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSession } from '../../auth/SessionContext';
import { newIntentKey } from '../../api/clientCore';
import {
  cartLineKey, customerData, imageUrl, linePreview, mergeCartLines,
} from '../../services/customerData';
import { Theme } from '../../theme';
import { FoodCard } from '../../common/organisms/FoodCard';
import { formatVnd } from '../../common/atoms/PriceTag';
import { useNotifications } from '../P05/NotificationCenter';
import {
  Button, Card, Choice, Field, FoodPhoto, Heading, Label, money, Muted, Notice,
  Page, PagedList, Row, Status, useAction, useRead,
} from './CustomerUI';

function ShopCover({ path, fallbackUrl, name, style }) {
  const uri = imageUrl(path, fallbackUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  if (uri && !failed) {
    return <Image accessibilityLabel={name} source={{ uri }} style={style} resizeMode="cover" onError={() => setFailed(true)} />;
  }
  return (
    <View style={[style, styles.coverFallback]}>
      <Ionicons name="storefront-outline" size={32} color={Theme.colors.primary} />
    </View>
  );
}

export function CustomerHome({ navigation }) {
  const { profile, user } = useSession();
  const { unreadCount } = useNotifications();
  const focused = useIsFocused();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);
  const [shops, setShops] = useState([]);
  const [foods, setFoods] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  const loadHome = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [cats, shopPage, favPage] = await Promise.all([
        customerData.categories(),
        customerData.shops(null),
        customerData.favoritePage(user.uid, null).catch(() => ({ rows: [] })),
      ]);
      const discovery = await customerData.discoveryFoods(50, shopPage.rows);
      setCategories([{ id: 'all', name: 'Tất cả', icon: 'fast-food-outline' }, ...cats]);
      setShops(shopPage.rows);
      setFoods(discovery);
      setFavoriteIds(new Set(favPage.rows.map(r => r.foodId)));
    } catch {
      setError('Không tải được trang chủ. Kiểm tra kết nối và thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.uid]);

  useFocusEffect(useCallback(() => {
    if (focused) { loadHome(false); }
  }, [focused, loadHome]));

  const toggleFavorite = async (foodId) => {
    const saved = favoriteIds.has(foodId);
    try {
      await customerData.mutate(user.uid, saved ? 'delete' : 'put', `/me/favorites/${foodId}`);
      setFavoriteIds(prev => {
        const next = new Set(prev);
        if (saved) next.delete(foodId);
        else next.add(foodId);
        return next;
      });
    } catch {
      Alert.alert('Chưa cập nhật được', 'Không thể cập nhật danh sách yêu thích lúc này.');
    }
  };

  const categoryFoods = selectedCategory === 'all'
    ? []
    : foods.filter(f => f.categoryId === selectedCategory);
  const flashSaleFoods = foods.filter(f => f.originalPriceVnd != null && f.originalPriceVnd > f.priceVnd);
  const popularFoods = [...foods].sort((a, b) => (b.soldPortions ?? 0) - (a.soldPortions ?? 0) || (b.legacyRating ?? 0) - (a.legacyRating ?? 0)).slice(0, 8);
  const recommendedFoods = [...foods].sort((a, b) => (b.legacyRating ?? 0) - (a.legacyRating ?? 0) || (a.priceVnd ?? 0) - (b.priceVnd ?? 0)).slice(0, 8);

  const openFood = id => navigation.navigate('Food', { foodId: id });

  return (
    <SafeAreaView style={styles.homeContainer} edges={['top']}>
      <ScrollView
        style={styles.homeContainer}
        contentContainerStyle={styles.homeScroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { loadHome(true); }} tintColor={Theme.colors.primary} />}
      >
      {/* Header theo UI cũ */}
      <View style={styles.homeHeader}>
        <View style={styles.heroCopy}>
          <Text style={styles.greeting}>Xin chào,</Text>
          <Text style={styles.username}>{profile.displayName || 'Bạn'}</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            testID="open-favorites"
            accessibilityRole="button"
            accessibilityLabel="Món yêu thích"
            onPress={() => navigation.navigate('CustomerFavorites')}
            style={({ pressed }) => [styles.iconChip, pressed && styles.pressed]}
          >
            <Ionicons name="heart" size={18} color={Theme.colors.primary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hộp thư thông báo"
            onPress={() => navigation.navigate('NotificationInbox')}
            style={({ pressed }) => [styles.iconChip, pressed && styles.pressed]}
          >
            <Ionicons name="notifications-outline" size={20} color={Theme.colors.text.primaryLight} />
            {unreadCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Search bar dẫn tới màn Search */}
      <TouchableOpacity
        testID="open-search"
        style={styles.searchBar}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('Search')}
      >
        <Ionicons name="search" size={20} color={Theme.colors.text.secondary} />
        <Text style={styles.searchPlaceholder}>Hôm nay bạn muốn ăn món gì?</Text>
        <Ionicons name="options-outline" size={18} color={Theme.colors.primary} />
      </TouchableOpacity>

      {/* Banner ưu đãi Flash Sale */}
      <View style={styles.promoBanner}>
        <View style={styles.promoContent}>
          <Text style={styles.promoBadge}>ƯU ĐÃI HÔM NAY</Text>
          <Text style={styles.promoTitle}>Flash Sale</Text>
          <Text style={styles.promoDesc}>Món ngon giá ưu đãi trực tiếp từ quán.</Text>
          <TouchableOpacity
            style={styles.promoBtn}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('FlashSale', { foods: flashSaleFoods })}
          >
            <Text style={styles.promoBtnText}>Xem ngay</Text>
          </TouchableOpacity>
        </View>
        <Image
          source={require('../../assets/images/onboarding/onboarding_1.jpg')}
          style={styles.promoImage}
          resizeMode="cover"
        />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Notice>{error}</Notice>
          <Button title="Thử lại" outline onPress={() => { loadHome(false); }} />
        </View>
      ) : null}

      {loading ? <ActivityIndicator size="large" color={Theme.colors.primary} style={styles.loaderSpace} /> : null}

      {/* Danh mục */}
      {categories.length ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Danh mục</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Search')}>
              <Text style={styles.seeAll}>Tìm kiếm</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={categories}
            keyExtractor={item => item.id}
            renderItem={({ item }) => {
              const active = selectedCategory === item.id;
              return (
                <TouchableOpacity
                  style={styles.categoryItem}
                  activeOpacity={0.85}
                  onPress={() => setSelectedCategory(prev => (prev === item.id ? 'all' : item.id))}
                >
                  <View style={[styles.categoryIconContainer, active && styles.categoryIconActive]}>
                    <Ionicons
                      name={item.icon || 'restaurant-outline'}
                      size={24}
                      color={active ? '#FFFFFF' : Theme.colors.primary}
                    />
                  </View>
                  <Text style={[styles.categoryName, active && styles.categoryNameActive]}>{item.name}</Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      ) : null}

      {/* Món theo danh mục đang chọn */}
      {selectedCategory !== 'all' ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {categories.find(c => c.id === selectedCategory)?.name || 'Món theo danh mục'}
            </Text>
          </View>
          {categoryFoods.length ? (
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={categoryFoods}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <FoodCard
                  {...item}
                  compact
                  isFavorite={favoriteIds.has(item.id)}
                  onToggleFavorite={toggleFavorite}
                  onPress={openFood}
                />
              )}
            />
          ) : (
            <Muted>Chưa có món nào trong danh mục này.</Muted>
          )}
        </View>
      ) : null}

      {/* Flash Sale */}
      {flashSaleFoods.length ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Flash Sale</Text>
            <TouchableOpacity onPress={() => navigation.navigate('FlashSale')}>
              <Text style={styles.seeAll}>Xem tất cả</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={flashSaleFoods}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <FoodCard
                {...item}
                compact
                isFavorite={favoriteIds.has(item.id)}
                onToggleFavorite={toggleFavorite}
                onPress={openFood}
              />
            )}
          />
        </View>
      ) : null}

      {/* Món phổ biến */}
      {popularFoods.length ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Phổ biến</Text>
            <TouchableOpacity onPress={() => navigation.navigate('PopularFoods')}>
              <Text style={styles.seeAll}>Xem tất cả</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={popularFoods}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <FoodCard
                {...item}
                compact
                isFavorite={favoriteIds.has(item.id)}
                onToggleFavorite={toggleFavorite}
                onPress={openFood}
              />
            )}
          />
        </View>
      ) : null}

      {/* Món gợi ý */}
      {recommendedFoods.length ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Gợi ý cho bạn</Text>
            <TouchableOpacity onPress={() => navigation.navigate('RecommendedFoods')}>
              <Text style={styles.seeAll}>Xem tất cả</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={recommendedFoods}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <FoodCard
                {...item}
                compact
                isFavorite={favoriteIds.has(item.id)}
                onToggleFavorite={toggleFavorite}
                onPress={openFood}
              />
            )}
          />
        </View>
      ) : null}

      {/* Danh sách quán đang mở */}
      <View style={styles.section} testID="customer-shops">
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quán đang mở</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Restaurants')}>
            <Text style={styles.seeAll}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>
        {shops.length ? shops.map(shop => (
          <TouchableOpacity
            key={shop.id}
            testID={`shop-${shop.id}`}
            style={styles.shopCard}
            activeOpacity={0.9}
            onPress={() => navigation.navigate('Shop', { shopId: shop.id })}
          >
            <ShopCover path={shop.imagePath} fallbackUrl={shop.legacyImageUrl} name={shop.name} style={styles.shopThumb} />
            <View style={styles.shopInfo}>
              <Text style={styles.shopName} numberOfLines={1}>{shop.name}</Text>
              <Text style={styles.shopMeta} numberOfLines={1}>
                {shop.addressText || 'Khuôn viên'} · Phí giao {formatVnd(shop.deliveryFeeVnd)}
              </Text>
              <View style={styles.shopTags}>
                <View style={[styles.statusPill, !shop.acceptingOrders && styles.statusPillClosed]}>
                  <Text style={[styles.statusPillText, !shop.acceptingOrders && styles.statusPillTextClosed]}>
                    {shop.acceptingOrders ? 'Đang nhận đơn' : 'Tạm ngừng'}
                  </Text>
                </View>
                {shop.ratingCount > 0 ? (
                  <View style={styles.ratingInline}>
                    <Ionicons name="star" size={13} color="#F59E0B" />
                    <Text style={styles.ratingInlineText}>{shop.ratingAverage.toFixed(1)} ({shop.ratingCount})</Text>
                  </View>
                ) : shop.legacyRating ? (
                  <View style={styles.ratingInline}>
                    <Ionicons name="star" size={13} color="#F59E0B" />
                    <Text style={styles.ratingInlineText}>{shop.legacyRating.toFixed(1)} (kế thừa)</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Theme.colors.text.secondary} />
          </TouchableOpacity>
        )) : !loading ? <Muted>Chưa có quán đang hoạt động.</Muted> : null}
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

export function ShopScreen({ navigation, route }) {
  const { shopId } = route.params;
  const load = useCallback(async () => {
    const shop = await customerData.shop(shopId);
    if (!shop) return null;
    const [menuPage, reviews] = await Promise.all([
      customerData.menu(shopId, { mode: 'browse' }, null).catch(() => ({ rows: [] })),
      customerData.shopReviews(shopId, 5).catch(() => []),
    ]);
    return { shop, menuPreview: menuPage.rows, reviews };
  }, [shopId]);
  const resource = useRead(load);

  return (
    <Page>
      <Status resource={resource} empty="Quán hiện không còn hoạt động.">
        {({ shop, menuPreview, reviews }) => <>
          <ShopCover path={shop.imagePath} fallbackUrl={shop.legacyImageUrl} name={shop.name} style={styles.shopHero} />
          <Heading>{shop.name}</Heading>
          <Card>
            <View style={styles.shopMetaRow}>
              <View style={[styles.statusPill, !shop.acceptingOrders && styles.statusPillClosed]}>
                <Text style={[styles.statusPillText, !shop.acceptingOrders && styles.statusPillTextClosed]}>
                  {shop.acceptingOrders ? 'Đang nhận đơn' : 'Tạm ngừng nhận đơn'}
                </Text>
              </View>
              {shop.ratingCount > 0 ? (
                <Muted>{shop.ratingAverage.toFixed(1)} / 5 · {shop.ratingCount} đánh giá đã xác minh</Muted>
              ) : shop.legacyRating ? (
                <Muted>{shop.legacyRating.toFixed(1)} / 5 · Điểm kế thừa từ bản cũ</Muted>
              ) : (
                <Muted>Chưa có đánh giá</Muted>
              )}
            </View>
            {shop.description ? <Muted>{shop.description}</Muted> : null}
            <Muted>Địa chỉ · {shop.addressText || 'Chưa công bố địa chỉ'}</Muted>
            <Muted>Giờ hoạt động · {shop.openingHours?.label || 'Chưa công bố'}</Muted>
            <Muted>Phí giao dự kiến · {money(shop.deliveryFeeVnd)}</Muted>
          </Card>

          <Row>
            <View style={styles.flexOne}>
              <Button title="Xem thực đơn" testID="open-menu" onPress={() => navigation.navigate('ShopMenu', { shopId })} />
            </View>
            {shop.acceptingOrders ? (
              <View style={styles.flexOne}>
                <Button
                  outline
                  title="Trợ lý AI chọn món"
                  testID="open-menu-assistant"
                  onPress={() => navigation.navigate('MenuAssistant', { shopId, shopName: shop.name })}
                />
              </View>
            ) : null}
          </Row>

          {menuPreview.length ? (
            <>
              <Label>Món nổi bật tại quán</Label>
              {menuPreview.slice(0, 6).map(food => (
                <FoodCard
                  key={food.id}
                  {...food}
                  onPress={id => navigation.push('Food', { foodId: id })}
                />
              ))}
            </>
          ) : null}

          {reviews.length ? (
            <Card>
              <Label>Đánh giá đã xác minh gần đây</Label>
              {reviews.map(r => (
                <View key={r.id} style={styles.reviewRow}>
                  <Text style={styles.reviewAuthor}>{r.authorAliasSnapshot || 'Khách hàng'} · {r.rating} ★</Text>
                  <Muted>{r.text}</Muted>
                </View>
              ))}
            </Card>
          ) : null}
        </>}
      </Status>
    </Page>
  );
}

export function MenuScreen({ navigation, route }) {
  const { shopId } = route.params;
  const categories = useRead(customerData.categories);
  const [mode, setMode] = useState('browse');
  const [draft, setDraft] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [filter, setFilter] = useState({ mode: 'browse' });
  const [validation, setValidation] = useState('');
  const load = useCallback(cursor => customerData.menu(shopId, filter, cursor), [shopId, filter]);

  function apply() {
    if (mode === 'price' && draft.trim() && !/^\d{1,9}$/.test(draft.trim())) {
      setValidation('Nhập giá tối đa bằng số nguyên VND.');
      return;
    }
    setValidation('');
    setFilter({
      mode, categoryId,
      prefix: mode === 'name' ? draft.trim() : '',
      maxPrice: mode === 'price' && draft.trim() ? Number(draft) : null,
    });
  }

  const header = (
    <View style={styles.header}>
      <Row>
        {[['browse', 'Tất cả'], ['name', 'Theo tên'], ['price', 'Theo giá']].map(([key, label]) => (
          <Choice key={key} title={label} selected={mode === key} onPress={() => { setMode(key); setDraft(''); setValidation(''); }} />
        ))}
      </Row>
      {mode === 'name' ? <Field label="Đầu tên món" placeholder="Ví dụ: burger" maxLength={60} value={draft} onChangeText={setDraft} /> : null}
      {mode === 'price' ? <Field label="Giá tối đa (VND)" placeholder="Không giới hạn" maxLength={9} keyboardType="number-pad" value={draft} onChangeText={setDraft} /> : null}
      <Status resource={categories}>
        {rows => (
          <Row>
            <Choice title="Mọi danh mục" selected={!categoryId} onPress={() => setCategoryId(null)} />
            {rows.map(item => <Choice key={item.id} title={item.name} selected={categoryId === item.id} onPress={() => setCategoryId(item.id)} />)}
          </Row>
        )}
      </Status>
      <Notice>{validation}</Notice>
      <Button title="Áp dụng bộ lọc" outline onPress={apply} />
    </View>
  );

  return (
    <PagedList
      load={load}
      header={header}
      empty="Không tìm thấy món phù hợp."
      render={food => (
        <FoodCard
          {...food}
          testID={`food-${food.id}`}
          onPress={id => navigation.push('Food', { foodId: id })}
        />
      )}
    />
  );
}

export function FoodScreen({ route, navigation }) {
  const { foodId } = route.params;
  const { user } = useSession();
  const load = useCallback(async () => {
    const food = await customerData.food(foodId);
    if (!food) return null;
    const [shop, saved] = await Promise.all([customerData.shop(food.shopId), customerData.isFavorite(user.uid, foodId)]);
    return { food, shop, saved };
  }, [foodId, user.uid]);
  const detail = useRead(load);
  return (
    <Page>
      <Status resource={detail} empty="Món này hiện không còn hiển thị.">
        {data => <FoodDetail {...data} uid={user.uid} navigation={navigation} />}
      </Status>
    </Page>
  );
}

function FoodDetail({ food, shop, saved: initialSaved, uid, navigation }) {
  const [saved, setSaved] = useState(initialSaved);
  const [quantity, setQuantity] = useState(1);
  const [optionIds, setOptionIds] = useState([]);
  const groupList = Array.isArray(food.optionGroups) ? food.optionGroups : [];
  const add = useAction();
  const favorite = useAction();
  const pendingCartWrite = useRef(null);
  const line = { foodId: food.id, quantity, optionIds: [...optionIds].sort() };
  const preview = linePreview(food, line);
  const soldOut = food.availablePortions <= 0;

  function pick(group, id) {
    setOptionIds(ids => {
      if (ids.includes(id)) return ids.filter(value => value !== id);
      if (group.maxSelections === 1) {
        const next = ids.filter(value => !group.options.some(option => option.id === value));
        return next.length < 20 ? [...next, id] : ids;
      }
      if (group.options.filter(option => ids.includes(option.id)).length >= group.maxSelections || ids.length >= 20) return ids;
      return [...ids, id];
    });
  }

  async function sendCartIntent(intent) {
    try {
      await customerData.mutate(uid, 'put', '/me/cart', intent.body, intent.key);
      pendingCartWrite.current = null;
    } catch (error) {
      if (!['NETWORK_ERROR', 'TIMEOUT', 'DATA_SERVICE_UNAVAILABLE'].includes(error.code)) pendingCartWrite.current = null;
      throw error;
    }
  }

  async function commit(cart, replace) {
    const items = mergeCartLines(replace ? [] : cart.items, [line]);
    const body = { shopId: food.shopId, items, expectedCartVersion: cart.version };
    const intent = { body, key: newIntentKey(), lineKey: cartLineKey(line) };
    pendingCartWrite.current = intent;
    await sendCartIntent(intent);
  }

  function addToCart() {
    add.run(async () => {
      if (pendingCartWrite.current?.lineKey === cartLineKey(line)) {
        await sendCartIntent(pendingCartWrite.current);
        navigation.navigate('MainTabs', { screen: 'CustomerCart' });
        return;
      }
      const cart = await customerData.cart(uid);
      if (cart.shopId && cart.shopId !== food.shopId && cart.items.length) {
        Alert.alert('Đổi quán?', 'Thay giỏ sẽ bỏ các món của quán hiện tại.', [
          { text: 'Giữ giỏ cũ', style: 'cancel' },
          {
            text: 'Thay giỏ',
            onPress: () => add.run(async () => {
              await commit(cart, true);
              navigation.navigate('MainTabs', { screen: 'CustomerCart' });
            }),
          },
        ]);
        return;
      }
      await commit(cart, false);
      navigation.navigate('MainTabs', { screen: 'CustomerCart' });
    });
  }

  return (
    <>
      <View style={styles.detailHero}>
        <FoodPhoto path={food.imagePath} fallbackUrl={food.legacyImageUrl} name={food.name} />
        <TouchableOpacity
          testID="toggle-favorite"
          accessibilityLabel={saved ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
          disabled={favorite.busy}
          onPress={() => favorite.run(async () => {
            await customerData.mutate(uid, saved ? 'delete' : 'put', `/me/favorites/${food.id}`);
            setSaved(!saved);
          })}
          style={styles.detailHeart}
        >
          <Ionicons name={saved ? 'heart' : 'heart-outline'} size={24} color={saved ? Theme.colors.feedback.error : Theme.colors.text.primaryLight} />
        </TouchableOpacity>
      </View>

      <View style={styles.detailSheet}>
        <View style={styles.detailTitleRow}>
          <Text style={styles.detailName}>{food.name}</Text>
          <Text style={styles.detailPrice}>{money(preview?.total ?? food.priceVnd)}</Text>
        </View>
        {food.originalPriceVnd != null && food.originalPriceVnd > food.priceVnd ? (
          <Text style={styles.strikePrice}>Giá gốc · {money(food.originalPriceVnd)}</Text>
        ) : null}
        <View style={styles.metaPills}>
          {food.legacyRating ? (
            <View style={styles.pillTag}>
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text style={styles.pillTagText}>{food.legacyRating.toFixed(1)}</Text>
            </View>
          ) : null}
          {food.deliveryTimeText ? (
            <View style={styles.pillTag}>
              <Ionicons name="time-outline" size={14} color={Theme.colors.primary} />
              <Text style={styles.pillTagText}>{food.deliveryTimeText}</Text>
            </View>
          ) : null}
          <View style={styles.pillTag}>
            <Ionicons name="cube-outline" size={14} color={Theme.colors.primary} />
            <Text style={styles.pillTagText}>{soldOut ? 'Hết suất' : `Còn ${food.availablePortions} suất`}</Text>
          </View>
        </View>
        {shop ? (
          <TouchableOpacity style={styles.shopBadgeRow} onPress={() => navigation.navigate('Shop', { shopId: shop.id })}>
            <Ionicons name="storefront-outline" size={16} color={Theme.colors.primary} />
            <Text style={styles.shopBadgeText}>{shop.name}</Text>
            <Ionicons name="chevron-forward" size={16} color={Theme.colors.text.secondary} />
          </TouchableOpacity>
        ) : null}
        <Muted>{food.description}</Muted>
        {!shop?.acceptingOrders ? <Notice>Quán tạm ngừng nhận đơn.</Notice> : null}

        <View style={styles.qtyControl}>
          <Label>Số lượng</Label>
          <View style={styles.qtyButtons}>
            <TouchableOpacity
              style={[styles.qtyBtn, quantity <= 1 && styles.qtyBtnDisabled]}
              disabled={quantity <= 1}
              onPress={() => setQuantity(q => Math.max(1, q - 1))}
            >
              <Ionicons name="remove" size={18} color={Theme.colors.text.primaryLight} />
            </TouchableOpacity>
            <Text style={styles.qtyValue}>{quantity}</Text>
            <TouchableOpacity
              style={[styles.qtyBtn, quantity >= Math.min(99, food.availablePortions || 1) && styles.qtyBtnDisabled]}
              disabled={quantity >= Math.min(99, food.availablePortions || 1)}
              onPress={() => setQuantity(q => Math.min(99, food.availablePortions || 99, q + 1))}
            >
              <Ionicons name="add" size={18} color={Theme.colors.text.primaryLight} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {groupList.map(group => (
        <Card key={group.id}>
          <Label>{group.name}</Label>
          <Muted>Chọn {group.minSelections}–{group.maxSelections}</Muted>
          <Row>
            {group.options.map(option => (
              <Choice
                key={option.id}
                selected={optionIds.includes(option.id)}
                title={option.priceDeltaVnd ? `${option.name} +${money(option.priceDeltaVnd)}` : option.name}
                onPress={() => pick(group, option.id)}
              />
            ))}
          </Row>
        </Card>
      ))}
      <Notice>{favorite.message}</Notice>
      <Notice success={add.success}>{add.message}</Notice>
      <Button
        title="Thêm vào giỏ"
        testID="add-to-cart"
        disabled={add.busy || soldOut || !shop?.acceptingOrders || !preview}
        onPress={addToCart}
      />
    </>
  );
}

export function FavoritesScreen({ navigation }) {
  const { user } = useSession();
  const [revision, setRevision] = useState(0);
  const load = useCallback(cursor => customerData.favoritePage(user.uid, cursor), [user.uid]);
  const action = useAction();
  return (
    <PagedList
      key={revision}
      refreshOnFocus
      load={load}
      empty="Bạn chưa lưu món nào."
      header={<Notice>{action.message}</Notice>}
      render={row => row.food ? (
        <FoodCard
          {...row.food}
          isFavorite
          onToggleFavorite={() => action.run(async () => {
            await customerData.mutate(user.uid, 'delete', `/me/favorites/${row.foodId}`);
            setRevision(value => value + 1);
          })}
          onPress={id => navigation.push('Food', { foodId: id })}
        />
      ) : (
        <Card>
          <Muted>Món đã ẩn hoặc ngừng bán.</Muted>
          <Button
            outline
            title="Bỏ yêu thích"
            disabled={action.busy}
            onPress={() => action.run(async () => {
              await customerData.mutate(user.uid, 'delete', `/me/favorites/${row.foodId}`);
              setRevision(value => value + 1);
            })}
          />
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  homeContainer: { flex: 1, backgroundColor: Theme.colors.background.light },
  homeScroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32 },
  homeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  heroCopy: { flex: 1, gap: 2 },
  greeting: { fontSize: 13, color: Theme.colors.text.secondary, fontWeight: '600' },
  username: { fontSize: 22, color: Theme.colors.text.primaryLight, fontWeight: '800' },
  headerActions: { flexDirection: 'row', gap: 10 },
  iconChip: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: Theme.colors.surface.light,
    justifyContent: 'center', alignItems: 'center', ...Theme.shadows.light, position: 'relative',
  },
  bellBadge: {
    position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: Theme.colors.primary, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3,
  },
  bellBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: Theme.colors.surface.light,
    borderRadius: Theme.radius.large, paddingHorizontal: 16, height: 50, marginBottom: 18, ...Theme.shadows.light,
  },
  searchPlaceholder: { flex: 1, color: Theme.colors.text.secondary, fontSize: 14 },
  promoBanner: {
    flexDirection: 'row', backgroundColor: Theme.colors.primary, borderRadius: Theme.radius.xl,
    padding: 18, marginBottom: 22, overflow: 'hidden', alignItems: 'center', ...Theme.shadows.medium,
  },
  promoContent: { flex: 1, paddingRight: 12 },
  promoBadge: { color: '#FFE4DE', fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginBottom: 4 },
  promoTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginBottom: 4 },
  promoDesc: { color: '#FFF0ED', fontSize: 13, lineHeight: 18, marginBottom: 12 },
  promoBtn: {
    alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: Theme.radius.pill,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  promoBtnText: { color: Theme.colors.primary, fontWeight: '800', fontSize: 12 },
  promoImage: { width: 98, height: 98, borderRadius: 20 },
  errorBox: { gap: 10, marginBottom: 16 },
  loaderSpace: { marginVertical: 24 },
  flexOne: { flex: 1 },
  section: { marginBottom: 22 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: Theme.colors.text.primaryLight },
  seeAll: { color: Theme.colors.primary, fontSize: 13, fontWeight: '700' },
  categoryItem: { alignItems: 'center', marginRight: 16, width: 72 },
  categoryIconContainer: {
    width: 58, height: 58, borderRadius: 29, backgroundColor: Theme.colors.surface.light,
    justifyContent: 'center', alignItems: 'center', marginBottom: 6, ...Theme.shadows.light,
  },
  categoryIconActive: { backgroundColor: Theme.colors.primary },
  categoryName: { fontSize: 12, color: Theme.colors.text.primaryLight, fontWeight: '600', textAlign: 'center' },
  categoryNameActive: { color: Theme.colors.primary, fontWeight: '800' },
  shopCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Theme.colors.surface.light,
    borderRadius: Theme.radius.large, padding: 12, marginBottom: 12, ...Theme.shadows.light,
  },
  shopThumb: { width: 72, height: 72, borderRadius: 16, backgroundColor: '#F3EFEA' },
  coverFallback: { justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF0ED' },
  shopInfo: { flex: 1, gap: 4 },
  shopName: { fontSize: 16, fontWeight: '800', color: Theme.colors.text.primaryLight },
  shopMeta: { fontSize: 13, color: Theme.colors.text.secondary },
  shopTags: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  statusPill: { backgroundColor: '#E8F5E9', paddingHorizontal: 10, paddingVertical: 3, borderRadius: Theme.radius.pill },
  statusPillClosed: { backgroundColor: '#FEE4E2' },
  statusPillText: { color: '#1B5E20', fontSize: 11, fontWeight: '700' },
  statusPillTextClosed: { color: '#B42318' },
  ratingInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingInlineText: { fontSize: 12, fontWeight: '700', color: Theme.colors.text.primaryLight },
  shopHero: { width: '100%', height: 190, borderRadius: Theme.radius.large, backgroundColor: '#F3EFEA' },
  shopMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  reviewRow: { borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingTop: 8, marginTop: 4, gap: 2 },
  reviewAuthor: { fontSize: 13, fontWeight: '700', color: Theme.colors.text.primaryLight },
  header: { gap: 12, marginBottom: 12 },
  detailHero: { position: 'relative' },
  detailHeart: {
    position: 'absolute', top: 12, right: 12, width: 42, height: 42, borderRadius: 21,
    backgroundColor: Theme.colors.surface.light, justifyContent: 'center', alignItems: 'center', ...Theme.shadows.light,
  },
  detailSheet: {
    backgroundColor: Theme.colors.surface.light, borderRadius: Theme.radius.large,
    padding: 16, gap: 10, ...Theme.shadows.light,
  },
  detailTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  detailName: { flex: 1, fontSize: 22, fontWeight: '800', color: Theme.colors.text.primaryLight },
  detailPrice: { fontSize: 20, fontWeight: '800', color: Theme.colors.primary },
  strikePrice: { fontSize: 13, color: Theme.colors.text.secondary, textDecorationLine: 'line-through' },
  metaPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pillTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Theme.colors.background.light,
    borderRadius: Theme.radius.pill, paddingHorizontal: 10, paddingVertical: 5,
  },
  pillTagText: { fontSize: 12, fontWeight: '700', color: Theme.colors.text.primaryLight },
  shopBadgeRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF0ED',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12,
  },
  shopBadgeText: { flex: 1, color: Theme.colors.primary, fontWeight: '700', fontSize: 13 },
  qtyControl: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  qtyButtons: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Theme.colors.background.light,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Theme.colors.border,
  },
  qtyBtnDisabled: { opacity: 0.4 },
  qtyValue: { fontSize: 16, fontWeight: '800', color: Theme.colors.text.primaryLight, minWidth: 24, textAlign: 'center' },
});
