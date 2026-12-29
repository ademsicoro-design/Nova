import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Camera, Eye, EyeOff, Globe2, Lock, Mail, Moon, ShieldCheck, Sun, User } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { COUNTRIES } from '../lib/countries';
import { NOVA_ASSETS } from '../lib/assets';
import { compressImageFile } from '../lib/media';
import { sanitizeUsername } from '../lib/novaService';
import { t } from '../lib/i18n';
import type { Language, ThemeMode } from '../types/nova';
import { NovaLogo } from './NovaLogo';

interface AuthScreenProps {
  lang: Language;
  theme: ThemeMode;
  onChangeLang: (lang: Language) => void;
  onToggleTheme: () => void;
  onAuthComplete: (meta?: {
    firstName: string;
    lastName: string;
    username: string;
    country: string;
    city?: string;
    avatarUrl?: string;
  }) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  lang,
  theme,
  onChangeLang,
  onToggleTheme,
  onAuthComplete,
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [country, setCountry] = useState('DZ');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 0.72, 95000);
      setAvatarUrl(compressed);
    } catch {
      setError('Could not process image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const parts = (cred.user.displayName || 'NOVA User').split(' ');
      onAuthComplete({
        firstName: parts[0] || 'NOVA',
        lastName: parts.slice(1).join(' '),
        username: sanitizeUsername((cred.user.email || '').split('@')[0] || `user_${cred.user.uid.slice(0, 6)}`),
        country,
        city,
        avatarUrl: cred.user.photoURL || '',
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/unauthorized-domain') {
        setError(
          lang === 'ar'
            ? 'تسجيل الدخول عبر نافذة Google غير مدعوم داخل هذا التطبيق حالياً. استخدم البريد الإلكتروني وكلمة المرور أدناه.'
            : lang === 'fr'
              ? 'La connexion Google par fenêtre pop-up n’est pas prise en charge ici. Veuillez utiliser votre e-mail et mot de passe.'
              : 'Google popup sign-in is not supported in this app view. Please sign in with email and password below.'
        );
      } else if (code !== 'auth/popup-closed-by-user') {
        setError((err as Error)?.message || 'Google sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(t(lang, 'resetSent'));
      } else if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onAuthComplete();
      } else {
        const cleanUser = sanitizeUsername(username);
        if (cleanUser.length < 3) {
          setError(lang === 'ar' ? 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل (أحرف إنجليزية وأرقام).' : 'Username must be at least 3 lowercase letters/numbers.');
          setBusy(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
        await updateProfile(cred.user, { displayName: fullName || cleanUser });
        onAuthComplete({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          username: cleanUser,
          country,
          city: city.trim(),
          avatarUrl,
        });
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(t(lang, 'emailAuthDisabledHelp'));
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError(lang === 'ar' ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : 'Invalid email or password.');
      } else if (code === 'auth/email-already-in-use') {
        setError(lang === 'ar' ? 'هذا البريد الإلكتروني مسجل بالفعل.' : 'This email is already in use.');
      } else if (code === 'auth/weak-password') {
        setError(lang === 'ar' ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' : 'Password must be at least 6 characters.');
      } else {
        setError((err as Error)?.message || 'Authentication failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 flex flex-col lg:flex-row">
      {/* Editorial Hero Column (Desktop) */}
      <div className="relative hidden lg:flex lg:w-1/2 overflow-hidden bg-zinc-950 text-white flex-col justify-between p-12">
        <img
          src={NOVA_ASSETS.worldCover}
          alt="NOVA Global World"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/40" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <NovaLogo size="md" />
            <span className="text-2xl font-extrabold tracking-[0.14em] text-white">NOVA</span>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-5">
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-tight" style={{ textWrap: 'balance' }}>
            {lang === 'ar'
              ? 'العالم يتحدث في مكان واحد.'
              : lang === 'fr'
                ? 'Le monde crée au même endroit.'
                : 'Where cultures and creators connect.'}
          </h1>
          <p className="text-zinc-300 text-base leading-relaxed">
            {t(lang, 'tagline')}
          </p>
          <div className="flex items-center gap-3 text-xs text-zinc-300 pt-2">
            <ShieldCheck className="w-4 h-4 text-red-500 shrink-0" />
            <span>{t(lang, 'worldPrivacyNotice')}</span>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-xs text-zinc-400">
          <span>العربية</span>
          <span aria-hidden="true">·</span>
          <span>English</span>
          <span aria-hidden="true">·</span>
          <span>Français</span>
        </div>
      </div>

      {/* Auth Form Column */}
      <div className="flex-1 flex flex-col justify-between px-5 py-6 sm:px-10 lg:px-16">
        {/* Compact utility row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <NovaLogo size="sm" showWordmark />
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              {(['ar', 'en', 'fr'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    lang === code
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {code === 'ar' ? 'عربي' : code.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {mode === 'login'
                ? t(lang, 'signIn')
                : mode === 'signup'
                  ? t(lang, 'createAccount')
                  : t(lang, 'forgotPassword')}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {t(lang, 'tagline')}
            </p>
          </div>

          {/* Primary Google OAuth button */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full h-12 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 font-semibold text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.1-1.6H12z" />
            </svg>
            <span>{t(lang, 'continueGoogle')}</span>
          </button>

          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
            <span>{t(lang, 'orDivider')}</span>
            <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
          </div>

          {/* Segmented Login / Signup Tabs */}
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setNotice(''); }}
                className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
                  mode === 'login'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {t(lang, 'signIn')}
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(''); setNotice(''); }}
                className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
                  mode === 'signup'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {t(lang, 'createAccount')}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <>
                <div className="flex items-center gap-3 pb-1">
                  <label className="relative w-14 h-14 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center cursor-pointer overflow-hidden shrink-0 hover:border-red-600 transition-colors">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-5 h-5 text-zinc-400" />
                    )}
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                  <div className="text-xs text-zinc-500">
                    {lang === 'ar' ? 'أضف صورة شخصية (اختياري)' : lang === 'fr' ? 'Ajouter une photo (optionnel)' : 'Add a profile photo (optional)'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={t(lang, 'firstName')}
                    className="h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-red-600"
                  />
                  <input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder={t(lang, 'lastName')}
                    className="h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="relative">
                  <User className="w-4 h-4 text-zinc-400 absolute top-3.5 start-3.5 pointer-events-none" />
                  <input
                    required
                    dir="ltr"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="username"
                    className="w-full h-11 ps-10 pe-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <Globe2 className="w-4 h-4 text-zinc-400 absolute top-3.5 start-3 pointer-events-none" />
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full h-11 ps-9 pe-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-red-600"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name[lang]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={t(lang, 'cityOptional')}
                    className="h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-red-600"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-400 absolute top-3.5 start-3.5 pointer-events-none" />
              <input
                required
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t(lang, 'email')}
                className="w-full h-11 ps-10 pe-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-red-600"
              />
            </div>

            {mode !== 'reset' && (
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute top-3.5 start-3.5 pointer-events-none" />
                <input
                  required
                  type={showPass ? 'text' : 'password'}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t(lang, 'password')}
                  className="w-full h-11 ps-10 pe-11 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-red-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password"
                  className="w-10 h-11 flex items-center justify-center absolute top-0 end-0 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-600/10 border border-red-600/30 text-xs text-red-600 dark:text-red-400 leading-relaxed">
                {error}
              </div>
            )}

            {notice && (
              <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm transition-colors disabled:opacity-60 active:scale-[0.99]"
            >
              {busy
                ? t(lang, 'loading')
                : mode === 'login'
                  ? t(lang, 'signIn')
                  : mode === 'signup'
                    ? t(lang, 'createAccount')
                    : t(lang, 'send')}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-zinc-500">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => { setMode('reset'); setError(''); setNotice(''); }}
                className="hover:text-red-600 transition-colors"
              >
                {t(lang, 'forgotPassword')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setNotice(''); }}
                className="hover:text-red-600 transition-colors"
              >
                {t(lang, 'signIn')}
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-zinc-400">
          NOVA · {t(lang, 'worldPrivacyNotice')}
        </p>
      </div>
    </div>
  );
};
