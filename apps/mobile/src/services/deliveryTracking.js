import { doc, getDocFromServer, onSnapshot } from '@react-native-firebase/firestore';
import { getApi } from '../api/axiosClient';
import { operatorRuntime } from './operationsData';

export function observeDelivery(uid, orderId, next, error) {
  const { db } = operatorRuntime(uid);
  return onSnapshot(doc(db, 'orders', orderId, 'deliveryTracking', 'current'), { includeMetadataChanges: true },
    snapshot => next(snapshot.metadata.fromCache ? { stale: true } : { position: snapshot.data() }), error);
}

export async function shopPoint(uid, shopId) {
  const { db } = operatorRuntime(uid);
  return (await getDocFromServer(doc(db, 'shops', shopId))).data()?.location ?? null;
}

let lastSentSequence = 0;

function buildLocationPayload(fix, expectedAssignmentVersion, clockOffsetMs, overrideRecordedAtMs = null) {
  const rawMs = Number.isFinite(overrideRecordedAtMs)
    ? overrideRecordedAtMs
    : (Number.isFinite(fix.recordedAtMs) ? fix.recordedAtMs : Date.now()) + (Number.isFinite(clockOffsetMs) ? clockOffsetMs : 0);
  const recordedAtMs = Math.max(1, Math.round(rawMs));
  const sequence = Math.max(recordedAtMs, lastSentSequence + 1);
  lastSentSequence = sequence;
  const accuracyMeters = Math.min(5000, Math.max(0, Number.isFinite(fix.accuracyMeters) ? fix.accuracyMeters : 0));
  return {
    latitude: fix.latitude,
    longitude: fix.longitude,
    accuracyMeters,
    recordedAt: new Date(recordedAtMs).toISOString(),
    sequence,
    expectedAssignmentVersion,
  };
}

export async function sendDeliveryFix(uid, orderId, fix, expectedAssignmentVersion, signal) {
  operatorRuntime(uid);
  const api = getApi();
  const url = `/orders/${encodeURIComponent(orderId)}/location`;
  const offsetMs = typeof api.getServerClockOffsetMs === 'function' ? api.getServerClockOffsetMs() : 0;
  try {
    const response = await api.client.post(url, buildLocationPayload(fix, expectedAssignmentVersion, offsetMs), { signal });
    return response.data.data;
  } catch (error) {
    if (error?.code === 'LOCATION_TIME_INVALID' && Number.isFinite(error.serverDateMs) && !signal?.aborted) {
      const retry = await api.client.post(
        url,
        buildLocationPayload(fix, expectedAssignmentVersion, 0, error.serverDateMs),
        { signal },
      );
      return retry.data.data;
    }
    throw error;
  }
}
