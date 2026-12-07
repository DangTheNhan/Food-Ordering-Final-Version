import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSession } from '../auth/SessionContext';
import { ONBOARDING_STORAGE_KEY, OnboardingScreen } from '../screens/Auth/OnboardingScreen';
import {
  ChangePasswordScreen, EditProfileScreen, LoginScreen, ProfileScreen,
  RegisterScreen, ResetPasswordScreen, RoleHomeScreen, SessionGateScreen, VerifyEmailScreen,
} from '../screens/P01/SessionScreens';
import { Theme } from '../theme';
import { palette } from '../screens/P02/CustomerUI';
import { CustomerHome, FavoritesScreen, FoodScreen, MenuScreen, ShopScreen } from '../screens/P02/CatalogScreens';
import { CartScreen, CustomerAccountScreen } from '../screens/P02/CartScreens';
import { AddressFormScreen, AddressesScreen, HelpScreen, SettingsScreen } from '../screens/P02/AccountScreens';
import SearchScreen from '../screens/Home/SearchScreen';
import FilterScreen from '../screens/Home/FilterScreen';
import RestaurantsScreen from '../screens/Home/RestaurantsScreen';
import PopularFoodsScreen from '../screens/Home/PopularFoodsScreen';
import FlashSaleScreen from '../screens/Home/FlashSaleScreen';
import RecommendedFoodsScreen from '../screens/Home/RecommendedFoodsScreen';
import PaymentScreen from '../screens/Cart/PaymentScreen';
import { CheckoutScreen } from '../screens/P03/CheckoutScreen';
import { OrderDetailScreen, OrderHistoryScreen, OrderSuccessScreen, ReviewScreen } from '../screens/P03/OrderScreens';
import { OperationsHome, OperationsShop, ShopReport, ShopSettings } from '../screens/P04/ShopScreens';
import { MerchantMenu, MenuItemEditor, StockEditor } from '../screens/P04/MenuScreens';
import { AssignDriver, MerchantOrderDetail, MerchantQueue, ShopDrivers } from '../screens/P04/QueueScreens';
import { AdminUser, AdminUsers, ApproveDriver } from '../screens/P04/AdminScreens';
import { NotificationInbox, OrderChatScreen } from '../screens/P05/ChatInboxScreens';
import { DriverOrderDetail, DriverTrips } from '../screens/P05/DriverTrips';
import { DeliveryTrackingScreen } from '../screens/P06/DeliveryTrackingScreen';
import { NotificationSettings } from '../screens/P05/PushScreens';
import { NotificationProvider, useNotifications } from '../screens/P05/NotificationCenter';
import { MenuAssistant } from '../screens/P07/MenuAssistant';
import { ReviewInsights } from '../screens/P07/ReviewInsights';
import { navigationRef } from './navigationRef';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const titles = { customer: 'FoodOrderNext', merchant: 'Tài khoản nhà hàng', driver: 'Tài khoản tài xế', admin: 'Tài khoản quản trị' };

const tabIcons = {
  home: ['storefront', 'storefront-outline'],
  cart: ['cart', 'cart-outline'],
  orders: ['receipt', 'receipt-outline'],
  inbox: ['notifications', 'notifications-outline'],
  profile: ['person', 'person-outline'],
  trips: ['bicycle', 'bicycle-outline'],
  users: ['people', 'people-outline'],
};

function renderTabIcon(kind) {
  const [active, inactive] = tabIcons[kind];
  return ({ focused, color, size }) => <Ionicons name={focused ? active : inactive} size={size} color={color} />;
}

function useTabScreenOptions() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);
  return {
    headerTintColor: palette.orange,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: palette.light },
    headerTitleStyle: { fontWeight: '800', color: palette.ink },
    tabBarActiveTintColor: palette.orange,
    tabBarInactiveTintColor: palette.muted,
    tabBarStyle: {
      backgroundColor: '#FFFFFF',
      borderTopColor: '#F0F0F0',
      borderTopWidth: 1,
      height: 58 + bottomPad,
      paddingTop: 6,
      paddingBottom: bottomPad,
    },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
    tabBarBadgeStyle: { backgroundColor: '#FF4B3A', color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  };
}

function unreadBadge(count) {
  if (!count) return undefined;
  return count >= 20 ? '20+' : count;
}

function CustomerTabs() {
  const { unreadCount } = useNotifications();
  const tabScreenOptions = useTabScreenOptions();
  return <Tab.Navigator screenOptions={tabScreenOptions}>
    <Tab.Screen name="customerHome" component={CustomerHome}
      options={{ headerShown: false, title: 'FoodOrderNext', tabBarLabel: 'Trang chủ', tabBarButtonTestID: 'tab-home', tabBarIcon: renderTabIcon('home') }} />
    <Tab.Screen name="CustomerCart" component={CartScreen}
      options={{ title: 'Giỏ hàng', tabBarLabel: 'Giỏ hàng', tabBarButtonTestID: 'open-cart', tabBarIcon: renderTabIcon('cart') }} />
    <Tab.Screen name="CustomerOrderHistory" component={OrderHistoryScreen}
      options={{ title: 'Đơn hàng', tabBarLabel: 'Đơn hàng', tabBarButtonTestID: 'open-order-history', tabBarIcon: renderTabIcon('orders') }} />
    <Tab.Screen name="NotificationInbox" component={NotificationInbox}
      options={{
        title: 'Thông báo', tabBarLabel: 'Thông báo', tabBarButtonTestID: 'open-inbox',
        tabBarIcon: renderTabIcon('inbox'), tabBarBadge: unreadBadge(unreadCount),
      }} />
    <Tab.Screen name="Profile" component={CustomerAccountScreen}
      options={{ title: 'Hồ sơ', tabBarLabel: 'Hồ sơ', tabBarButtonTestID: 'open-profile', tabBarIcon: renderTabIcon('profile') }} />
  </Tab.Navigator>;
}

function OperatorTabs() {
  const { profile } = useSession();
  const { unreadCount } = useNotifications();
  const tabScreenOptions = useTabScreenOptions();
  const admin = profile.role === 'admin';
  return <Tab.Navigator screenOptions={tabScreenOptions}>
    <Tab.Screen name={`${profile.role}Home`} component={OperationsHome}
      options={{ title: titles[profile.role], tabBarLabel: 'Vận hành', tabBarButtonTestID: 'tab-home', tabBarIcon: renderTabIcon('home') }} />
    {admin ? <Tab.Screen name="AdminUsers" component={AdminUsers}
      options={{ title: 'Tài khoản', tabBarLabel: 'Tài khoản', tabBarButtonTestID: 'open-admin-users', tabBarIcon: renderTabIcon('users') }} /> : null}
    <Tab.Screen name="NotificationInbox" component={NotificationInbox}
      options={{
        title: 'Thông báo', tabBarLabel: 'Thông báo', tabBarButtonTestID: 'open-inbox',
        tabBarIcon: renderTabIcon('inbox'), tabBarBadge: unreadBadge(unreadCount),
      }} />
    <Tab.Screen name="Profile" component={ProfileScreen}
      options={{ title: 'Hồ sơ', tabBarLabel: 'Hồ sơ', tabBarButtonTestID: 'open-profile', tabBarIcon: renderTabIcon('profile') }} />
  </Tab.Navigator>;
}

function DriverTabs() {
  const { unreadCount } = useNotifications();
  const tabScreenOptions = useTabScreenOptions();
  return <Tab.Navigator screenOptions={tabScreenOptions}>
    <Tab.Screen name="driverHome" component={DriverTrips}
      options={{ title: titles.driver, tabBarLabel: 'Chuyến giao', tabBarButtonTestID: 'tab-home', tabBarIcon: renderTabIcon('trips') }} />
    <Tab.Screen name="NotificationInbox" component={NotificationInbox}
      options={{
        title: 'Thông báo', tabBarLabel: 'Thông báo', tabBarButtonTestID: 'open-inbox',
        tabBarIcon: renderTabIcon('inbox'), tabBarBadge: unreadBadge(unreadCount),
      }} />
    <Tab.Screen name="Profile" component={ProfileScreen}
      options={{ title: 'Hồ sơ', tabBarLabel: 'Hồ sơ', tabBarButtonTestID: 'open-profile', tabBarIcon: renderTabIcon('profile') }} />
  </Tab.Navigator>;
}

export function PhaseOneNavigator() {
  const session = useSession();
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(ONBOARDING_STORAGE_KEY)
      .then(val => {
        if (mounted) {
          setShowOnboarding(val !== 'true');
          setOnboardingChecked(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setShowOnboarding(false);
          setOnboardingChecked(true);
        }
      });
    return () => { mounted = false; };
  }, []);

  if (session.phase === 'loading' || session.phase === 'locked' || session.phase === 'error' || !onboardingChecked) {
    return <SessionGateScreen />;
  }
  if (session.phase === 'needsVerification') { return <VerifyEmailScreen />; }
  const ready = session.phase === 'ready';
  if (!ready && showOnboarding) {
    return <OnboardingScreen onFinish={() => setShowOnboarding(false)} />;
  }

  const customer = ready && session.profile.role === 'customer';
  const admin = ready && session.profile.role === 'admin';
  const operator = admin || (ready && session.profile.role === 'merchant');
  const driver = ready && session.profile.role === 'driver';
  const MainTabs = customer ? CustomerTabs : operator ? OperatorTabs : driver ? DriverTabs : RoleHomeScreen;
  const navKey = ready ? `${session.user.uid}:${session.profile.role}` : 'signed-out';

  const tree = <NavigationContainer ref={navigationRef}>
    <Stack.Navigator screenOptions={{
      headerTintColor: Theme.colors.primary,
      headerShadowVisible: false,
      headerStyle: { backgroundColor: palette.light },
      headerTitleStyle: { fontWeight: '800', color: palette.ink },
      headerBackButtonDisplayMode: 'minimal',
    }}>
      <Stack.Group navigationKey={navKey}>
      {ready ? <>
        <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
        <Stack.Screen name="OrderChat" component={OrderChatScreen} options={{ title: 'Tin nhắn' }} />
        <Stack.Screen name="NotificationInbox" component={NotificationInbox} options={{ title: 'Thông báo' }} />
        <Stack.Screen name="NotificationSettings" component={NotificationSettings} options={{ title: 'Cài đặt thông báo' }} />
        {driver ? <Stack.Screen name="DriverOrderDetail" component={DriverOrderDetail} options={{ title: 'Chi tiết chuyến' }} /> : null}
        {customer ? <>
          <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Tìm kiếm món' }} />
          <Stack.Screen name="FilterModal" component={FilterScreen} options={{ presentation: 'modal', title: 'Bộ lọc' }} />
          <Stack.Screen name="Restaurants" component={RestaurantsScreen} options={{ title: 'Quán đang mở' }} />
          <Stack.Screen name="PopularFoods" component={PopularFoodsScreen} options={{ title: 'Món phổ biến' }} />
          <Stack.Screen name="FlashSale" component={FlashSaleScreen} options={{ title: 'Flash Sale' }} />
          <Stack.Screen name="RecommendedFoods" component={RecommendedFoodsScreen} options={{ title: 'Gợi ý cho bạn' }} />
          <Stack.Screen name="Shop" component={ShopScreen} options={{ title: 'Thông tin quán' }} />
          <Stack.Screen name="ShopMenu" component={MenuScreen} options={{ title: 'Thực đơn' }} />
          <Stack.Screen name="MenuAssistant" component={MenuAssistant} options={{ title: 'Trợ lý chọn món' }} />
          <Stack.Screen name="Food" component={FoodScreen} options={{ title: 'Chi tiết món' }} />
          <Stack.Screen name="CustomerFavorites" component={FavoritesScreen} options={{ title: 'Yêu thích' }} />
          <Stack.Screen name="CheckoutDraft" component={CheckoutScreen} options={{ title: 'Thanh toán COD' }} />
          <Stack.Screen name="Payment" component={PaymentScreen} options={{ title: 'Phương thức thanh toán' }} />
          <Stack.Screen name="CustomerOrderSuccess" component={OrderSuccessScreen} options={{ title: 'Đã gửi đơn' }} />
          <Stack.Screen name="CustomerOrderDetail" component={OrderDetailScreen} options={{ title: 'Chi tiết đơn' }} />
          <Stack.Screen name="CustomerDeliveryTracking" component={DeliveryTrackingScreen} options={{ title: 'Vị trí giao hàng' }} />
          <Stack.Screen name="CustomerReview" component={ReviewScreen} options={{ title: 'Đánh giá' }} />
          <Stack.Screen name="CustomerAddresses" component={AddressesScreen} options={{ title: 'Sổ địa chỉ' }} />
          <Stack.Screen name="CustomerAddressForm" component={AddressFormScreen} options={{ title: 'Thông tin địa chỉ' }} />
          <Stack.Screen name="CustomerSettings" component={SettingsScreen} options={{ title: 'Cài đặt' }} />
          <Stack.Screen name="CustomerHelp" component={HelpScreen} options={{ title: 'Trợ giúp và thông tin' }} />
        </> : null}
        {operator ? <>
          <Stack.Screen name="OperationsShop" component={OperationsShop} options={{ title: 'Vận hành quán' }} />
          <Stack.Screen name="ShopSettings" component={ShopSettings} options={{ title: 'Cài đặt quán' }} />
          <Stack.Screen name="MerchantMenu" component={MerchantMenu} options={{ title: 'Thực đơn của quán' }} />
          <Stack.Screen name="MenuItemEditor" component={MenuItemEditor} options={{ title: 'Chỉnh sửa món' }} />
          <Stack.Screen name="StockEditor" component={StockEditor} options={{ title: 'Điều chỉnh tồn' }} />
          <Stack.Screen name="MerchantQueue" component={MerchantQueue} options={{ title: 'Hàng đợi đơn' }} />
          <Stack.Screen name="MerchantOrderDetail" component={MerchantOrderDetail} options={{ title: 'Xử lý đơn' }} />
          <Stack.Screen name="AssignDriver" component={AssignDriver} options={{ title: 'Phân công tài xế' }} />
          <Stack.Screen name="ShopDrivers" component={ShopDrivers} options={{ title: 'Tài xế của quán' }} />
          <Stack.Screen name="ShopReport" component={ShopReport} options={{ title: 'Báo cáo theo ngày' }} />
          <Stack.Screen name="ReviewInsights" component={ReviewInsights} options={{ title: 'Phân tích đánh giá' }} />
        </> : null}
        {admin ? <>
          <Stack.Screen name="AdminUser" component={AdminUser} options={{ title: 'Quyền tài khoản' }} />
          <Stack.Screen name="ApproveDriver" component={ApproveDriver} options={{ title: 'Duyệt tài xế' }} />
        </> : null}
        <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Chỉnh sửa hồ sơ' }} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'Bảo mật' }} />
      </> : <>
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Đăng ký' }} />
        <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: 'Khôi phục mật khẩu' }} />
      </>}
      </Stack.Group>
    </Stack.Navigator>
  </NavigationContainer>;

  return ready
    ? <NotificationProvider key={navKey} uid={session.user.uid}
      enabled={session.profile.settings?.notificationsEnabled !== false}>{tree}</NotificationProvider>
    : tree;
}
