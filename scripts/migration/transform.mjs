import {
  menuItemDocumentSchema,
  normalizeNameKey,
  orderDocumentSchema,
  shopDocumentSchema,
} from '@foodordernext/contracts';
import { paginateRecords, parseSqlTimestampUtc } from './sqlParser.mjs';

export const DEFAULT_USD_TO_VND_RATE = 25000;
export const DEFAULT_VND_ROUNDING = 1000;
export const DEFAULT_BATCH_ID = 'legacy-sql-v1';
export const DEFAULT_MERCHANT_UID = 'legacy-merchant-owner';
export const DEFAULT_SHOP_DELIVERY_FEE_VND = 15000;
export const DEFAULT_INITIAL_PORTIONS = 50;

const CATEGORY_SORT_ORDER = Object.freeze({
  burger: 1,
  pizza: 2,
  drink: 3,
  dessert: 4,
});

export function usdToVnd(usd, rate = DEFAULT_USD_TO_VND_RATE, step = DEFAULT_VND_ROUNDING) {
  if (typeof usd !== 'number' || !Number.isFinite(usd) || usd < 0) {
    throw new Error(`Invalid USD price: ${usd}`);
  }
  return Math.round((usd * rate) / step) * step;
}

function mapLegacyStatus(rawStatus) {
  const normalized = String(rawStatus ?? '').trim().toLowerCase();
  if (normalized === 'cancelled') return 'CANCELLED';
  if (normalized === 'completed') return 'COMPLETED';
  if (normalized === 'rejected') return 'REJECTED';
  return null;
}

export function extFromContentType(contentType) {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}

export function buildMigrationPlan(snapshot, options = {}) {
  const batchId = options.batchId ?? DEFAULT_BATCH_ID;
  const merchantUid = options.merchantUid ?? DEFAULT_MERCHANT_UID;
  const pageSize = options.pageSize ?? 20;
  const rate = options.usdToVndRate ?? DEFAULT_USD_TO_VND_RATE;
  const migrationNow = options.migrationNow instanceof Date ? options.migrationNow : new Date('2026-12-07T00:00:00.000Z');
  const assetExtensions = options.assetExtensions ?? {};

  const rejectedRecords = [];
  const discrepancies = [];
  const documents = {};
  const assets = [];

  const { tables } = snapshot;

  // 1. Excluded legacy users (per D54: no PII/password migration; synthetic reference for legacy orders only)
  const knownUserIds = new Set();
  for (const page of paginateRecords(tables.Users, pageSize)) {
    for (const user of page.rows) {
      knownUserIds.add(String(user.id));
    }
  }

  // Ensure designated owner merchant exists for migrated shops so Rules and API checks remain consistent
  documents[`users/${merchantUid}`] = {
    displayName: 'Đối tác Legacy FoodOrder',
    emailDisplay: null,
    phone: null,
    avatarPath: null,
    role: 'merchant',
    active: true,
    activeOrderCount: 0,
    defaultAddressId: null,
    settings: { notificationsEnabled: false },
    legacySource: 'FoodOrderingDB.MigrationOwner',
    migrationBatchId: batchId,
    createdAt: new Date(migrationNow),
    updatedAt: new Date(migrationNow),
  };

  // 2. Categories
  const categoryIds = new Set();
  let excludedCategoryAll = 0;
  for (const page of paginateRecords(tables.Categories, pageSize)) {
    for (const row of page.rows) {
      const id = String(row.id ?? '').trim();
      if (!id) {
        rejectedRecords.push({ table: 'Categories', legacyId: null, code: 'MISSING_ID' });
        continue;
      }
      if (id === 'all') {
        excludedCategoryAll += 1;
        continue;
      }
      if (categoryIds.has(id)) {
        rejectedRecords.push({ table: 'Categories', legacyId: id, code: 'DUPLICATE_ID' });
        continue;
      }
      const name = String(row.name ?? '').trim();
      const nameKey = normalizeNameKey(name);
      if (!nameKey) {
        rejectedRecords.push({ table: 'Categories', legacyId: id, code: 'INVALID_NAME' });
        continue;
      }
      categoryIds.add(id);
      documents[`categories/${id}`] = {
        name,
        nameKey,
        icon: row.icon ?? null,
        sortOrder: CATEGORY_SORT_ORDER[id] ?? 100 + categoryIds.size,
        active: true,
        legacyId: id,
        legacySource: 'FoodOrderingDB.Categories',
        migrationBatchId: batchId,
      };
    }
  }

  // 3. Restaurants -> shops/{shopId}
  const shopsById = new Map();
  for (const page of paginateRecords(tables.Restaurants, pageSize)) {
    for (const row of page.rows) {
      const id = String(row.id ?? '').trim();
      if (!id || shopsById.has(id)) {
        rejectedRecords.push({ table: 'Restaurants', legacyId: id || null, code: id ? 'DUPLICATE_ID' : 'MISSING_ID' });
        continue;
      }
      const ext = assetExtensions[`shop:${id}`] ?? 'jpg';
      const imagePath = row.image_url ? `shops/${id}/cover/legacy-${id}.${ext}` : null;
      const doc = {
        ownerUid: merchantUid,
        name: String(row.name ?? '').trim(),
        description: row.description ? String(row.description).trim() : '',
        distanceText: row.distance ? String(row.distance).trim() : null,
        addressText: `${String(row.name ?? '').trim()}${row.distance ? ` (${row.distance})` : ''}`,
        location: null,
        active: true,
        acceptingOrders: true,
        activeOrderCount: 0,
        openingHours: { label: '08:00–22:00' },
        deliveryFeeVnd: DEFAULT_SHOP_DELIVERY_FEE_VND,
        imagePath,
        legacyImageUrl: row.image_url ?? null,
        ratingSum: 0,
        ratingCount: 0,
        ratingAverage: 0,
        legacyRating: typeof row.rating === 'number' ? row.rating : null,
        legacyId: id,
        legacySource: 'FoodOrderingDB.Restaurants',
        migrationBatchId: batchId,
        createdAt: new Date(migrationNow),
        updatedAt: new Date(migrationNow),
      };
      const parsed = shopDocumentSchema.safeParse(doc);
      if (!parsed.success) {
        rejectedRecords.push({ table: 'Restaurants', legacyId: id, code: 'SCHEMA_VALIDATION_FAILED' });
        continue;
      }
      shopsById.set(id, doc);
      documents[`shops/${id}`] = doc;
      if (row.image_url) {
        assets.push({
          kind: 'shop_cover',
          recordPath: `shops/${id}`,
          shopId: id,
          foodId: null,
          legacyId: id,
          sourceUrl: row.image_url,
          storagePath: imagePath,
          ownerUid: merchantUid,
        });
      }
    }
  }

  // 4. Foods -> menuItems/{foodId}
  const foodsById = new Map();
  for (const page of paginateRecords(tables.Foods, pageSize)) {
    for (const row of page.rows) {
      const id = String(row.id ?? '').trim();
      const shopId = String(row.restaurant_id ?? '').trim();
      const categoryId = String(row.category_id ?? '').trim();
      if (!id || foodsById.has(id)) {
        rejectedRecords.push({ table: 'Foods', legacyId: id || null, code: id ? 'DUPLICATE_ID' : 'MISSING_ID' });
        continue;
      }
      if (!shopsById.has(shopId)) {
        rejectedRecords.push({ table: 'Foods', legacyId: id, code: 'ORPHAN_SHOP_REFERENCE' });
        continue;
      }
      if (!categoryIds.has(categoryId)) {
        rejectedRecords.push({ table: 'Foods', legacyId: id, code: 'ORPHAN_CATEGORY_REFERENCE' });
        continue;
      }
      const name = String(row.name ?? '').trim();
      const nameKey = normalizeNameKey(name);
      if (!nameKey) {
        rejectedRecords.push({ table: 'Foods', legacyId: id, code: 'INVALID_NAME' });
        continue;
      }
      const priceVnd = usdToVnd(Number(row.price), rate);
      const originalPriceVnd = row.original_price != null ? usdToVnd(Number(row.original_price), rate) : null;
      const ext = assetExtensions[`food:${id}`] ?? 'jpg';
      const imagePath = row.image_url ? `shops/${shopId}/menuPublished/${id}/legacy-${id}.${ext}` : null;
      const doc = {
        shopId,
        categoryId,
        name,
        nameKey,
        description: row.description ? String(row.description).trim() : '',
        priceVnd,
        originalPriceVnd,
        currency: 'VND',
        active: true,
        availablePortions: DEFAULT_INITIAL_PORTIONS,
        reservedPortions: 0,
        soldPortions: 0,
        imagePath,
        optionGroups: [],
        tags: originalPriceVnd != null && originalPriceVnd > priceVnd ? ['flash_sale'] : [],
        revision: 1,
        deliveryTimeText: row.delivery_time ? String(row.delivery_time).trim() : null,
        legacyPriceUsd: Number(row.price),
        legacyOriginalPriceUsd: row.original_price != null ? Number(row.original_price) : null,
        legacyRating: typeof row.rating === 'number' ? row.rating : null,
        legacyImageUrl: row.image_url ?? null,
        legacyId: id,
        legacySource: 'FoodOrderingDB.Foods',
        migrationBatchId: batchId,
        createdAt: new Date(migrationNow),
        updatedAt: new Date(migrationNow),
      };
      const parsed = menuItemDocumentSchema.safeParse(doc);
      if (!parsed.success) {
        rejectedRecords.push({ table: 'Foods', legacyId: id, code: 'SCHEMA_VALIDATION_FAILED' });
        continue;
      }
      foodsById.set(id, doc);
      documents[`menuItems/${id}`] = doc;
      if (row.image_url) {
        assets.push({
          kind: 'menu_image',
          recordPath: `menuItems/${id}`,
          shopId,
          foodId: id,
          legacyId: id,
          sourceUrl: row.image_url,
          storagePath: imagePath,
          ownerUid: merchantUid,
        });
      }
    }
  }

  // Group OrderDetails by order_id
  const detailsByOrderId = new Map();
  for (const page of paginateRecords(tables.OrderDetails, pageSize)) {
    for (const detail of page.rows) {
      const orderId = String(detail.order_id ?? '').trim();
      if (!orderId) {
        rejectedRecords.push({ table: 'OrderDetails', legacyId: String(detail.id ?? ''), code: 'MISSING_ORDER_ID' });
        continue;
      }
      const list = detailsByOrderId.get(orderId) ?? [];
      list.push(detail);
      detailsByOrderId.set(orderId, list);
    }
  }

  // 5. Orders + OrderDetails -> orders/{orderId} + events/legacy-import
  const orderIds = new Set();
  for (const page of paginateRecords(tables.Orders, pageSize)) {
    for (const row of page.rows) {
      const orderId = String(row.id ?? '').trim();
      const shopId = String(row.restaurant_id ?? '').trim();
      const userId = row.user_id != null ? String(row.user_id) : null;
      if (!orderId || orderIds.has(orderId)) {
        rejectedRecords.push({ table: 'Orders', legacyId: orderId || null, code: orderId ? 'DUPLICATE_ID' : 'MISSING_ID' });
        continue;
      }
      if (!shopsById.has(shopId)) {
        rejectedRecords.push({ table: 'Orders', legacyId: orderId, code: 'ORPHAN_SHOP_REFERENCE' });
        continue;
      }
      if (userId && !knownUserIds.has(userId)) {
        rejectedRecords.push({ table: 'Orders', legacyId: orderId, code: 'ORPHAN_USER_REFERENCE' });
        continue;
      }
      const status = mapLegacyStatus(row.status);
      if (!status) {
        rejectedRecords.push({ table: 'Orders', legacyId: orderId, code: 'UNMAPPED_LEGACY_STATUS' });
        continue;
      }
      const rawDetails = detailsByOrderId.get(orderId) ?? [];
      if (!rawDetails.length) {
        rejectedRecords.push({ table: 'Orders', legacyId: orderId, code: 'MISSING_ORDER_DETAILS' });
        continue;
      }
      const items = [];
      let detailValid = true;
      let rawDetailUsdSum = 0;
      for (const detail of rawDetails) {
        const foodId = String(detail.food_id ?? '').trim();
        const food = foodsById.get(foodId);
        if (!food) {
          rejectedRecords.push({ table: 'OrderDetails', legacyId: String(detail.id ?? ''), code: 'ORPHAN_FOOD_REFERENCE' });
          detailValid = false;
          break;
        }
        const qty = Number(detail.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
          rejectedRecords.push({ table: 'OrderDetails', legacyId: String(detail.id ?? ''), code: 'INVALID_QUANTITY' });
          detailValid = false;
          break;
        }
        const subTotalUsd = Number(detail.sub_total);
        rawDetailUsdSum += subTotalUsd;
        const lineTotalVnd = usdToVnd(subTotalUsd, rate);
        const unitPriceVnd = Math.round(lineTotalVnd / qty);
        items.push({
          lineId: `legacy-${detail.id}`,
          foodId,
          nameSnapshot: food.name,
          unitPriceVnd,
          quantity: qty,
          optionsSnapshot: [],
          lineTotalVnd,
          imagePathSnapshot: food.imagePath,
        });
      }
      if (!detailValid || items.length > 20) {
        if (items.length > 20) rejectedRecords.push({ table: 'Orders', legacyId: orderId, code: 'TOO_MANY_ORDER_LINES' });
        continue;
      }

      const orderDate = parseSqlTimestampUtc(row.order_date) ?? new Date(migrationNow);
      const subtotalVnd = items.reduce((sum, item) => sum + item.lineTotalVnd, 0);
      const grandTotalVnd = usdToVnd(Number(row.total_price), rate);
      const discountVnd = usdToVnd(Number(row.discount ?? 0), rate);
      let deliveryFeeVnd = usdToVnd(Number(row.delivery_fee ?? 0), rate);
      const remainderVnd = grandTotalVnd + discountVnd - subtotalVnd - deliveryFeeVnd;
      let discrepancyNote = null;
      if (remainderVnd !== 0) {
        if (remainderVnd > 0 && deliveryFeeVnd === 0) {
          deliveryFeeVnd = remainderVnd;
          discrepancyNote = `SQL Orders.total_price=${row.total_price} exceeds OrderDetails sum=${rawDetailUsdSum.toFixed(2)} by ${(Number(row.total_price) - rawDetailUsdSum).toFixed(2)} USD; mapped remainder (${remainderVnd} VND) to legacy deliveryFeeVnd.`;
          discrepancies.push({ orderId, note: discrepancyNote });
        } else {
          rejectedRecords.push({ table: 'Orders', legacyId: orderId, code: 'UNRECONCILED_TOTAL' });
          continue;
        }
      }

      const customerUid = userId ? `legacy-archived-user-${userId}` : 'legacy-archived-anonymous';
      const shop = shopsById.get(shopId);
      const doc = {
        customerUid,
        shopId,
        shopNameSnapshot: shop.name,
        driverUid: null,
        activeParticipantUids: [],
        legacyOrderId: orderId,
        status,
        statusVersion: 1,
        assignmentStatus: 'UNASSIGNED',
        assignmentVersion: 0,
        assignedAt: null,
        acceptedAssignmentAt: null,
        items,
        currency: 'VND',
        subtotalVnd,
        discountVnd,
        deliveryFeeVnd,
        grandTotalVnd,
        amountDueVnd: grandTotalVnd,
        stockReservation: 'RELEASED',
        voucherId: null,
        voucherReservation: 'NONE',
        reservationReleasedAt: new Date(orderDate),
        addressSnapshot: {
          receiverName: userId ? `Khách lưu trữ #${userId}` : 'Khách lưu trữ',
          phone: '0000000000',
          addressText: 'Địa chỉ lưu trữ kế thừa (đã ẩn)',
          location: null,
        },
        shopLocationSnapshot: null,
        note: 'Đơn lưu trữ kế thừa từ SQL Server (read-only archive).',
        paymentMethod: 'COD',
        paymentStatus: status === 'COMPLETED' ? 'COD_CONFIRMED' : 'UNPAID',
        codCollectedVnd: status === 'COMPLETED' ? grandTotalVnd : null,
        codConfirmedBy: null,
        codConfirmedAt: null,
        reviewId: null,
        isLegacyArchive: true,
        legacyPaymentMethod: row.payment_method ?? null,
        legacyTotalUsd: Number(row.total_price),
        legacyLineSubtotalUsd: Number(rawDetailUsdSum.toFixed(2)),
        legacyPriceDiscrepancyNote: discrepancyNote,
        legacyId: orderId,
        legacySource: 'FoodOrderingDB.Orders',
        migrationBatchId: batchId,
        createdAt: new Date(orderDate),
        updatedAt: new Date(orderDate),
        acceptedAt: null,
        pickedUpAt: null,
        completedAt: status === 'COMPLETED' ? new Date(orderDate) : null,
        cancelledAt: status === 'CANCELLED' ? new Date(orderDate) : null,
        rejectedAt: status === 'REJECTED' ? new Date(orderDate) : null,
      };
      const parsed = orderDocumentSchema.safeParse(doc);
      if (!parsed.success) {
        rejectedRecords.push({ table: 'Orders', legacyId: orderId, code: 'SCHEMA_VALIDATION_FAILED' });
        continue;
      }
      orderIds.add(orderId);
      documents[`orders/${orderId}`] = doc;
      documents[`orders/${orderId}/events/legacy-import`] = {
        type: 'LEGACY_MIGRATED',
        toStatus: status,
        statusVersion: 1,
        assignmentVersion: 0,
        actorUid: 'system-migration',
        actorRole: 'admin',
        note: 'Migrated from FoodOrderingDB_Backup.sql snapshot',
        legacyId: orderId,
        legacySource: 'FoodOrderingDB.Orders',
        migrationBatchId: batchId,
        createdAt: new Date(orderDate),
      };
    }
  }

  return {
    batchId,
    merchantUid,
    sourceSha256: snapshot.sourceSha256,
    sourceGeneratedAt: snapshot.generatedAt,
    usdToVndRate: rate,
    sourceCounts: {
      Users: tables.Users.length,
      Categories: tables.Categories.length,
      Restaurants: tables.Restaurants.length,
      Foods: tables.Foods.length,
      Orders: tables.Orders.length,
      OrderDetails: tables.OrderDetails.length,
    },
    excludedCounts: {
      UsersPiiExcluded: tables.Users.length,
      CategoryAllSentinelExcluded: excludedCategoryAll,
    },
    targetCounts: {
      merchantOwnerUsers: 1,
      categories: categoryIds.size,
      shops: shopsById.size,
      menuItems: foodsById.size,
      orders: orderIds.size,
      orderEvents: orderIds.size,
      totalDocuments: Object.keys(documents).length,
      storageAssets: assets.length,
    },
    documents,
    assets,
    rejectedRecords,
    discrepancies,
  };
}
