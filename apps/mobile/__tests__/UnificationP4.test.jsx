/* eslint-env jest */
import React from 'react';
import { act, create } from 'react-test-renderer';
import { formatVnd, PriceTag } from '../src/common/atoms/PriceTag';
import { CheckoutScreen } from '../src/screens/P03/CheckoutScreen';
import { OrderHistoryScreen } from '../src/screens/P03/OrderScreens';
import { customerData, imageUrl } from '../src/services/customerData';
import { orderData } from '../src/services/orderData';
import { realtimeData } from '../src/services/realtimeData';

jest.mock('@react-native-firebase/firestore', () => ({}));
jest.mock('@react-navigation/native', () => {
  const ReactMod = require('react');
  return {
    useIsFocused: () => true,
    useFocusEffect: cb => ReactMod.useEffect(cb, [cb]),
  };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('react-native-vector-icons/Ionicons', () => 'Ionicons');
jest.mock('../src/firebase/runtime', () => ({
  getFirebaseRuntime: () => ({
    config: { apiBaseUrl: 'http://127.0.0.1:5000/api/v1', environment: 'emulator', emulatorHost: '127.0.0.1' },
    app: { options: { storageBucket: 'demo-foodordernext.appspot.com' } },
    auth: { currentUser: { uid: 'cust-1' } },
  }),
}));
jest.mock('../src/api/axiosClient', () => ({}));
jest.mock('../src/auth/SessionContext', () => ({
  useSession: () => ({ user: { uid: 'cust-1' } }),
}));
jest.mock('../src/services/customerData', () => {
  const actual = jest.requireActual('../src/services/customerData');
  return {
    ...actual,
    customerData: {
      cart: jest.fn(),
      addresses: jest.fn(),
      mutate: jest.fn(),
    },
  };
});
jest.mock('../src/services/orderData', () => {
  const actual = jest.requireActual('../src/services/orderData');
  return {
    ...actual,
    orderData: {
      quote: jest.fn(),
      place: jest.fn(),
    },
  };
});
jest.mock('../src/services/realtimeData', () => ({
  realtimeData: {
    listenOrders: jest.fn(),
    olderOrders: jest.fn(),
  },
}));

const pressById = (tree, id) => act(async () => {
  const node = tree.root.findAllByProps({ testID: id }).find(n => typeof n.props.onPress === 'function');
  if (!node) throw new Error(`Missing pressable ${id}`);
  node.props.onPress();
});

let tree;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
});
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
  tree = undefined;
});

test('formatVnd and PriceTag render VND integers and Flash Sale strikethrough', () => {
  expect(formatVnd(300000)).toMatch(/300\.000\s*đ|300,000\s*đ/);
  act(() => {
    tree = create(<PriceTag priceVnd={300000} originalPriceVnd={375000} />);
  });
  const texts = tree.root.findAllByType('Text').map(n => [].concat(n.props.children).join(''));
  expect(texts.some(t => t.includes('375'))).toBe(true);
  expect(texts.some(t => t.includes('300'))).toBe(true);
});

test('imageUrl resolves both migrated food images and shop cover images via Express', () => {
  expect(imageUrl('shops/r1/menuPublished/1/legacy-1.jpg')).toBe(
    'http://127.0.0.1:5000/api/v1/menu-items/1/image?v=legacy-1.jpg',
  );
  expect(imageUrl('shops/r1/cover/legacy-r1.jpg')).toBe(
    'http://127.0.0.1:5000/api/v1/shops/r1/image?v=legacy-r1.jpg',
  );
});

test('CheckoutScreen enforces D55: Card and E-Wallet stay Demo-only while COD submits real order', async () => {
  customerData.cart.mockResolvedValue({
    shopId: 'r1',
    version: 3,
    items: [{ foodId: '1', quantity: 1, optionIds: [] }],
  });
  customerData.addresses.mockResolvedValue({
    defaultId: 'addr1',
    rows: [{ id: 'addr1', label: 'Nhà', receiverName: 'An', phone: '0901234567', addressText: '123 Đường A' }],
  });
  orderData.quote.mockResolvedValue({
    shopName: 'Burger King',
    items: [{ lineId: '1-plain', quantity: 1, nameSnapshot: 'Classic Cheeseburger', lineTotalVnd: 150000 }],
    subtotalVnd: 150000,
    discountVnd: 0,
    deliveryFeeVnd: 15000,
    grandTotalVnd: 165000,
    quoteKey: 'a'.repeat(64),
    address: { receiverName: 'An', addressText: '123 Đường A' },
  });
  orderData.place.mockResolvedValue({
    orderId: 'ord-real-1',
    status: 'PENDING',
    amountDueVnd: 165000,
  });

  const navigation = { navigate: jest.fn(), replace: jest.fn() };
  await act(async () => {
    tree = create(<CheckoutScreen navigation={navigation} />);
  });

  await pressById(tree, 'quote-order');
  expect(orderData.quote).toHaveBeenCalledTimes(1);

  await pressById(tree, 'payment-method-card');
  const confirmDisabledOnCard = tree.root.findAllByProps({ testID: 'confirm-order' })
    .find(n => n.props.disabled !== undefined)?.props.disabled;
  expect(confirmDisabledOnCard).toBe(true);
  expect(orderData.place).not.toHaveBeenCalled();

  await pressById(tree, 'payment-method-ewallet');
  const confirmDisabledOnWallet = tree.root.findAllByProps({ testID: 'confirm-order' })
    .find(n => n.props.disabled !== undefined)?.props.disabled;
  expect(confirmDisabledOnWallet).toBe(true);
  expect(orderData.place).not.toHaveBeenCalled();

  await pressById(tree, 'payment-method-cod');
  await pressById(tree, 'confirm-order');
  expect(orderData.place).toHaveBeenCalledTimes(1);
  expect(navigation.replace).toHaveBeenCalledWith('CustomerOrderSuccess', {
    receipt: { orderId: 'ord-real-1', status: 'PENDING', amountDueVnd: 165000 },
    deliveryAddress: '123 Đường A',
  });
});

test('OrderHistoryScreen renders live rows from useLiveFeed without crashing', async () => {
  realtimeData.listenOrders.mockImplementation((_scope, _size, next) => {
    next({
      rows: [{
        id: 'ord-hist-1',
        shopNameSnapshot: 'Burger King',
        status: 'COMPLETED',
        grandTotalVnd: 165000,
        createdAt: { toDate: () => new Date('2026-12-07T07:00:00Z') },
      }],
      cursor: null,
    });
    return jest.fn();
  });
  const navigation = { navigate: jest.fn() };
  let tree;
  await act(async () => {
    tree = create(<OrderHistoryScreen navigation={navigation} />);
  });
  const card = tree.root.findByProps({ testID: 'order-ord-hist-1' });
  expect(card).toBeTruthy();
  await pressById(tree, 'order-ord-hist-1');
  expect(navigation.navigate).toHaveBeenCalledWith('CustomerOrderDetail', { orderId: 'ord-hist-1' });
});
