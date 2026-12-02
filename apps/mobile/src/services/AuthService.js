import {
  createUserWithEmailAndPassword, EmailAuthProvider, getIdToken, GoogleAuthProvider,
  reauthenticateWithCredential, reload, sendEmailVerification,
  sendPasswordResetEmail, signInWithCredential, signInWithEmailAndPassword, signOut,
  updatePassword, updateProfile,
} from '@react-native-firebase/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { getFirebaseRuntime } from '../firebase/runtime';

let sessionReady;
let configuredWebClientId = null;

async function updateSession(action) {
  if (sessionReady) { throw new Error('Đang cập nhật phiên đăng nhập. Vui lòng chờ.'); }
  let release;
  sessionReady = new Promise(resolve => { release = resolve; });
  try { return await action(); }
  finally { sessionReady = undefined; release(); }
}

function currentUserFor(uid) {
  const currentUser = getFirebaseRuntime().auth.currentUser;
  if (!currentUser || currentUser.uid !== uid) {
    const error = new Error('Tài khoản đã thay đổi.');
    error.code = 'SESSION_CHANGED';
    throw error;
  }
  return currentUser;
}

function mapGoogleError(error) {
  const code = String(error?.code ?? '');
  if (code === String(statusCodes?.SIGN_IN_CANCELLED)) return null;
  if (code === String(statusCodes?.IN_PROGRESS)) {
    return new Error('Đang xử lý đăng nhập Google. Vui lòng chờ.');
  }
  if (code === String(statusCodes?.PLAY_SERVICES_NOT_AVAILABLE)) {
    return new Error('Thiết bị chưa có hoặc cần cập nhật Google Play Services.');
  }
  if (code === '10' || code === 'DEVELOPER_ERROR') {
    return new Error('Cấu hình Google Sign-In chưa khớp SHA-1 hoặc OAuth trên Firebase.');
  }
  return error;
}

export class AuthService {
  static async login(email, password) {
    return signInWithEmailAndPassword(getFirebaseRuntime().auth, email.trim(), password);
  }
  static async loginWithGoogle() {
    const { auth, config } = getFirebaseRuntime();
    const webClientId = typeof config?.googleWebClientId === 'string' ? config.googleWebClientId.trim() : '';
    if (config?.environment !== 'staging' || !webClientId) {
      throw new Error('Đăng nhập Google cần bản staging đã bật Google Sign-In (SHA-1 và OAuth) trong Firebase.');
    }
    return updateSession(async () => {
      if (configuredWebClientId !== webClientId) {
        GoogleSignin.configure({ webClientId });
        configuredWebClientId = webClientId;
      }
      try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        const response = await GoogleSignin.signIn();
        if (response?.type === 'cancelled') return null;
        const idToken = response?.data?.idToken ?? response?.idToken;
        if (!idToken) {
          throw new Error('Không lấy được mã xác thực Google. Hãy kiểm tra lại OAuth Web Client ID.');
        }
        return await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      } catch (error) {
        const mapped = mapGoogleError(error);
        if (!mapped) return null;
        throw mapped;
      }
    });
  }
  static async register(displayName, email, password) {
    return updateSession(async () => {
      const credential = await createUserWithEmailAndPassword(getFirebaseRuntime().auth, email.trim(), password);
      await updateProfile(credential.user, { displayName: displayName.trim() });
      await sendEmailVerification(credential.user);
      await getIdToken(credential.user, true);
      return credential;
    });
  }
  static async prepareSession(user) {
    // Firebase emits sign-in before updateProfile finishes during registration.
    // Bootstrap only after the entered name is present; never overwrite an
    // existing Firestore profile to repair that ordering race.
    if (sessionReady) { await sessionReady; }
    return currentUserFor(user.uid);
  }
  static async sendVerification() {
    const user = getFirebaseRuntime().auth.currentUser;
    if (!user) { throw new Error('Vui lòng đăng nhập lại.'); }
    await sendEmailVerification(user);
  }
  static async reloadSession() {
    const { auth } = getFirebaseRuntime();
    if (auth.currentUser) {
      await reload(auth.currentUser);
      await getIdToken(auth.currentUser, true);
    }
    return auth.currentUser;
  }
  static async resetPassword(email) {
    await sendPasswordResetEmail(getFirebaseRuntime().auth, email.trim());
  }
  static async changePassword(currentPassword, newPassword) {
    const user = getFirebaseRuntime().auth.currentUser;
    if (!user?.email || !user.providerData.some(provider => provider.providerId === 'password')) {
      throw new Error('Tài khoản này không sử dụng mật khẩu email.');
    }
    return updateSession(async () => {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
      await updatePassword(currentUserFor(user.uid), newPassword);
      // A password change revokes older authentication times. Establish a new
      // authenticated session before the API verifier checks revocation again.
      await reauthenticateWithCredential(currentUserFor(user.uid), EmailAuthProvider.credential(user.email, newPassword));
      await getIdToken(currentUserFor(user.uid), true);
    });
  }
  static async logout() {
    await GoogleSignin.signOut().catch(() => {});
    await signOut(getFirebaseRuntime().auth);
  }
}
