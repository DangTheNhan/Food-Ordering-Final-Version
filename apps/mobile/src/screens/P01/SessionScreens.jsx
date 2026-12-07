import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Theme } from '../../theme';
import { AuthService } from '../../services/AuthService';
import { ProfileService } from '../../services/ProfileService';
import { newIntentKey } from '../../api/clientCore';
import { useSession } from '../../auth/SessionContext';
import { PasswordStrengthIndicator } from '../../components/auth/PasswordStrengthIndicator';

const roleNames = { customer: 'Khách hàng', merchant: 'Nhà hàng', driver: 'Tài xế', admin: 'Quản trị viên' };
const authErrors = {
  'auth/invalid-email': 'Địa chỉ email chưa đúng.',
  'auth/invalid-credential': 'Email hoặc mật khẩu chưa đúng.',
  'auth/wrong-password': 'Email hoặc mật khẩu chưa đúng.',
  'auth/user-not-found': 'Email hoặc mật khẩu chưa đúng.',
  'auth/email-already-in-use': 'Email đã được đăng ký. Hãy đăng nhập hoặc khôi phục mật khẩu.',
  'auth/weak-password': 'Mật khẩu chưa đủ mạnh. Hãy chọn mật khẩu dài hơn.',
  'auth/too-many-requests': 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.',
  'auth/network-request-failed': 'Không kết nối được dịch vụ đăng nhập. Kiểm tra mạng rồi thử lại.',
  'auth/requires-recent-login': 'Hãy đăng nhập lại để thực hiện thao tác bảo mật này.',
  'auth/user-disabled': 'Tài khoản đã bị vô hiệu hóa. Liên hệ quản trị viên.',
  EMAIL_NOT_VERIFIED: 'Hãy xác minh email trước khi cập nhật hồ sơ.',
};
const errorMessage = error => authErrors[error.code] || error.message || 'Chưa thực hiện được. Vui lòng thử lại.';

const getInitials = (fullName = '') => fullName
  .trim()
  .split(/\s+/)
  .slice(0, 2)
  .map(word => word[0]?.toUpperCase() ?? '')
  .join('') || 'U';

function AuthHero({ icon = 'restaurant', title, subtitle }) {
  return (
    <View style={styles.heroSection}>
      <View style={styles.heroIconCircle}>
        <Ionicons name={icon} size={42} color={Theme.colors.primary} />
      </View>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

function Page({ title, subtitle, icon, hero, children }) {
  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {hero ? <AuthHero icon={icon} title={title} subtitle={subtitle} /> : (
          <>
            <View style={styles.brand}>
              <View style={styles.brandBadge}><Ionicons name="restaurant" size={20} color="#fff" /></View>
              <Text style={styles.brandName}>FoodOrderNext</Text>
            </View>
            <Text style={styles.pageTitle} accessibilityRole="header">{title}</Text>
            {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
          </>
        )}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Field({ label, testID, value, onChangeText, password, keyboardType = 'default', autoComplete, maxLength, placeholder }) {
  const [hidden, setHidden] = useState(Boolean(password));
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputWrap}>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        style={[styles.input, password && styles.inputWithIcon]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Theme.colors.text.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={Boolean(password && hidden)}
        keyboardType={keyboardType}
        autoComplete={autoComplete}
        maxLength={maxLength || 254}
      />
      {password ? (
        <TouchableOpacity style={styles.eyeBtn} onPress={() => setHidden(v => !v)} accessibilityLabel="Hiện hoặc ẩn mật khẩu">
          <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={Theme.colors.text.secondary} />
        </TouchableOpacity>
      ) : null}
    </View>
  </View>;
}

function Button({ title, onPress, busy, secondary, testID, disabled }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title}
    disabled={Boolean(busy || disabled)} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondaryButton,
      (busy || disabled) && styles.disabled, pressed && styles.pressed]}>
    {busy ? <ActivityIndicator color={secondary ? Theme.colors.primary : '#fff'} /> :
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text>}
  </Pressable>;
}

function Notice({ children, success }) {
  return children ? <Text accessibilityRole="alert" style={[styles.notice, success && styles.success]}>{children}</Text> : null;
}

function useTask() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const inFlight = useRef(false);
  return { busy, message, success, async run(task, successText) {
    if (inFlight.current) { return; }
    inFlight.current = true; setBusy(true); setMessage(''); setSuccess(false);
    try { await task(); if (successText) { setMessage(successText); setSuccess(true); } }
    catch (error) { setMessage(errorMessage(error)); }
    finally { inFlight.current = false; setBusy(false); }
  } };
}

export function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const task = useTask();
  return <Page hero icon="restaurant" title="Chào bạn trở lại" subtitle="Đăng nhập để đặt món và theo dõi đơn hàng.">
    <View style={styles.formCard}>
      <Field label="Email" testID="login-email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" placeholder="example@email.com" />
      <Field label="Mật khẩu" testID="login-password" value={password} onChangeText={setPassword} password autoComplete="current-password" placeholder="Nhập mật khẩu" />
      <TouchableOpacity style={styles.forgotLink} onPress={() => navigation.navigate('ResetPassword')}>
        <Text style={styles.forgotText}>Quên mật khẩu?</Text>
      </TouchableOpacity>
      <Notice>{task.message}</Notice>
      <Button title="Đăng nhập" testID="login-submit" busy={task.busy} onPress={() => task.run(() => {
        if (!email.trim() || !password) { throw new Error('Nhập email và mật khẩu để tiếp tục.'); }
        return AuthService.login(email, password);
      })} />
      <View style={styles.orRow}>
        <View style={styles.orLine} />
        <Text style={styles.orText}>hoặc tiếp tục với</Text>
        <View style={styles.orLine} />
      </View>
      <Pressable testID="login-google" accessibilityRole="button" accessibilityLabel="Tiếp tục với Google"
        disabled={task.busy} onPress={() => task.run(() => AuthService.loginWithGoogle())}
        style={({ pressed }) => [styles.googleButton, task.busy && styles.disabled, pressed && styles.pressed]}>
        <Ionicons name="logo-google" size={20} color="#DB4437" />
        <Text style={styles.googleButtonText}>Tiếp tục với Google</Text>
      </Pressable>
    </View>
    <View style={styles.footerRow}>
      <Text style={styles.footerText}>Chưa có tài khoản? </Text>
      <TouchableOpacity onPress={() => navigation.navigate('Register')}>
        <Text style={styles.footerAction}>Tạo tài khoản</Text>
      </TouchableOpacity>
    </View>
  </Page>;
}

export function RegisterScreen() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const task = useTask();
  return <Page hero icon="person-add" title="Tạo tài khoản" subtitle="Tài khoản mới mặc định là khách hàng. Bạn có thể xác minh email ngay sau khi đăng ký.">
    <View style={styles.formCard}>
      <Field label="Tên hiển thị" testID="register-name" value={displayName} onChangeText={setDisplayName} maxLength={80} autoComplete="name" placeholder="Nguyễn Văn A" />
      <Field label="Email" testID="register-email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" placeholder="example@email.com" />
      <Field label="Mật khẩu mới (ít nhất 8 ký tự)" testID="register-password" value={password} onChangeText={setPassword} password autoComplete="new-password" placeholder="Tạo mật khẩu" />
      <PasswordStrengthIndicator password={password} />
      <Field label="Nhập lại mật khẩu" testID="register-confirm" value={confirm} onChangeText={setConfirm} password autoComplete="new-password" placeholder="Xác nhận mật khẩu" />
      <Notice>{task.message}</Notice>
      <Button title="Đăng ký" testID="register-submit" busy={task.busy} onPress={() => task.run(async () => {
        if (displayName.trim().length < 2) { throw new Error('Tên hiển thị cần ít nhất 2 ký tự.'); }
        if (password.length < 8 || password !== confirm) { throw new Error('Mật khẩu cần ít nhất 8 ký tự và hai lần nhập phải giống nhau.'); }
        await AuthService.register(displayName, email, password);
      })} />
    </View>
  </Page>;
}

export function ResetPasswordScreen() {
  const [email, setEmail] = useState('');
  const task = useTask();
  return <Page hero icon="key-outline" title="Khôi phục mật khẩu" subtitle="Chúng tôi sẽ gửi liên kết đặt lại mật khẩu nếu email này đã đăng ký.">
    <View style={styles.formCard}>
      <Field label="Email" testID="reset-email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" placeholder="example@email.com" />
      <Notice success={task.success}>{task.message}</Notice>
      <Button title="Gửi hướng dẫn" testID="reset-submit" busy={task.busy} onPress={() => task.run(async () => {
        if (!email.trim()) { throw new Error('Vui lòng nhập email.'); }
        try { await AuthService.resetPassword(email); } catch (error) {
          if (error.code !== 'auth/user-not-found') { throw error; }
        }
      }, 'Nếu email có tài khoản phù hợp, hướng dẫn đã được gửi. Kiểm tra hộp thư và thư rác.')} />
    </View>
  </Page>;
}

export function VerifyEmailScreen() {
  const session = useSession();
  const task = useTask();
  return <Page hero icon="mail-open-outline" title="Xác minh email" subtitle={`Mở liên kết xác minh được gửi đến ${session.user?.email || 'email của bạn'}, rồi bấm kiểm tra lại.`}>
    <View style={styles.formCard}>
      <Text style={styles.cardTitle}>Bảo vệ tài khoản của bạn</Text>
      <Text style={styles.body}>Tài khoản cần được xác minh qua Firebase Auth trước khi đặt món, nhắn tin hoặc sử dụng trợ lý AI.</Text>
      <Notice success={task.success}>{task.message}</Notice>
      <Button title="Tôi đã xác minh, kiểm tra lại" testID="verify-refresh" busy={task.busy} onPress={() => task.run(session.refresh)} />
      <Button title="Gửi lại email xác minh" testID="verify-resend" secondary disabled={task.busy}
        onPress={() => task.run(AuthService.sendVerification, 'Email xác minh đã được gửi lại.')} />
      <Button title="Đăng xuất" testID="logout" secondary disabled={task.busy} onPress={() => task.run(session.logout)} />
    </View>
  </Page>;
}

export function SessionGateScreen() {
  const session = useSession();
  const task = useTask();
  if (session.phase === 'loading') {
    return (
      <SafeAreaView style={styles.splashContainer}>
        <View style={styles.splashLogo}>
          <Ionicons name="restaurant" size={64} color={Theme.colors.primary} />
        </View>
        <Text style={styles.splashBrand}>FoodOrderNext</Text>
        <Text style={styles.splashTagline}>Đặt món ngon · Giao hàng nhanh</Text>
        <ActivityIndicator size="large" color={Theme.colors.primary} style={styles.splashSpinner} />
        <Text style={styles.splashStatus}>Đang khôi phục phiên và quyền truy cập...</Text>
      </SafeAreaView>
    );
  }
  const locked = session.phase === 'locked';
  return <Page hero icon="shield-alert-outline" title={locked ? 'Tài khoản chưa được phép truy cập' : 'Chưa tải được tài khoản'}
    subtitle={locked ? 'Quyền truy cập đã thay đổi hoặc tài khoản đang bị khóa. Liên hệ quản trị viên nếu cần hỗ trợ.' : session.error}>
    <View style={styles.formCard}>
      <Notice>{task.message}</Notice>
      <Button title="Kiểm tra lại" testID="session-retry" busy={task.busy} onPress={() => task.run(session.refresh)} />
      <Button title="Đăng xuất" testID="logout" secondary disabled={task.busy} onPress={() => task.run(session.logout)} />
    </View>
  </Page>;
}

export function RoleHomeScreen({ navigation }) {
  const { profile } = useSession();
  return <Page title={`Xin chào, ${profile.displayName || 'bạn'}`} subtitle={`Khu vực ${roleNames[profile.role]}`}>
    <View style={styles.formCard}>
      <Text style={styles.pill}>EMAIL ĐÃ XÁC MINH</Text>
      <Text style={styles.cardTitle}>Tài khoản của bạn đã sẵn sàng</Text>
      <Text style={styles.body}>Bạn có thể xem hồ sơ, cập nhật thông tin liên hệ và quản lý mật khẩu.</Text>
    </View>
    <Button title="Hồ sơ và bảo mật" testID="open-profile" onPress={() => navigation.navigate('Profile')} />
  </Page>;
}

export function ProfileScreen({ navigation }) {
  const session = useSession();
  const task = useTask();
  const profile = session.profile;
  const passwordUser = session.user.providerData?.some(provider => provider.providerId === 'password');
  return <Page title="Hồ sơ của bạn" subtitle="Quản lý thông tin tài khoản và bảo mật.">
    <View style={styles.avatarHeader}>
      <View style={styles.avatarCircle}>
        <Text style={styles.avatarText}>{getInitials(profile.displayName)}</Text>
      </View>
      <View style={styles.avatarInfo}>
        <Text style={styles.avatarName}>{profile.displayName}</Text>
        <Text style={styles.avatarEmail}>{session.user.email}</Text>
        <View style={styles.roleBadge}><Text style={styles.roleBadgeText}>{roleNames[profile.role]}</Text></View>
      </View>
    </View>
    <View style={styles.formCard}>
      <Text style={styles.label}>Số điện thoại</Text>
      <Text style={styles.value}>{profile.phone || 'Chưa cập nhật'}</Text>
      <Button title="Chỉnh sửa hồ sơ" testID="profile-edit" onPress={() => navigation.navigate('EditProfile')} />
      {passwordUser ? <Button title="Đổi mật khẩu" testID="open-change-password" secondary onPress={() => navigation.navigate('ChangePassword')} /> : null}
      {session.phase === 'ready' ? <Button title="Thông báo đơn hàng" secondary onPress={() => navigation.navigate('NotificationSettings')} /> : null}
    </View>
    <Notice>{task.message}</Notice>
    <Button title="Đăng xuất" testID="logout" secondary busy={task.busy} onPress={() => task.run(session.logout)} />
  </Page>;
}

export function EditProfileScreen({ navigation }) {
  const { profile } = useSession();
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const attempt = useRef(null);
  const task = useTask();
  return <Page title="Chỉnh sửa hồ sơ" subtitle="Cập nhật tên hiển thị và số điện thoại liên hệ.">
    <View style={styles.formCard}>
      <Field label="Tên hiển thị" testID="profile-displayName" value={displayName} onChangeText={setDisplayName} maxLength={80} autoComplete="name" />
      <Field label="Số điện thoại (không bắt buộc)" testID="profile-phone" value={phone} onChangeText={setPhone} maxLength={20} keyboardType="phone-pad" autoComplete="tel" />
      <Notice>{task.message}</Notice>
      <Button title="Lưu thay đổi" testID="profile-save" busy={task.busy} onPress={() => task.run(async () => {
        if (displayName.trim().length < 2) { throw new Error('Tên hiển thị cần ít nhất 2 ký tự.'); }
        const values = { displayName: displayName.trim(), phone: phone.trim() };
        const fingerprint = JSON.stringify(values);
        if (attempt.current?.fingerprint !== fingerprint) { attempt.current = { fingerprint, key: newIntentKey() }; }
        await ProfileService.updateProfile(values, attempt.current.key);
        attempt.current = null;
        navigation.goBack();
      })} />
    </View>
  </Page>;
}

export function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const task = useTask();
  return <Page title="Đổi mật khẩu" subtitle="Xác minh mật khẩu hiện tại trước khi đặt mật khẩu mới.">
    <View style={styles.formCard}>
      <Field label="Mật khẩu hiện tại" testID="change-current" value={current} onChangeText={setCurrent} password autoComplete="current-password" />
      <Field label="Mật khẩu mới (ít nhất 8 ký tự)" testID="change-new" value={password} onChangeText={setPassword} password autoComplete="new-password" />
      <PasswordStrengthIndicator password={password} />
      <Field label="Nhập lại mật khẩu mới" testID="change-confirm" value={confirm} onChangeText={setConfirm} password autoComplete="new-password" />
      <Notice success={task.success}>{task.message}</Notice>
      <Button title="Cập nhật mật khẩu" testID="change-submit" busy={task.busy} onPress={() => task.run(async () => {
        if (!current || password.length < 8 || password !== confirm || current === password) {
          throw new Error('Nhập mật khẩu hiện tại và mật khẩu mới khác, ít nhất 8 ký tự; xác nhận phải trùng khớp.');
        }
        await AuthService.changePassword(current, password);
        setCurrent(''); setPassword(''); setConfirm('');
      }, 'Mật khẩu đã được cập nhật.')} />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Theme.colors.background.light },
  fill: { flex: 1 },
  content: { padding: Theme.spacing.l, paddingBottom: Theme.spacing.xxxl, flexGrow: 1 },
  heroSection: { alignItems: 'center', marginTop: Theme.spacing.l, marginBottom: Theme.spacing.xl },
  heroIconCircle: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: Theme.colors.surface.light,
    justifyContent: 'center', alignItems: 'center', marginBottom: Theme.spacing.l, ...Theme.shadows.medium,
  },
  brand: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 10 },
  brandBadge: {
    width: 36, height: 36, borderRadius: 12, backgroundColor: Theme.colors.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  brandName: { fontSize: 18, fontWeight: '800', color: Theme.colors.text.primaryLight },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: Theme.colors.text.primaryLight, textAlign: 'center', marginBottom: 8 },
  subtitle: { color: Theme.colors.text.secondary, fontSize: 15, lineHeight: 22, textAlign: 'center', paddingHorizontal: 12 },
  pageTitle: { fontSize: 26, fontWeight: '800', color: Theme.colors.text.primaryLight, marginBottom: 6 },
  pageSubtitle: { color: Theme.colors.text.secondary, fontSize: 14, lineHeight: 20, marginBottom: 18 },
  formCard: {
    backgroundColor: Theme.colors.surface.light, borderRadius: Theme.radius.xl, padding: Theme.spacing.xl,
    marginBottom: Theme.spacing.l, ...Theme.shadows.medium,
  },
  field: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: Theme.colors.text.primaryLight, marginBottom: 8 },
  inputWrap: { position: 'relative', justifyContent: 'center' },
  input: {
    borderWidth: 1, borderColor: Theme.colors.border, borderRadius: Theme.radius.large,
    backgroundColor: Theme.colors.background.light, color: Theme.colors.text.primaryLight,
    paddingHorizontal: 16, paddingVertical: 13, fontSize: 16, minHeight: 52,
  },
  inputWithIcon: { paddingRight: 48 },
  eyeBtn: { position: 'absolute', right: 14, padding: 4 },
  forgotLink: { alignSelf: 'flex-end', marginBottom: 14 },
  forgotText: { color: Theme.colors.primary, fontSize: 14, fontWeight: '600' },
  button: {
    backgroundColor: Theme.colors.primary, borderRadius: Theme.radius.pill, padding: 15,
    alignItems: 'center', justifyContent: 'center', minHeight: 54, marginBottom: 12, ...Theme.shadows.light,
  },
  secondaryButton: { backgroundColor: Theme.colors.surface.light, borderWidth: 1.5, borderColor: Theme.colors.border, elevation: 0, shadowOpacity: 0 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryButtonText: { color: Theme.colors.primary },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.55 },
  notice: { color: '#B42318', backgroundColor: '#FEE4E2', borderRadius: 12, padding: 12, lineHeight: 20, marginBottom: 14 },
  success: { color: '#1B5E20', backgroundColor: '#E8F5E9' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 10 },
  orLine: { flex: 1, height: 1, backgroundColor: Theme.colors.border },
  orText: { color: Theme.colors.text.secondary, fontSize: 13, fontWeight: '600' },
  googleButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: Theme.colors.surface.light, borderWidth: 1, borderColor: Theme.colors.border,
    borderRadius: Theme.radius.pill, minHeight: 52, paddingHorizontal: 16,
  },
  googleButtonText: { color: Theme.colors.text.primaryLight, fontWeight: '700', fontSize: 15 },
  footerRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  footerText: { color: Theme.colors.text.secondary, fontSize: 15 },
  footerAction: { color: Theme.colors.primary, fontSize: 15, fontWeight: '700' },
  cardTitle: { fontSize: 19, fontWeight: '700', color: Theme.colors.text.primaryLight, marginBottom: 10 },
  body: { fontSize: 15, lineHeight: 22, color: Theme.colors.text.secondary, marginBottom: 16 },
  value: { fontSize: 16, color: Theme.colors.text.primaryLight, marginBottom: 18, fontWeight: '600' },
  pill: { color: '#1B5E20', fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 12 },
  splashContainer: { flex: 1, backgroundColor: Theme.colors.surface.light, justifyContent: 'center', alignItems: 'center', padding: 32 },
  splashLogo: {
    width: 120, height: 120, borderRadius: 60, backgroundColor: Theme.colors.background.light,
    justifyContent: 'center', alignItems: 'center', marginBottom: 24, ...Theme.shadows.medium,
  },
  splashBrand: { fontSize: 32, fontWeight: '800', color: Theme.colors.text.primaryLight, marginBottom: 6 },
  splashTagline: { fontSize: 15, color: Theme.colors.text.secondary, marginBottom: 32 },
  splashSpinner: { marginBottom: 14 },
  splashStatus: { fontSize: 13, color: Theme.colors.text.secondary },
  avatarHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: Theme.colors.surface.light,
    borderRadius: Theme.radius.xl, padding: Theme.spacing.l, marginBottom: Theme.spacing.l, ...Theme.shadows.light,
  },
  avatarCircle: {
    width: 68, height: 68, borderRadius: 34, backgroundColor: Theme.colors.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  avatarInfo: { flex: 1, gap: 4 },
  avatarName: { fontSize: 20, fontWeight: '800', color: Theme.colors.text.primaryLight },
  avatarEmail: { fontSize: 13, color: Theme.colors.text.secondary },
  roleBadge: {
    alignSelf: 'flex-start', backgroundColor: '#FFF0ED', borderRadius: Theme.radius.pill,
    paddingHorizontal: 10, paddingVertical: 3, marginTop: 4,
  },
  roleBadgeText: { color: Theme.colors.primary, fontSize: 12, fontWeight: '700' },
});
