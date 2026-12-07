import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deleteApp, initializeApp } from 'firebase/app';
import { collection, doc, getDoc, getDocs, getFirestore, limit, orderBy, query, setLogLevel, where } from 'firebase/firestore/lite';
import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from '@foodordernext/contracts';
import { fingerprint } from '../seed/index.mjs';
import { detectImageType } from './migrate.mjs';
import { parseSqlSnapshot } from './sqlParser.mjs';
import { buildMigrationPlan, DEFAULT_BATCH_ID, DEFAULT_MERCHANT_UID, extFromContentType } from './transform.mjs';

const PROJECT_ID = 'foodordernext-staging';
const DEFAULT_SQL_SOURCE = 'work/legacy-foodOrder_Mobile/FoodOrderingDB_Backup.sql';
const RELEASE_GOOGLE_SERVICES = 'apps/mobile/android/app/src/release/google-services.json';
const EMULATOR_VARS = [
  'FIREBASE_AUTH_EMULATOR_HOST',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_STORAGE_EMULATOR_HOST',
  'STORAGE_EMULATOR_HOST',
];

function firestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(firestoreValue) } };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  assert.equal(typeof value, 'object');
  return { mapValue: { fields: firestoreFields(value) } };
}

function firestoreFields(record) {
  return Object.fromEntries(
    Object.entries(record)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, firestoreValue(value)]),
  );
}

async function verifyMediaAssets(assets) {
  const cache = new Map();
  const verified = [];
  const failures = [];
  for (const asset of assets) {
    try {
      let fetched = cache.get(asset.sourceUrl);
      if (!fetched) {
        const res = await fetch(asset.sourceUrl, { signal: AbortSignal.timeout(20_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bytes = Buffer.from(await res.arrayBuffer());
        if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
          throw new Error(`Invalid byte length: ${bytes.length}`);
        }
        const contentType = detectImageType(bytes);
        if (!contentType || !IMAGE_CONTENT_TYPES.includes(contentType)) {
          throw new Error('Invalid image magic bytes');
        }
        const sha256 = createHash('sha256').update(bytes).digest('hex');
        fetched = { bytes, contentType, size: bytes.length, sha256 };
        cache.set(asset.sourceUrl, fetched);
      }
      const ext = extFromContentType(fetched.contentType);
      const storagePath = asset.storagePath.replace(/\.[a-z0-9]+$/i, `.${ext}`);
      verified.push({
        ...asset,
        storagePath,
        contentType: fetched.contentType,
        size: fetched.size,
        sha256: fetched.sha256,
        bytes: fetched.bytes,
      });
    } catch (error) {
      failures.push({ recordPath: asset.recordPath, reason: error.message });
    }
  }
  return { verified, failures };
}

async function verifyClientQueriesOnStaging() {
  setLogLevel('silent');
  const gs = JSON.parse(await readFile(resolve(RELEASE_GOOGLE_SERVICES), 'utf8'));
  assert.equal(gs.project_info?.project_id, PROJECT_ID);
  const client = gs.client.find(c => c.client_info?.android_client_info?.package_name === 'com.foodordernext.app');
  const apiKey = client?.api_key?.[0]?.current_key;
  const appId = client?.client_info?.mobilesdk_app_id;
  assert(apiKey && appId, 'Missing release Android Firebase config');

  const app = initializeApp({ apiKey, appId, projectId: PROJECT_ID }, `p6-verify-${Date.now()}`);
  try {
    const db = getFirestore(app);
    const catsSnap = await getDocs(
      query(collection(db, 'categories'), where('active', '==', true), orderBy('sortOrder'), limit(50)),
    );
    const shopsSnap = await getDocs(
      query(collection(db, 'shops'), where('active', '==', true), orderBy('name'), limit(50)),
    );
    const r1MenuSnap = await getDocs(
      query(collection(db, 'menuItems'), where('shopId', '==', 'r1'), where('active', '==', true), limit(50)),
    );
    const r2MenuSnap = await getDocs(
      query(collection(db, 'menuItems'), where('shopId', '==', 'r2'), where('active', '==', true), limit(50)),
    );

    let unauthLegacyOrderDenied = false;
    try {
      await getDoc(doc(db, 'orders', 'ORD-20E359AC'));
    } catch (error) {
      unauthLegacyOrderDenied = error?.code === 'permission-denied';
    }

    const categoryIds = catsSnap.docs.map(d => d.id);
    const shopIds = shopsSnap.docs.map(d => d.id);
    const r1Foods = r1MenuSnap.docs.map(d => ({
      id: d.id,
      name: d.data().name,
      priceVnd: d.data().priceVnd,
      hasLegacyImageUrl: typeof d.data().legacyImageUrl === 'string' && d.data().legacyImageUrl.startsWith('https://'),
    }));

    return {
      totalActiveCategories: categoryIds.length,
      migratedCategoriesPresent: ['burger', 'pizza', 'drink', 'dessert'].every(id => categoryIds.includes(id)),
      totalActiveShops: shopIds.length,
      migratedShopsPresent: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'].every(id => shopIds.includes(id)),
      r1MenuCount: r1Foods.length,
      r1MenuSample: r1Foods,
      r2MenuCount: r2MenuSnap.size,
      unauthLegacyOrderDenied,
    };
  } finally {
    await deleteApp(app);
  }
}

export async function runStagingMigration(options = {}) {
  for (const key of EMULATOR_VARS) {
    if (process.env[key]) {
      throw new Error(`Refusing staging migration while emulator variable ${key} is set.`);
    }
  }
  const apply = Boolean(options.apply);
  const batchId = options.batchId ?? DEFAULT_BATCH_ID;
  const sourcePath = resolve(options.sourcePath ?? DEFAULT_SQL_SOURCE);
  const outPath = resolve(options.outPath ?? 'artifacts/evidence/unification/P6-staging-migration.json');

  const info = await stat(sourcePath);
  if (info.size > 16 * 1024 * 1024) throw new Error('SQL snapshot exceeds 16 MiB safety limit');
  const sqlText = await readFile(sourcePath, 'utf8');
  const snapshot = parseSqlSnapshot(sqlText);
  const plan = buildMigrationPlan(snapshot, { batchId, merchantUid: DEFAULT_MERCHANT_UID });
  assert.equal(plan.rejectedRecords.length, 0, 'Refusing staging apply with rejected records');

  const { verified, failures } = await verifyMediaAssets(plan.assets);
  assert.equal(failures.length, 0, `Media verification failed for ${failures.length} assets`);

  const require = createRequire(import.meta.url);
  const { getProjectDefaultAccount } = require('firebase-tools/lib/auth.js');
  const { requireAuth } = require('firebase-tools/lib/requireAuth.js');
  const { Client } = require('firebase-tools/lib/apiv2.js');

  const account = getProjectDefaultAccount(resolve('.'));
  assert(account, 'Firebase CLI login is required for staging migration');
  await requireAuth({ ...account, project: PROJECT_ID, nonInteractive: true });

  const fsClient = new Client({ urlPrefix: 'https://firestore.googleapis.com' });
  const gcsClient = new Client({ urlPrefix: 'https://storage.googleapis.com' });
  const parent = `projects/${PROJECT_ID}/databases/(default)/documents`;

  // Detect whether Firebase Storage bucket exists on staging (Blaze vs Spark free plan)
  const gcsList = await gcsClient.get(`/storage/v1/b?project=${PROJECT_ID}`, { resolveOnHTTPError: true });
  const buckets = (gcsList.body?.items ?? []).map(b => b.name);
  const activeBucket = buckets.find(b => b === `${PROJECT_ID}.firebasestorage.app`)
    ?? buckets.find(b => b === `${PROJECT_ID}.appspot.com`)
    ?? buckets[0]
    ?? null;
  const storageMode = activeBucket ? 'CLOUD_STORAGE_BUCKET' : 'SPARK_VERIFIED_HTTPS_FALLBACK';

  // Adjust imagePath honestly: null on Spark (no Storage bucket -> client uses verified HTTPS legacyImageUrl)
  const docsToWrite = {};
  for (const [docPath, data] of Object.entries(plan.documents)) {
    const cloned = { ...data };
    if (!activeBucket && (docPath.startsWith('shops/') || docPath.startsWith('menuItems/'))) {
      cloned.imagePath = null;
    } else if (activeBucket) {
      const matched = verified.find(a => a.recordPath === docPath);
      if (matched) cloned.imagePath = matched.storagePath;
    }
    docsToWrite[docPath] = cloned;
  }

  const docPaths = Object.keys(docsToWrite).sort();
  const manifestPath = `migrationManifests/${batchId}`;
  const manifestDoc = {
    batchId,
    projectId: PROJECT_ID,
    storageMode,
    bucketName: activeBucket,
    sourceSha256: plan.sourceSha256,
    sourceTables: plan.sourceCounts,
    targetCounts: plan.targetCounts,
    ownedPaths: docPaths,
    documentFingerprints: Object.fromEntries(docPaths.map(p => [p, fingerprint(docsToWrite[p])])),
    assets: verified.map(({ bytes: _bytes, ...meta }) => ({
      ...meta,
      uploadedToStorage: Boolean(activeBucket),
    })),
    discrepancies: plan.discrepancies,
    excludedUsersCount: plan.sourceCounts.Users,
    excludedCategoryAllCount: plan.excludedCategoryAll,
    migratedAt: new Date(),
  };

  // Inspect which target docs already exist on staging (non-destructive idempotency check)
  const existingPaths = [];
  const missingPaths = [];
  for (const docPath of [...docPaths, manifestPath]) {
    const res = await fsClient.get(`/v1/${parent}/${docPath}`, { resolveOnHTTPError: true });
    if (res.status === 200) existingPaths.push(docPath);
    else if (res.status === 404) missingPaths.push(docPath);
    else throw new Error(`Unexpected HTTP ${res.status} inspecting ${docPath}`);
  }

  if (!apply) {
    const drySummary = {
      mode: 'DRY_RUN',
      runAtUtc: new Date().toISOString(),
      projectId: PROJECT_ID,
      batchId,
      storageMode,
      bucketName: activeBucket,
      sourceSha256: plan.sourceSha256,
      targetDocCount: docPaths.length + 1,
      alreadyExistingCount: existingPaths.length,
      wouldCreateCount: missingPaths.length,
      mediaVerifiedCount: verified.length,
      mediaFailures: failures.length,
      writes: 0,
    };
    console.log(JSON.stringify(drySummary, null, 2));
    return drySummary;
  }

  // Upload assets to Storage only if a bucket is provisioned on staging
  let uploadedAssets = 0;
  let skippedAssets = 0;
  if (activeBucket) {
    for (const asset of verified) {
      const check = await gcsClient.get(
        `/storage/v1/b/${encodeURIComponent(activeBucket)}/o/${encodeURIComponent(asset.storagePath)}`,
        { resolveOnHTTPError: true },
      );
      if (check.status === 200) {
        skippedAssets += 1;
        continue;
      }
      const uploadRes = await gcsClient.post(
        `/upload/storage/v1/b/${encodeURIComponent(activeBucket)}/o?uploadType=media&name=${encodeURIComponent(asset.storagePath)}`,
        asset.bytes,
        { headers: { 'Content-Type': asset.contentType }, resolveOnHTTPError: true },
      );
      assert.equal(uploadRes.status, 200, `Storage upload failed for ${asset.storagePath}: HTTP ${uploadRes.status}`);
      await gcsClient.patch(
        `/storage/v1/b/${encodeURIComponent(activeBucket)}/o/${encodeURIComponent(asset.storagePath)}`,
        { metadata: { state: 'published', ownerUid: asset.ownerUid, migrationBatchId: batchId, sha256: asset.sha256 } },
      );
      uploadedAssets += 1;
    }
  }

  // Commit only missing Firestore documents with precondition exists=false (never overwrites existing docs)
  const writes = [];
  for (const docPath of missingPaths) {
    const payload = docPath === manifestPath ? manifestDoc : docsToWrite[docPath];
    writes.push({
      update: { name: `${parent}/${docPath}`, fields: firestoreFields(payload) },
      currentDocument: { exists: false },
    });
  }
  if (writes.length > 0) {
    const commitRes = await fsClient.post(`/v1/${parent}:commit`, { writes }, { resolveOnHTTPError: true });
    assert.equal(commitRes.status, 200, `Staging Firestore commit failed: HTTP ${commitRes.status} ${JSON.stringify(commitRes.body)}`);
  }

  // Post-apply reconciliation directly against live foodordernext-staging
  const verifiedDocs = [];
  const missingAfterApply = [];
  for (const docPath of [...docPaths, manifestPath]) {
    const res = await fsClient.get(`/v1/${parent}/${docPath}`, { resolveOnHTTPError: true });
    if (res.status === 200) verifiedDocs.push(docPath);
    else missingAfterApply.push(docPath);
  }
  assert.equal(missingAfterApply.length, 0, `Missing docs after staging apply: ${missingAfterApply.join(', ')}`);

  const clientVerification = await verifyClientQueriesOnStaging();
  assert(clientVerification.migratedCategoriesPresent, 'Migrated categories not readable via client query');
  assert(clientVerification.migratedShopsPresent, 'Migrated shops not readable via client query');
  assert.equal(clientVerification.r1MenuCount, 4, 'Expected 4 migrated foods for shop r1');
  assert.equal(clientVerification.r2MenuCount, 5, 'Expected 5 migrated foods for shop r2');
  assert(clientVerification.unauthLegacyOrderDenied, 'Legacy archive order must be denied to unauthenticated reads');

  const result = {
    mode: 'APPLY',
    runAtUtc: new Date().toISOString(),
    projectId: PROJECT_ID,
    batchId,
    storageMode,
    bucketName: activeBucket,
    sourceSha256: plan.sourceSha256,
    createdDocs: writes.length,
    skippedDocs: existingPaths.length,
    totalVerifiedDocs: verifiedDocs.length,
    uploadedAssets,
    skippedAssets,
    mediaVerifiedCount: verified.length,
    mediaChecksums: verified.map(a => ({
      recordPath: a.recordPath,
      contentType: a.contentType,
      bytes: a.size,
      sha256: a.sha256,
    })),
    discrepancies: plan.discrepancies,
    reconciliationOk: missingAfterApply.length === 0,
    clientVerification,
  };

  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(result, null, 2), 'utf8');
  console.log(JSON.stringify(result, null, 2));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const dryRun = args.includes('--dry-run');
  if (apply && dryRun) {
    console.error('Choose either --dry-run or --apply');
    process.exit(1);
  }
  runStagingMigration({ apply }).catch(error => {
    console.error(`Staging migration failed: ${error.message}`);
    process.exitCode = 1;
  });
}
