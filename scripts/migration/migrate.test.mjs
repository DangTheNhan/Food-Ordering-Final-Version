import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { paginateRecords, parseSqlSnapshot } from './sqlParser.mjs';
import { buildMigrationPlan, usdToVnd } from './transform.mjs';
import { detectImageType, runMigration } from './migrate.mjs';

const SAMPLE_SQL = `
-- FoodOrderingDB Full Database Export (Schema + Data)
-- Generated on: 2026-08-10T02:05:43.773Z
INSERT INTO dbo.[Users] ([id], [name], [email], [password_hash], [phone], [address], [role], [avatar_url], [verification_code], [code_expires_at], [is_verified]) VALUES (5, N'Hidden Name', N'hidden@example.invalid', N'$2b$10$hashvalue', N'0999999999', N'Secret street', N'user', NULL, N'123456', '2026-08-08 05:15:39.017', 1);
INSERT INTO dbo.[Categories] ([id], [name], [icon]) VALUES (N'all', N'All', N'fast-food-outline');
INSERT INTO dbo.[Categories] ([id], [name], [icon]) VALUES (N'burger', N'Burger', N'restaurant-outline');
INSERT INTO dbo.[Restaurants] ([id], [name], [rating], [distance], [image_url], [description]) VALUES (N'r1', N'McDonald''s', 4.3, N'1.2 km', N'https://example.invalid/r1.jpg', N'Flame grilled.');
INSERT INTO dbo.[Foods] ([id], [name], [description], [price], [original_price], [rating], [image_url], [category_id], [restaurant_id], [delivery_time]) VALUES (N'1', N'Phở Bò Đặc Biệt', N'Nước dùng đậm đà.', 11.99, 14.99, 4.9, N'https://example.invalid/f1.jpg', N'burger', N'r1', N'15-20 min');
INSERT INTO dbo.[Foods] ([id], [name], [description], [price], [original_price], [rating], [image_url], [category_id], [restaurant_id], [delivery_time]) VALUES (N'99', N'Orphan Dish', N'Bad ref.', 5.00, NULL, 4.0, N'https://example.invalid/orphan.jpg', N'missing-cat', N'r1', N'10 min');
INSERT INTO dbo.[Orders] ([id], [user_id], [restaurant_id], [order_date], [status], [total_price], [delivery_address], [payment_method], [delivery_fee], [discount]) VALUES (N'ORD-TEST1', 5, N'r1', '2026-08-08 16:10:32.887', N'Cancelled', 14.38, N'Secret address', N'Cash on Delivery', 0, 0);
INSERT INTO dbo.[OrderDetails] ([id], [order_id], [food_id], [quantity], [sub_total]) VALUES (15, N'ORD-TEST1', N'1', 1, 11.99);
`;

test('parseSqlSnapshot strips user PII/hashes and parses escaped quotes and Unicode', () => {
  const snap = parseSqlSnapshot(SAMPLE_SQL);
  assert.equal(snap.generatedAt, '2026-08-10T02:05:43.773Z');
  assert.equal(snap.tables.Users.length, 1);
  assert.deepEqual(Object.keys(snap.tables.Users[0]), ['id', 'role', 'isVerified']);
  assert.equal(snap.tables.Restaurants[0].name, "McDonald's");
  assert.equal(snap.tables.Foods[0].name, 'Phở Bò Đặc Biệt');
  assert.equal(snap.tables.Orders[0].delivery_address, null);

  const pages = [...paginateRecords(snap.tables.Foods, 1)];
  assert.equal(pages.length, 2);
});

test('buildMigrationPlan enforces contracts, VND rounding, orphan rejection and order reconciliation', () => {
  const snap = parseSqlSnapshot(SAMPLE_SQL);
  const plan = buildMigrationPlan(snap);

  assert.equal(usdToVnd(11.99), 300000);
  assert.equal(usdToVnd(14.99), 375000);
  assert.equal(plan.excludedCounts.CategoryAllSentinelExcluded, 1);
  assert.equal(plan.targetCounts.categories, 1);
  assert.equal(plan.targetCounts.shops, 1);
  assert.equal(plan.targetCounts.menuItems, 1);
  assert.equal(plan.targetCounts.orders, 1);
  assert.equal(plan.rejectedRecords.length, 1);
  assert.equal(plan.rejectedRecords[0].code, 'ORPHAN_CATEGORY_REFERENCE');

  const food = plan.documents['menuItems/1'];
  assert.equal(food.nameKey, 'pho bo dac biet');
  assert.equal(food.priceVnd, 300000);
  assert.equal(food.originalPriceVnd, 375000);
  assert.deepEqual(food.tags, ['flash_sale']);
  assert.equal(food.imagePath, 'shops/r1/menuPublished/1/legacy-1.jpg');

  const order = plan.documents['orders/ORD-TEST1'];
  assert.equal(order.status, 'CANCELLED');
  assert.equal(order.customerUid, 'legacy-archived-user-5');
  assert.equal(order.subtotalVnd, 300000);
  assert.equal(order.deliveryFeeVnd, 60000);
  assert.equal(order.grandTotalVnd, 360000);
  assert.equal(plan.discrepancies.length, 1);
});

test('detectImageType validates JPEG, PNG and WEBP magic bytes', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(8)]);
  const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP');
  assert.equal(detectImageType(jpeg), 'image/jpeg');
  assert.equal(detectImageType(png), 'image/png');
  assert.equal(detectImageType(webp), 'image/webp');
  assert.equal(detectImageType(Buffer.from('not-an-image-at-all')), null);
});

test('runMigration dry-run succeeds with zero writes, redacts PII, and validates backup snapshot if present', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mig-test-'));
  try {
    const samplePath = join(dir, 'sample.sql');
    await writeFile(samplePath, SAMPLE_SQL, 'utf8');
    const sampleManifest = join(dir, 'sample-dry-run.json');
    const sampleResult = await runMigration({
      sourcePath: samplePath,
      dryRun: true,
      skipMedia: true,
      manifestOut: sampleManifest,
    });
    assert.equal(sampleResult.mode, 'DRY_RUN');
    assert.equal(sampleResult.writes, 0);
    assert.equal(sampleResult.rejectedRecords.length, 1);
    assert.equal(JSON.stringify(sampleResult).includes('hidden@example.invalid'), false);
    assert.equal(JSON.stringify(sampleResult).includes('$2b$10$'), false);
    assert.equal(JSON.stringify(sampleResult).includes('Secret address'), false);

    const realBackup = resolve('work/legacy-foodOrder_Mobile/FoodOrderingDB_Backup.sql');
    const hasRealBackup = await access(realBackup).then(() => true, () => false);
    if (hasRealBackup) {
      const result = await runMigration({
        sourcePath: realBackup,
        dryRun: true,
        skipMedia: true,
        manifestOut: join(dir, 'real-dry-run.json'),
      });
      assert.equal(result.mode, 'DRY_RUN');
      assert.equal(result.writes, 0);
      assert.deepEqual(result.sourceCounts, {
        Users: 3, Categories: 5, Restaurants: 7, Foods: 26, Orders: 1, OrderDetails: 1,
      });
      assert.equal(result.targetCounts.categories, 4);
      assert.equal(result.targetCounts.shops, 7);
      assert.equal(result.targetCounts.menuItems, 26);
      assert.equal(result.targetCounts.orders, 1);
      assert.equal(result.rejectedRecords.length, 0);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
