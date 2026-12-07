import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from '@foodordernext/contracts';
import { assertLocalEmulators } from '../seed/emulator-guard.mjs';
import { fingerprint } from '../seed/index.mjs';
import { parseSqlSnapshot } from './sqlParser.mjs';
import { buildMigrationPlan, DEFAULT_BATCH_ID, DEFAULT_MERCHANT_UID, extFromContentType } from './transform.mjs';

const DEFAULT_SQL_SOURCE = 'work/legacy-foodOrder_Mobile/FoodOrderingDB_Backup.sql';
const FIRESTORE_BATCH_LIMIT = 400;

export function detectImageType(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12) return null;
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function fetchAssetBuffer(url, fetchImpl) {
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching media`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(`Media byte size out of bounds: ${bytes.length}`);
  }
  const detectedType = detectImageType(bytes);
  if (!detectedType || !IMAGE_CONTENT_TYPES.includes(detectedType)) {
    throw new Error('Unsupported or invalid image magic bytes');
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return { bytes, contentType: detectedType, size: bytes.length, sha256 };
}

async function loadCheckpoint(checkpointPath) {
  if (!checkpointPath) return null;
  try {
    return JSON.parse(await readFile(checkpointPath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function saveCheckpoint(checkpointPath, state) {
  if (!checkpointPath) return;
  await mkdir(dirname(checkpointPath), { recursive: true });
  await writeFile(checkpointPath, JSON.stringify(state, null, 2), 'utf8');
}

export async function reconcileMigration({ db, bucket, plan, assetManifests }) {
  const errors = [];
  const docPaths = Object.keys(plan.documents).sort();
  const actualCounts = { categories: 0, shops: 0, menuItems: 0, orders: 0, orderEvents: 0, users: 0 };

  for (let i = 0; i < docPaths.length; i += 200) {
    const slice = docPaths.slice(i, i + 200);
    const snaps = await db.getAll(...slice.map(p => db.doc(p)));
    for (const snap of snaps) {
      if (!snap.exists) {
        errors.push({ type: 'MISSING_DOCUMENT', path: snap.ref.path });
        continue;
      }
      const p = snap.ref.path;
      if (p.startsWith('categories/')) actualCounts.categories += 1;
      else if (p.startsWith('shops/')) actualCounts.shops += 1;
      else if (p.startsWith('menuItems/')) actualCounts.menuItems += 1;
      else if (/^orders\/[^/]+$/.test(p)) actualCounts.orders += 1;
      else if (/^orders\/[^/]+\/events\/[^/]+$/.test(p)) actualCounts.orderEvents += 1;
      else if (p.startsWith('users/')) actualCounts.users += 1;
    }
  }

  // Verify foreign references directly from persisted Firestore records
  const shopDocs = new Map();
  for (const path of docPaths.filter(p => p.startsWith('shops/'))) {
    const snap = await db.doc(path).get();
    if (snap.exists) shopDocs.set(snap.id, snap.data());
  }
  const catIds = new Set();
  for (const path of docPaths.filter(p => p.startsWith('categories/'))) {
    const snap = await db.doc(path).get();
    if (snap.exists) catIds.add(snap.id);
  }
  const foodDocs = new Map();
  for (const path of docPaths.filter(p => p.startsWith('menuItems/'))) {
    const snap = await db.doc(path).get();
    if (!snap.exists) continue;
    const data = snap.data();
    foodDocs.set(snap.id, data);
    if (!shopDocs.has(data.shopId)) errors.push({ type: 'BROKEN_REF_FOOD_SHOP', path });
    if (!catIds.has(data.categoryId)) errors.push({ type: 'BROKEN_REF_FOOD_CATEGORY', path });
  }
  for (const path of docPaths.filter(p => /^orders\/[^/]+$/.test(p))) {
    const snap = await db.doc(path).get();
    if (!snap.exists) continue;
    const data = snap.data();
    if (!shopDocs.has(data.shopId)) errors.push({ type: 'BROKEN_REF_ORDER_SHOP', path });
    for (const item of data.items ?? []) {
      if (!foodDocs.has(item.foodId)) errors.push({ type: 'BROKEN_REF_ORDER_FOOD', path, foodId: item.foodId });
    }
  }

  // Verify Storage objects (download + checksum + size)
  const verifiedAssets = [];
  if (bucket && Array.isArray(assetManifests)) {
    for (const asset of assetManifests) {
      try {
        const file = bucket.file(asset.storagePath);
        const [meta] = await file.getMetadata();
        const [downloaded] = await file.download();
        const sha256 = createHash('sha256').update(downloaded).digest('hex');
        if (sha256 !== asset.sha256 || downloaded.length !== asset.size) {
          errors.push({ type: 'ASSET_CHECKSUM_MISMATCH', storagePath: asset.storagePath });
        } else {
          verifiedAssets.push({
            storagePath: asset.storagePath,
            contentType: meta.contentType,
            size: downloaded.length,
            sha256,
            status: 'VERIFIED',
          });
        }
      } catch (error) {
        errors.push({ type: 'ASSET_MISSING_OR_UNREADABLE', storagePath: asset.storagePath, message: error.message });
      }
    }
  }

  return {
    ok: errors.length === 0,
    actualCounts,
    expectedCounts: {
      categories: plan.targetCounts.categories,
      shops: plan.targetCounts.shops,
      menuItems: plan.targetCounts.menuItems,
      orders: plan.targetCounts.orders,
      orderEvents: plan.targetCounts.orderEvents,
      users: plan.targetCounts.merchantOwnerUsers,
    },
    verifiedAssetCount: verifiedAssets.length,
    verifiedAssets,
    errors,
  };
}

function assertSafeEmulatorTarget(env) {
  if (env.FOODORDER_EMULATOR_ISOLATED === '1' && env.RUN_EMULATOR_TESTS === '1') {
    if (env.GOOGLE_APPLICATION_CREDENTIALS) throw new Error('Unset GOOGLE_APPLICATION_CREDENTIALS for emulator migration');
    for (const key of ['GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT', 'FIREBASE_PROJECT_ID']) {
      if (env[key] && env[key] !== 'demo-foodordernext') throw new Error(`Conflicting project env ${key}`);
    }
    for (const key of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST']) {
      if (!/^(127\.0\.0\.1|localhost):[1-9]\d{0,4}$/.test(env[key] ?? '')) {
        throw new Error(`${key} must point to a local emulator host:port`);
      }
    }
    return;
  }
  assertLocalEmulators(env);
}

export async function runMigration(options = {}) {
  const sourcePath = resolve(options.sourcePath ?? DEFAULT_SQL_SOURCE);
  const mode = options.apply ? 'APPLY' : 'DRY_RUN';
  const batchId = options.batchId ?? DEFAULT_BATCH_ID;
  const merchantUid = options.merchantUid ?? DEFAULT_MERCHANT_UID;
  const pageSize = options.pageSize ?? 20;
  const skipMedia = Boolean(options.skipMedia);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const env = options.env ?? process.env;

  if (mode === 'APPLY' && !options.allowCloud) {
    assertSafeEmulatorTarget(env);
  }

  const info = await stat(sourcePath);
  if (info.size > 16 * 1024 * 1024) {
    throw new Error('SQL snapshot exceeds 16 MiB safety limit');
  }
  const sqlText = await readFile(sourcePath, 'utf8');
  const snapshot = parseSqlSnapshot(sqlText);
  const plan = buildMigrationPlan(snapshot, { batchId, merchantUid, pageSize });

  const downloadedAssets = [];
  const assetFailures = [];
  const assetCacheByUrl = new Map();

  if (!skipMedia) {
    for (const asset of plan.assets) {
      try {
        let fetched = assetCacheByUrl.get(asset.sourceUrl);
        if (!fetched) {
          fetched = await fetchAssetBuffer(asset.sourceUrl, fetchImpl);
          assetCacheByUrl.set(asset.sourceUrl, fetched);
        }
        const ext = extFromContentType(fetched.contentType);
        const adjustedPath = asset.storagePath.replace(/\.[a-z0-9]+$/i, `.${ext}`);
        asset.storagePath = adjustedPath;
        const doc = plan.documents[asset.recordPath];
        if (doc) doc.imagePath = adjustedPath;
        if (asset.foodId && plan.documents['orders/ORD-20E359AC']) {
          for (const line of plan.documents['orders/ORD-20E359AC'].items) {
            if (line.foodId === asset.foodId) line.imagePathSnapshot = adjustedPath;
          }
        }
        downloadedAssets.push({ ...asset, ...fetched });
      } catch (error) {
        assetFailures.push({ storagePath: asset.storagePath, sourceUrl: asset.sourceUrl, message: error.message });
      }
    }
  }

  const docPaths = Object.keys(plan.documents).sort();
  const documentFingerprints = Object.fromEntries(docPaths.map(p => [p, fingerprint(plan.documents[p])]));

  if (mode === 'DRY_RUN') {
    const report = {
      mode: 'DRY_RUN',
      writes: 0,
      batchId: plan.batchId,
      sourcePath,
      sourceSha256: plan.sourceSha256,
      sourceGeneratedAt: plan.sourceGeneratedAt,
      usdToVndRate: plan.usdToVndRate,
      sourceCounts: plan.sourceCounts,
      excludedCounts: plan.excludedCounts,
      targetCounts: plan.targetCounts,
      rejectedRecords: plan.rejectedRecords,
      discrepancies: plan.discrepancies,
      mediaChecked: !skipMedia,
      mediaVerifiedCount: downloadedAssets.length,
      mediaFailures: assetFailures,
      manifestHash: fingerprint({ documentFingerprints, assets: downloadedAssets.map(a => ({ path: a.storagePath, sha256: a.sha256 })) }),
    };
    if (options.manifestOut) {
      await mkdir(dirname(options.manifestOut), { recursive: true });
      await writeFile(options.manifestOut, JSON.stringify(report, null, 2), 'utf8');
    }
    return report;
  }

  if (!skipMedia && assetFailures.length > 0) {
    throw new Error(`Aborting apply: ${assetFailures.length} media assets failed verification`);
  }

  const { initializeApp, deleteApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const { getStorage } = await import('firebase-admin/storage');

  const projectId = env.FIREBASE_PROJECT_ID || 'demo-foodordernext';
  const bucketName = env.FIREBASE_STORAGE_BUCKET || `${projectId}.appspot.com`;
  const app = initializeApp({ projectId, storageBucket: bucketName }, `migrate-${Date.now()}`);

  try {
    const db = getFirestore(app);
    const bucket = getStorage(app).bucket(bucketName);

    const checkpoint = (await loadCheckpoint(options.checkpointPath)) ?? {
      batchId,
      sourceSha256: plan.sourceSha256,
      completedAssets: [],
      completedDocs: [],
    };
    const doneAssets = new Set(checkpoint.completedAssets);
    const doneDocs = new Set(checkpoint.completedDocs);

    let uploadedAssets = 0;
    let skippedAssets = 0;
    for (const asset of downloadedAssets) {
      const file = bucket.file(asset.storagePath);
      if (doneAssets.has(asset.storagePath)) {
        skippedAssets += 1;
        continue;
      }
      const [exists] = await file.exists();
      if (exists) {
        const [meta] = await file.getMetadata();
        if (meta.metadata?.sha256 === asset.sha256 && Number(meta.size) === asset.size) {
          doneAssets.add(asset.storagePath);
          skippedAssets += 1;
          continue;
        }
      }
      const customMetadata = {
        ownerUid: asset.ownerUid,
        state: 'published',
        legacySourceUrl: asset.sourceUrl,
        sha256: asset.sha256,
        migrationBatchId: batchId,
        ...(asset.foodId ? { foodId: asset.foodId } : { shopId: asset.shopId }),
      };
      await file.save(asset.bytes, {
        resumable: false,
        metadata: {
          contentType: asset.contentType,
          metadata: customMetadata,
        },
      });
      doneAssets.add(asset.storagePath);
      uploadedAssets += 1;
      await saveCheckpoint(options.checkpointPath, {
        ...checkpoint,
        completedAssets: [...doneAssets],
        completedDocs: [...doneDocs],
      });
    }

    let createdDocs = 0;
    let skippedDocs = 0;
    for (let i = 0; i < docPaths.length; i += FIRESTORE_BATCH_LIMIT) {
      const chunk = docPaths.slice(i, i + FIRESTORE_BATCH_LIMIT);
      const pending = chunk.filter(p => !doneDocs.has(p));
      if (!pending.length) {
        skippedDocs += chunk.length;
        continue;
      }
      const existingSnaps = await db.getAll(...pending.map(p => db.doc(p)));
      const batch = db.batch();
      let writesInBatch = 0;
      for (const snap of existingSnaps) {
        const docPath = snap.ref.path;
        if (snap.exists) {
          skippedDocs += 1;
          doneDocs.add(docPath);
          continue;
        }
        batch.create(snap.ref, plan.documents[docPath]);
        writesInBatch += 1;
        createdDocs += 1;
        doneDocs.add(docPath);
      }
      skippedDocs += chunk.length - pending.length;
      if (writesInBatch > 0) {
        await batch.commit();
      }
      await saveCheckpoint(options.checkpointPath, {
        ...checkpoint,
        completedAssets: [...doneAssets],
        completedDocs: [...doneDocs],
      });
    }

    const manifestRef = db.doc(`migrationManifests/${batchId}`);
    const manifestSnap = await manifestRef.get();
    const manifestPayload = {
      batchId,
      sourceSha256: plan.sourceSha256,
      sourceGeneratedAt: plan.sourceGeneratedAt,
      usdToVndRate: plan.usdToVndRate,
      sourceCounts: plan.sourceCounts,
      excludedCounts: plan.excludedCounts,
      targetCounts: plan.targetCounts,
      documentFingerprints,
      assets: downloadedAssets.map(a => ({
        storagePath: a.storagePath,
        contentType: a.contentType,
        size: a.size,
        sha256: a.sha256,
      })),
      rejectedRecords: plan.rejectedRecords,
      discrepancies: plan.discrepancies,
      updatedAt: new Date(),
    };
    if (!manifestSnap.exists) {
      await manifestRef.create({ ...manifestPayload, createdAt: new Date() });
    } else if (manifestSnap.data()?.sourceSha256 !== plan.sourceSha256) {
      throw new Error(`Migration batch ${batchId} already exists with different sourceSha256`);
    }

    const reconciliation = await reconcileMigration({ db, bucket, plan, assetManifests: downloadedAssets });
    const result = {
      mode: 'APPLY',
      projectId,
      bucketName,
      batchId,
      sourceSha256: plan.sourceSha256,
      createdDocs,
      skippedDocs,
      uploadedAssets,
      skippedAssets,
      rejectedRecords: plan.rejectedRecords,
      discrepancies: plan.discrepancies,
      reconciliation,
      manifestHash: fingerprint(manifestPayload.documentFingerprints),
    };
    if (options.manifestOut) {
      await mkdir(dirname(options.manifestOut), { recursive: true });
      await writeFile(options.manifestOut, JSON.stringify(result, null, 2), 'utf8');
    }
    return result;
  } finally {
    await deleteApp(app);
  }
}

function parseCliArgs(args) {
  const opts = { dryRun: false, apply: false, skipMedia: false };
  for (const arg of args) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--apply') opts.apply = true;
    else if (arg === '--skip-media') opts.skipMedia = true;
    else if (arg.startsWith('--source=')) opts.sourcePath = arg.slice('--source='.length);
    else if (arg.startsWith('--batch-id=')) opts.batchId = arg.slice('--batch-id='.length);
    else if (arg.startsWith('--page-size=')) opts.pageSize = Number(arg.slice('--page-size='.length));
    else if (arg.startsWith('--checkpoint=')) opts.checkpointPath = arg.slice('--checkpoint='.length);
    else if (arg.startsWith('--manifest-out=')) opts.manifestOut = arg.slice('--manifest-out='.length);
    else if (arg.startsWith('--merchant-uid=')) opts.merchantUid = arg.slice('--merchant-uid='.length);
    else throw new Error(`Unsupported argument: ${arg}`);
  }
  if (opts.dryRun && opts.apply) throw new Error('Choose either --dry-run or --apply');
  if (!opts.dryRun && !opts.apply) opts.dryRun = true;
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cliOptions = parseCliArgs(process.argv.slice(2));
  runMigration(cliOptions)
    .then(result => {
      console.log(JSON.stringify(result, null, 2));
      if (result.reconciliation && !result.reconciliation.ok) process.exitCode = 2;
    })
    .catch(error => {
      console.error(`Migration failed: ${error.message}`);
      process.exitCode = 1;
    });
}
