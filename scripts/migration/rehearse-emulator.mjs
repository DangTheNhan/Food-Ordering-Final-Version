import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import request from 'supertest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { createApp } from '../../services/api/src/app.js';
import { readConfig } from '../../services/api/src/config.js';
import { createFirebaseServices } from '../../services/api/src/firebase.js';
import { CatalogOperations } from '../../services/api/src/catalogOperations.js';
import { FirestoreUserRepository } from '../../services/api/src/users.js';
import { runMigration } from './migrate.mjs';

async function runInsideEmulator() {
  const config = readConfig();
  assert.equal(config.mode, 'emulator');
  assert.equal(config.projectId, 'demo-foodordernext');

  const workDir = await mkdtemp(join(tmpdir(), 'p3-rehearsal-'));
  const checkpointPath = join(workDir, 'checkpoint.json');
  const sourcePath = resolve('work/legacy-foodOrder_Mobile/FoodOrderingDB_Backup.sql');
  const { firestore: db, storage, publishMenuImage, readMenuImage, readShopImage, close } = createFirebaseServices(config);
  const bucket = storage.bucket();

  try {
    // 1. Dry-run
    const dryRun = await runMigration({ sourcePath, dryRun: true, skipMedia: false });
    assert.equal(dryRun.mode, 'DRY_RUN');
    assert.equal(dryRun.writes, 0);
    assert.equal(dryRun.rejectedRecords.length, 0);
    assert.equal(dryRun.mediaVerifiedCount, 33);
    assert.equal(dryRun.mediaFailures.length, 0);

    // 2. First apply into Emulator (without checkpoint pre-populated)
    const firstApply = await runMigration({
      sourcePath,
      apply: true,
      checkpointPath,
    });
    assert.equal(firstApply.mode, 'APPLY');
    assert.equal(firstApply.createdDocs, 40);
    assert.equal(firstApply.skippedDocs, 0);
    assert.equal(firstApply.uploadedAssets, 33);
    assert.equal(firstApply.skippedAssets, 0);
    assert.equal(firstApply.reconciliation.ok, true);
    assert.equal(firstApply.reconciliation.verifiedAssetCount, 33);

    // 3. Second apply (idempotency check without checkpoint, testing DB + Storage existence guards)
    const secondApply = await runMigration({
      sourcePath,
      apply: true,
    });
    assert.equal(secondApply.createdDocs, 0);
    assert.equal(secondApply.skippedDocs, 40);
    assert.equal(secondApply.uploadedAssets, 0);
    assert.equal(secondApply.skippedAssets, 33);
    assert.equal(secondApply.reconciliation.ok, true);

    // 4. Express API check: GET /api/v1/menu-items/:foodId/image and /shops/:shopId/image
    const app = createApp({
      userRepository: new FirestoreUserRepository(db),
      operations: { catalog: new CatalogOperations(db, publishMenuImage, readMenuImage, readShopImage), adminUsers: null },
      verifyIdToken: async () => ({ uid: 'anonymous-check', email_verified: false }),
      logger: { error() {} },
    });
    const imageChecks = [];
    for (const foodId of ['1', '12', '27']) {
      const res = await request(app).get(`/api/v1/menu-items/${foodId}/image`).buffer(true);
      assert.equal(res.status, 200);
      const actualSha = createHash('sha256').update(res.body).digest('hex');
      const expectedAsset = firstApply.reconciliation.verifiedAssets.find(a => a.storagePath.includes(`/menuPublished/${foodId}/`));
      assert.ok(expectedAsset, `Missing asset manifest for food ${foodId}`);
      assert.equal(actualSha, expectedAsset.sha256);
      imageChecks.push({ kind: 'menu', id: foodId, status: res.status, bytes: res.body.length, sha256: actualSha });
    }
    for (const shopId of ['r1', 'r4']) {
      const res = await request(app).get(`/api/v1/shops/${shopId}/image`).buffer(true);
      assert.equal(res.status, 200);
      const actualSha = createHash('sha256').update(res.body).digest('hex');
      const expectedAsset = firstApply.reconciliation.verifiedAssets.find(a => a.storagePath.includes(`shops/${shopId}/cover/`));
      assert.ok(expectedAsset, `Missing cover asset manifest for shop ${shopId}`);
      assert.equal(actualSha, expectedAsset.sha256);
      imageChecks.push({ kind: 'shop_cover', id: shopId, status: res.status, bytes: res.body.length, sha256: actualSha });
    }

    // 5. Client Firestore SDK + Security Rules query verification
    const [host, rawPort] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
    const rulesEnv = await initializeTestEnvironment({
      projectId: 'demo-foodordernext',
      firestore: {
        host,
        port: Number(rawPort),
        rules: await readFile(resolve('firebase/firestore.rules'), 'utf8'),
      },
    });
    try {
      await rulesEnv.withSecurityRulesDisabled(async ctx => {
        const adminDb = ctx.firestore();
        const { setDoc } = await import('firebase/firestore');
        for (const [uid, role, name] of [
          ['p3-customer', 'customer', 'Khách đối soát P3'],
          ['p3-admin', 'admin', 'Admin đối soát P3'],
        ]) {
          const existing = await getDoc(doc(adminDb, 'users', uid));
          if (!existing.exists()) {
            await setDoc(doc(adminDb, 'users', uid), {
              displayName: name,
              role,
              active: true,
              activeOrderCount: 0,
            });
          }
        }
      });
      const customerDb = rulesEnv.authenticatedContext('p3-customer', { email_verified: true }).firestore();
      const adminClientDb = rulesEnv.authenticatedContext('p3-admin', { email_verified: true }).firestore();
      const catSnap = await getDocs(query(collection(customerDb, 'categories'), where('active', '==', true), orderBy('sortOrder'), limit(50)));
      const shopSnap = await getDocs(query(collection(customerDb, 'shops'), where('active', '==', true), orderBy('name'), limit(20)));
      const r1MenuSnap = await getDocs(query(collection(customerDb, 'menuItems'), where('shopId', '==', 'r1'), where('active', '==', true), orderBy('nameKey'), limit(20)));
      const r2MenuSnap = await getDocs(query(collection(customerDb, 'menuItems'), where('shopId', '==', 'r2'), where('active', '==', true), orderBy('priceVnd'), limit(20)));
      const mcdFood = await getDoc(doc(customerDb, 'menuItems', '8'));
      const flashFood = await getDoc(doc(customerDb, 'menuItems', '12'));
      const legacyOrderSnap = await getDoc(doc(adminClientDb, 'orders', 'ORD-20E359AC'));

      assert.equal(catSnap.size, 4);
      assert.equal(shopSnap.size, 7);
      assert.equal(r1MenuSnap.size, 4);
      assert.equal(r2MenuSnap.size, 5);
      assert.equal(mcdFood.data().priceVnd, 213000);
      assert.equal(flashFood.data().priceVnd, 300000);
      assert.equal(flashFood.data().originalPriceVnd, 375000);
      assert.equal(legacyOrderSnap.exists(), true);
      assert.equal(legacyOrderSnap.data().status, 'CANCELLED');
      assert.equal(legacyOrderSnap.data().grandTotalVnd, 360000);

      // Verify negative rules: other customer and unauthenticated cannot read private orders
      let otherCustomerOrderDenied = false;
      try {
        await getDoc(doc(customerDb, 'orders', 'ORD-20E359AC'));
      } catch (error) {
        otherCustomerOrderDenied = error.code === 'permission-denied';
      }
      assert.equal(otherCustomerOrderDenied, true);

      let unauthOrderDenied = false;
      try {
        await getDoc(doc(rulesEnv.unauthenticatedContext().firestore(), 'orders', 'ORD-20E359AC'));
      } catch (error) {
        unauthOrderDenied = error.code === 'permission-denied';
      }
      assert.equal(unauthOrderDenied, true);

      const evidence = {
        phase: 'P3',
        executedAt: new Date().toISOString(),
        environment: 'firebase-emulator-isolated',
        projectId: config.projectId,
        sourceSha256: firstApply.sourceSha256,
        dryRun: {
          writes: dryRun.writes,
          sourceCounts: dryRun.sourceCounts,
          excludedCounts: dryRun.excludedCounts,
          targetCounts: dryRun.targetCounts,
          mediaVerifiedCount: dryRun.mediaVerifiedCount,
          rejectedRecords: dryRun.rejectedRecords,
        },
        firstApply: {
          createdDocs: firstApply.createdDocs,
          skippedDocs: firstApply.skippedDocs,
          uploadedAssets: firstApply.uploadedAssets,
          skippedAssets: firstApply.skippedAssets,
          manifestHash: firstApply.manifestHash,
          reconciliationOk: firstApply.reconciliation.ok,
          actualCounts: firstApply.reconciliation.actualCounts,
          verifiedAssetCount: firstApply.reconciliation.verifiedAssetCount,
        },
        idempotentRerun: {
          createdDocs: secondApply.createdDocs,
          skippedDocs: secondApply.skippedDocs,
          uploadedAssets: secondApply.uploadedAssets,
          skippedAssets: secondApply.skippedAssets,
          reconciliationOk: secondApply.reconciliation.ok,
        },
        expressImageChecks: imageChecks,
        rulesAndClientQueries: {
          categoriesCount: catSnap.size,
          shopsCount: shopSnap.size,
          r1MenuCount: r1MenuSnap.size,
          r2MenuCount: r2MenuSnap.size,
          otherCustomerOrderDenied,
          unauthOrderDenied,
          adminLegacyOrderVerified: legacyOrderSnap.data().status === 'CANCELLED',
        },
        discrepancies: firstApply.discrepancies,
      };
      const outPath = resolve('artifacts/evidence/unification/P3-emulator-rehearsal.json');
      await mkdir(dirname(outPath), { recursive: true });
      await writeFile(outPath, JSON.stringify(evidence, null, 2), 'utf8');
      console.log(JSON.stringify(evidence, null, 2));
    } finally {
      await rulesEnv.cleanup();
    }
  } finally {
    await close();
    await rm(workDir, { recursive: true, force: true });
  }
}

async function launchWithIsolatedEmulators() {
  const root = resolve('.');
  const cli = resolve(root, 'node_modules/firebase-tools/lib/bin/firebase.js');
  const config = JSON.parse(await readFile(resolve(root, 'firebase.json'), 'utf8'));
  const emulators = ['auth', 'firestore', 'storage', 'hub', 'logging'];
  const reservations = emulators.map(() => createServer());
  try {
    await Promise.all(reservations.map(s => { s.listen(0, '127.0.0.1'); return once(s, 'listening'); }));
    for (const [index, name] of emulators.entries()) {
      config.emulators[name] = { host: '127.0.0.1', port: reservations[index].address().port };
    }
  } finally {
    await Promise.all(reservations.map(s => new Promise(res => s.close(res))));
  }
  config.emulators.ui.enabled = false;
  const tempCfg = resolve(root, `.firebase-local-${randomUUID()}.json`);
  await writeFile(tempCfg, JSON.stringify(config), { flag: 'wx' });
  try {
    const child = spawn(process.execPath, [
      cli, 'emulators:exec', '--project', 'demo-foodordernext', '--config', tempCfg,
      '--only', 'auth,firestore,storage', 'node scripts/migration/rehearse-emulator.mjs --inside-emulator',
    ], {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...process.env,
        FIREBASE_EMULATORS_PATH: resolve(root, '.cache/firebase/emulators'),
        XDG_CONFIG_HOME: resolve(root, '.cache/config'),
        CI: 'true',
        NO_UPDATE_NOTIFIER: '1',
        GCLOUD_PROJECT: 'demo-foodordernext',
        GOOGLE_CLOUD_PROJECT: 'demo-foodordernext',
        FIREBASE_PROJECT_ID: 'demo-foodordernext',
        FOODORDER_EMULATOR_ISOLATED: '1',
        RUN_EMULATOR_TESTS: '1',
      },
    });
    const [code] = await once(child, 'exit');
    process.exitCode = code ?? 1;
  } finally {
    await rm(tempCfg, { force: true });
  }
}

if (process.argv.includes('--inside-emulator')) {
  runInsideEmulator().catch(err => {
    console.error(err);
    process.exitCode = 1;
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  launchWithIsolatedEmulators().catch(err => {
    console.error(err);
    process.exitCode = 1;
  });
}
