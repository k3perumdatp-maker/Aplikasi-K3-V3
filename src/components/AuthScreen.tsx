import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';

type AuthView = 'login' | 'signup' | 'reset';

interface AuthScreenProps {
  logo: string;
  initialError: string | null;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (companyName: string, fullName: string, email: string, password: string, invitationCode: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onClearError: () => void;
}

export function AuthScreen({
  logo,
  initialError,
  onSignIn,
  onSignUp,
  onResetPassword,
  onClearError,
}: AuthScreenProps) {
  const [view, setView] = useState<AuthView>('login');
  const [companyName, setCompanyName] = useState('');
  const [invitationCode, setInvitationCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const error = localError || initialError;

  const switchView = (nextView: AuthView) => {
    setView(nextView);
    setLocalError(null);
    setSuccess(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    onClearError();
  };

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    setSuccess(null);
    onClearError();

    const cleanEmail = email.trim();
    if (!validateEmail(cleanEmail)) {
      setLocalError('Masukkan alamat email yang valid.');
      return;
    }

    if (view === 'reset') {
      setLoading(true);
      try {
        await onResetPassword(cleanEmail);
        setSuccess('Tautan reset password telah dikirim ke email Anda.');
      } catch {
        // Parent displays the Firebase error.
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 8) {
      setLocalError('Password minimal 8 karakter.');
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setLocalError('Password harus mengandung huruf besar, huruf kecil, dan angka.');
      return;
    }

    if (view === 'signup') {
      if (!invitationCode && companyName.trim().length < 3) {
        setLocalError('Nama perusahaan minimal 3 karakter.');
        return;
      }
      if (fullName.trim().length < 3) {
        setLocalError('Nama lengkap minimal 3 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi password tidak sama.');
        return;
      }
    }

    setLoading(true);
    try {
      if (view === 'signup') {
        await onSignUp(companyName.trim(), fullName.trim(), cleanEmail, password, invitationCode.trim());
        setSuccess('Pendaftaran berhasil. Anda sedang masuk ke dashboard.');
      } else {
        await onSignIn(cleanEmail, password);
      }
    } catch {
      // Parent displays the Firebase error.
    } finally {
      setLoading(false);
    }
  };

  const title =
    view === 'signup'
      ? 'Daftar Akun Baru'
      : view === 'reset'
        ? 'Reset Password'
        : 'Masuk ke Aplikasi';

  const subtitle =
    view === 'signup'
      ? 'Buat akun untuk menggunakan fitur operasional K3.'
      : view === 'reset'
        ? 'Kami akan mengirim tautan pemulihan ke email Anda.'
        : 'Gunakan email dan password untuk melanjutkan.';

  return (
    <main className="min-h-screen bg-[linear-gradient(135deg,#eaf5ef_0%,#f8fafc_55%,#e8f1f5_100%)] px-4 py-8 sm:flex sm:items-center sm:justify-center">
      <section className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_70px_-30px_rgba(15,61,83,0.35)]">
        <div className="bg-[#0B3A53] px-6 py-7 text-white">
          <div className="flex items-center gap-3">
            {logo ? (
              <img
                src={logo}
                alt={`Logo ${APP_CONFIG.appName}`}
                className="h-14 w-12 rounded-lg bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-600 font-bold">K3</div>
            )}
            <div>
              <p className="font-display text-lg font-bold">{APP_CONFIG.appName}</p>
              <p className="text-xs text-sky-100">{APP_CONFIG.appName}</p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-[#0B3A53]">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {view === 'signup' && (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">Nama perusahaan {invitationCode ? '(diisi melalui undangan)' : ''}</span>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(event) => setCompanyName(event.target.value)}
                    required={!invitationCode}
                    minLength={3}
                    placeholder="Contoh: PT Sinar K3"
                    className="w-full rounded-lg border border-slate-300 py-2.5 px-3 text-sm outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">Kode undangan (opsional)</span>
                  <input
                    type="text"
                    value={invitationCode}
                    onChange={(event) => setInvitationCode(event.target.value.toUpperCase())}
                    placeholder="Masukkan kode dari administrator"
                    className="w-full rounded-lg border border-slate-300 py-2.5 px-3 text-sm outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">Nama lengkap</span>
                  <div className="relative">
                    <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      autoComplete="name"
                      required
                      placeholder="Contoh: Ahmad Kurniawan"
                      className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </label>
              </>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Email</span>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                  placeholder="nama@email.com"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </label>

            {view !== 'reset' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-700">Password</span>
                <div className="relative">
                  <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
                    required
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-11 text-sm outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-emerald-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
            )}

            {view === 'signup' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-700">Konfirmasi password</span>
                <div className="relative">
                  <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    required
                    placeholder="Ulangi password"
                    className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#15803D] focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </label>
            )}

            {view === 'login' && (
              <div className="text-right">
                <button type="button" onClick={() => switchView('reset')} className="text-xs font-semibold text-[#0B6B87] hover:underline">
                  Lupa password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#126f34] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? 'Memproses...'
                : view === 'signup'
                  ? 'Daftar Sekarang'
                  : view === 'reset'
                    ? 'Kirim Tautan Reset'
                    : 'Masuk'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-600">
            {view === 'login' ? (
              <>
                Belum punya akun?{' '}
                <button type="button" onClick={() => switchView('signup')} className="font-semibold text-[#0B6B87] hover:underline">
                  Daftar
                </button>
              </>
            ) : (
              <button type="button" onClick={() => switchView('login')} className="font-semibold text-[#0B6B87] hover:underline">
                Kembali ke halaman login
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
