import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  Bell,
  Compass,
  Globe2,
  Home,
  Layers,
  LogOut,
  MessageSquare,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, testConnection } from './lib/firebase';
import {
  createOrEnsureUserProfile,
  ensureConversation,
  getMyFollowersCount,
  listActiveStories,
  listCommunities,
  listMyFollowingIds,
  listNotifications,
  listPosts,
  listPublicUsers,
  updateUserPrivatePrefs,
} from './lib/novaService';
import {
  classifyAppError,
  extractErrorMessage,
  safeGetStorage,
  safeSetStorage,
  withTimeout,
} from './lib/helpers';
import { useOnlineStatus } from './lib/pwa';
import { isRTL, t } from './lib/i18n';
import type {
  AppTab,
  Community,
  Language,
  ModerationReport,
  Post,
  Story,
  SubView,
  ThemeMode,
  UserPrivate,
  UserPublic,
} from './types/nova';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashScreen } from './components/SplashScreen';
import { AuthScreen } from './components/AuthScreen';
import { NovaLogo } from './components/NovaLogo';
import { UserAvatar } from './components/AvatarRenderer';
import { HomeFeed } from './components/HomeFeed';
import { WorldMapView } from './components/WorldMapView';
import { DiscoverView } from './components/DiscoverView';
import { MessagesView } from './components/MessagesView';
import { ProfileView } from './components/ProfileView';
import { NovaFeaturesHub } from './components/NovaFeaturesHub';
import {
  AdminModerationView,
  NotificationsView,
  SettingsView,
} from './components/SettingsAndModeration';
import { ReportModal } from './components/ReportModal';
import { PWAInstallButton } from './components/PWAInstallButton';

interface PendingSignupMeta {
  firstName: string;
  lastName: string;
  username: string;
  country: string;
  city?: string;
  avatarUrl?: string;
}

function NovaApp() {
  const isOnline = useOnlineStatus();
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [pendingMeta, setPendingMeta] = useState<PendingSignupMeta | undefined>(undefined);
  const pendingMetaRef = useRef<PendingSignupMeta | undefined>(undefined);
  pendingMetaRef.current = pendingMeta;

  const [lang, setLang] = useState<Language>(() => {
    const saved = safeGetStorage('nova_lang');
    return saved === 'en' || saved === 'fr' || saved === 'ar' ? saved : 'ar';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = safeGetStorage('nova_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [priv, setPriv] = useState<UserPrivate | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [initError, setInitError] = useState<{ kind: ReturnType<typeof classifyAppError>; detail: string } | null>(null);
  const [initRetryTick, setInitRetryTick] = useState(0);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [subView, setSubView] = useState<SubView>(null);
  const [activeConvoId, setActiveConvoId] = useState<string | null>(null);

  const [posts, setPosts] = useState<Post[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  const [reportTarget, setReportTarget] = useState<{
    type: ModerationReport['targetType'];
    id: string;
  } | null>(null);
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  }, []);

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  // Sync HTML direction, language, and Tailwind dark class
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL(lang) ? 'rtl' : 'ltr';
    safeSetStorage('nova_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    safeSetStorage('nova_theme', theme);
  }, [theme]);

  // Startup Firestore connection validation + Auth readiness gate with safety timeout
  useEffect(() => {
    testConnection().catch(() => {});
    let settled = false;
    const authTimeout = window.setTimeout(() => {
      if (!settled) {
        setAuthError(
          lang === 'ar'
            ? 'استغرق الاتصال بخدمة المصادقة وقتاً أطول من المعتاد. تحقق من اتصال الإنترنت وأعد المحاولة.'
            : lang === 'fr'
              ? 'La connexion au service d’authentification prend trop de temps. Vérifiez votre réseau.'
              : 'Connecting to authentication took too long. Check your connection and try again.'
        );
        setAuthReady(true);
      }
    }, 10000);

    const unsub = onAuthStateChanged(
      auth,
      (u) => {
        settled = true;
        window.clearTimeout(authTimeout);
        setAuthError(null);
        setFbUser(u);
        setAuthReady(true);
        if (!u) {
          setProfile(null);
          setPriv(null);
          setInitError(null);
        }
      },
      (err) => {
        settled = true;
        window.clearTimeout(authTimeout);
        setAuthError(extractErrorMessage(err));
        setAuthReady(true);
      }
    );
    return () => {
      window.clearTimeout(authTimeout);
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshData = useCallback(async (uid: string) => {
    const results = await Promise.allSettled([
      listPosts(50),
      listActiveStories(),
      listCommunities(),
      listPublicUsers(40),
      listMyFollowingIds(uid),
      listNotifications(uid),
      getMyFollowersCount(uid),
    ]);
    const [pRes, sRes, cRes, uRes, fRes, nRes, fcRes] = results;
    if (pRes.status === 'fulfilled') setPosts(pRes.value);
    if (sRes.status === 'fulfilled') setStories(sRes.value);
    if (cRes.status === 'fulfilled') setCommunities(cRes.value);
    if (uRes.status === 'fulfilled') setUsers(uRes.value);
    if (fRes.status === 'fulfilled') setFollowingIds(fRes.value);
    if (nRes.status === 'fulfilled') {
      setUnreadNotifs(nRes.value.filter((n) => !n.read).length);
    }
    if (fcRes.status === 'fulfilled') {
      setProfile((cur) => (cur && cur.uid === uid ? { ...cur, followersCount: fcRes.value } : cur));
    }
    const failedCount = results.filter((r) => r.status === 'rejected').length;
    if (failedCount > 0) {
      console.warn(`NOVA partial refresh: ${failedCount} feed request(s) failed.`);
    }
  }, []);

  // Load user profile once signed in (with timeout + error recovery so app never hangs on Loading)
  useEffect(() => {
    if (!authReady || !fbUser) return;
    let active = true;
    const init = async () => {
      setLoadingProfile(true);
      setInitError(null);
      try {
        const meta = pendingMetaRef.current;
        const parts = (fbUser.displayName || 'NOVA Member').split(' ');
        const { pub, priv: pr } = await withTimeout(
          createOrEnsureUserProfile({
            uid: fbUser.uid,
            email: fbUser.email || '',
            firstName: meta?.firstName || parts[0] || 'NOVA',
            lastName: meta?.lastName ?? parts.slice(1).join(' '),
            username:
              meta?.username ||
              (fbUser.email || '').split('@')[0] ||
              `nova_${fbUser.uid.slice(0, 6)}`,
            country: meta?.country || 'DZ',
            city: meta?.city || '',
            avatarUrl: meta?.avatarUrl || fbUser.photoURL || '',
            language: lang,
            theme,
          }),
          15000,
          'Profile initialization timed out'
        );
        if (!active) return;
        setProfile(pub);
        setPriv(pr);
        if (pr.language) setLang(pr.language);
        if (pr.theme) setTheme(pr.theme);
        setPendingMeta(undefined);
        // Load feed data non-blockingly so the user enters Home immediately after profile init
        withTimeout(refreshData(fbUser.uid), 15000, 'Feed refresh timed out').catch((feedErr) => {
          console.warn('NOVA initial feed refresh warning:', extractErrorMessage(feedErr));
        });
      } catch (err) {
        if (!active) return;
        const kind = classifyAppError(err);
        const detail = extractErrorMessage(err);
        console.error('NOVA initialization failed:', detail);
        setInitError({ kind, detail });
      } finally {
        if (active) setLoadingProfile(false);
      }
    };
    init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, fbUser?.uid, initRetryTick]);

  const handleChangeLang = async (next: Language) => {
    setLang(next);
    if (profile && priv) {
      setPriv({ ...priv, language: next });
      await updateUserPrivatePrefs(profile.uid, { language: next }).catch(() => {});
    }
  };

  const handleToggleTheme = async () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (profile && priv) {
      setPriv({ ...priv, theme: next });
      await updateUserPrivatePrefs(profile.uid, { theme: next }).catch(() => {});
    }
  };

  const handleStartChatWith = async (target: UserPublic) => {
    if (!profile) return;
    const convoId = await ensureConversation(profile, target);
    setActiveConvoId(convoId);
    setSubView(null);
    setActiveTab('messages');
  };

  const isAdmin =
    !!fbUser?.emailVerified &&
    fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  if (showSplash) {
    return <SplashScreen onDone={handleSplashDone} />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white">
        <NovaLogo size="lg" />
        <p className="text-sm text-zinc-500">{t(lang, 'loading')}</p>
      </div>
    );
  }

  if (authError && !fbUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 p-6">
        <div className="max-w-md w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-6 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-red-600/10 text-red-600 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold">
            {lang === 'ar'
              ? 'تعذّر الاتصال بخدمة الحسابات'
              : lang === 'fr'
                ? 'Impossible de contacter le service d’authentification'
                : 'Unable to reach authentication service'}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 break-words leading-relaxed">
            {authError}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إعادة المحاولة' : lang === 'fr' ? 'Réessayer' : 'Retry'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!fbUser) {
    return (
      <AuthScreen
        lang={lang}
        theme={theme}
        onChangeLang={handleChangeLang}
        onToggleTheme={handleToggleTheme}
        onAuthComplete={(meta) => {
          if (meta) setPendingMeta(meta);
        }}
      />
    );
  }

  if (initError) {
    const errorTitle =
      initError.kind === 'permission'
        ? lang === 'ar'
          ? 'خطأ في صلاحيات قاعدة البيانات'
          : lang === 'fr'
            ? 'Erreur d’autorisations Firestore'
            : 'Database permission error'
        : initError.kind === 'offline' || initError.kind === 'timeout'
          ? lang === 'ar'
            ? 'تعذّر الاتصال بالخادم'
            : lang === 'fr'
              ? 'Connexion au serveur impossible'
              : 'Could not connect to server'
          : initError.kind === 'quota'
            ? lang === 'ar'
              ? 'تم بلوغ الحد اليومي لقاعدة البيانات'
              : lang === 'fr'
                ? 'Quota quotidien de la base atteint'
                : 'Daily database quota exceeded'
            : lang === 'ar'
              ? 'تعذّر تحميل حسابك في NOVA'
              : lang === 'fr'
                ? 'Impossible de charger votre profil NOVA'
                : 'Failed to load your NOVA profile';

    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 p-6">
        <div className="max-w-md w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-6 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-red-600/10 text-red-600 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold">{errorTitle}</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 break-words leading-relaxed" dir="ltr">
            {initError.detail}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setInitRetryTick((v) => v + 1)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إعادة المحاولة' : lang === 'fr' ? 'Réessayer' : 'Retry'}</span>
            </button>
            <button
              type="button"
              onClick={() => signOut(auth).catch(() => {})}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>{t(lang, 'signOut')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loadingProfile || !profile || !priv) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white">
        <NovaLogo size="lg" />
        <p className="text-sm text-zinc-500">{t(lang, 'loading')}</p>
      </div>
    );
  }

  const navItems: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t(lang, 'navHome'), icon: <Home className="w-5 h-5" /> },
    { id: 'world', label: t(lang, 'navWorld'), icon: <Globe2 className="w-5 h-5" /> },
    { id: 'discover', label: t(lang, 'navDiscover'), icon: <Compass className="w-5 h-5" /> },
    { id: 'messages', label: t(lang, 'navMessages'), icon: <MessageSquare className="w-5 h-5" /> },
    { id: 'profile', label: t(lang, 'navProfile'), icon: <UserIcon className="w-5 h-5" /> },
  ];

  const isWideView =
    activeTab === 'world' ||
    activeTab === 'messages' ||
    subView === 'features' ||
    subView === 'studio' ||
    subView === 'academy' ||
    subView === 'avatar' ||
    subView === 'challenges' ||
    subView === 'group-story' ||
    subView === 'capsule';

  const selectTab = (tab: AppTab) => {
    setSubView(null);
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50">
      {/* Mobile Compact Sticky Top Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-13 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => selectTab('home')}
          className="flex items-center gap-2"
        >
          <NovaLogo size="sm" showWordmark />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSubView('features')}
            aria-label={t(lang, 'features')}
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <Layers className="w-5 h-5 text-red-600" />
          </button>
          <button
            type="button"
            onClick={() => setSubView('notifications')}
            aria-label={t(lang, 'notifications')}
            className="relative w-10 h-10 rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifs > 0 && (
              <span className="absolute top-2 end-2 w-2 h-2 rounded-full bg-red-600" />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Toggle theme"
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Desktop + Main Responsive Grid */}
      <div className="max-w-[1440px] mx-auto px-0 lg:px-6 flex">
        {/* Desktop Side Navigation Rail */}
        <aside className="hidden lg:flex flex-col sticky top-0 h-screen w-60 shrink-0 py-6 pe-5 justify-between border-e border-zinc-200 dark:border-zinc-800/80">
          <div className="space-y-7">
            <button
              type="button"
              onClick={() => selectTab('home')}
              className="px-2 flex items-center gap-3"
            >
              <NovaLogo size="md" showWordmark />
            </button>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = !subView && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-red-600 text-white'
                        : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="my-3 h-px bg-zinc-200 dark:bg-zinc-800" />

              <button
                type="button"
                onClick={() => setSubView('features')}
                className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  subView === 'features' || ['capsule', 'group-story', 'avatar', 'challenges', 'studio', 'academy'].includes(subView || '')
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-900'
                }`}
              >
                <Layers className="w-5 h-5 text-red-600" />
                <span>{t(lang, 'features')}</span>
              </button>

              <button
                type="button"
                onClick={() => setSubView('notifications')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  subView === 'notifications'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-900'
                }`}
              >
                <span className="flex items-center gap-3.5">
                  <Bell className="w-5 h-5" />
                  <span>{t(lang, 'notifications')}</span>
                </span>
                {unreadNotifs > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tabular-nums">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSubView('settings')}
                className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  subView === 'settings'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-900'
                }`}
              >
                <Settings className="w-5 h-5" />
                <span>{t(lang, 'settings')}</span>
              </button>
            </nav>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex-1 grid grid-cols-3 p-1 rounded-xl bg-zinc-200/60 dark:bg-zinc-900 text-[11px] font-semibold">
                {(['ar', 'en', 'fr'] as Language[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleChangeLang(code)}
                    className={`py-1 rounded-lg transition-colors ${
                      lang === code ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white' : 'text-zinc-500'
                    }`}
                  >
                    {code === 'ar' ? 'ع' : code.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label="Toggle theme"
                className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900 shrink-0"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => selectTab('profile')}
              className="w-full p-2.5 rounded-xl hover:bg-zinc-200/60 dark:hover:bg-zinc-900 flex items-center gap-2.5 transition-colors text-start"
            >
              <UserAvatar
                name={profile.displayName}
                avatarUrl={profile.avatarUrl}
                avatarConfig={profile.avatarConfig}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{profile.displayName}</p>
                <p className="text-[11px] text-zinc-500 truncate" dir="ltr">@{profile.username}</p>
              </div>
            </button>
          </div>
        </aside>

        {/* Main Scrollable Content */}
        <main
          className={`flex-1 min-w-0 px-4 lg:px-8 py-5 pb-24 lg:pb-10 mx-auto w-full ${
            isWideView ? 'max-w-5xl' : 'max-w-2xl'
          }`}
        >
          {subView === 'notifications' ? (
            <NotificationsView
              lang={lang}
              currentUser={profile}
              onCountChange={setUnreadNotifs}
            />
          ) : subView === 'settings' ? (
            <SettingsView
              lang={lang}
              theme={theme}
              currentUser={profile}
              privateData={priv}
              onChangeLang={handleChangeLang}
              onToggleTheme={handleToggleTheme}
              onPrivateUpdate={setPriv}
              onToast={showToast}
            />
          ) : subView === 'admin' && isAdmin ? (
            <AdminModerationView lang={lang} onToast={showToast} />
          ) : subView ? (
            <NovaFeaturesHub
              lang={lang}
              activeFeature={subView}
              currentUser={profile}
              onSelectFeature={setSubView}
              onProfileUpdated={setProfile}
              onFeedChanged={() => refreshData(profile.uid)}
              onToast={showToast}
            />
          ) : activeTab === 'home' ? (
            <HomeFeed
              lang={lang}
              currentUser={profile}
              privateData={priv}
              posts={posts}
              stories={stories}
              users={users}
              followingIds={followingIds}
              onRefresh={() => refreshData(profile.uid)}
              onOpenStudio={() => setSubView('studio')}
              onOpenReport={(type, id) => setReportTarget({ type, id })}
              onOpenChatWith={(uid) => {
                const target = users.find((u) => u.uid === uid);
                if (target) {
                  handleStartChatWith(target);
                } else {
                  showToast(lang === 'ar' ? 'تعذّر فتح المحادثة مع هذا المستخدم' : 'Could not open chat with this user');
                }
              }}
              onToast={showToast}
              onFollowingChange={setFollowingIds}
              onSavedChange={(next) => setPriv({ ...priv, savedPostIds: next })}
            />
          ) : activeTab === 'world' ? (
            <WorldMapView
              lang={lang}
              currentUser={profile}
              posts={posts}
              communities={communities}
              onRefresh={() => refreshData(profile.uid)}
              onToast={showToast}
            />
          ) : activeTab === 'discover' ? (
            <DiscoverView
              lang={lang}
              currentUser={profile}
              users={users}
              posts={posts}
              communities={communities}
              followingIds={followingIds}
              blockedUserIds={priv.blockedUserIds || []}
              onFollowingChange={setFollowingIds}
              onStartChat={handleStartChatWith}
            />
          ) : activeTab === 'messages' ? (
            <MessagesView
              lang={lang}
              currentUser={profile}
              privateData={priv}
              initialConvoId={activeConvoId}
              onBlockedChange={(next) => setPriv({ ...priv, blockedUserIds: next })}
              onOpenReport={(type, id) => setReportTarget({ type, id })}
              onToast={showToast}
            />
          ) : (
            <ProfileView
              lang={lang}
              currentUser={profile}
              privateData={priv}
              posts={posts}
              isAdmin={isAdmin}
              onProfileUpdated={setProfile}
              onOpenSubView={setSubView}
              onToast={showToast}
            />
          )}
        </main>

        {/* Desktop Right Utility Rail (shown on narrower central feeds) */}
        {!isWideView && (
          <aside className="hidden xl:flex flex-col sticky top-0 h-screen w-72 shrink-0 py-6 ps-5 border-s border-zinc-200 dark:border-zinc-800/80 gap-5 overflow-y-auto">
            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
              <h3 className="font-bold text-sm">{t(lang, 'features')}</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(
                  [
                    ['capsule', t(lang, 'capsuleTitle')],
                    ['group-story', t(lang, 'groupStoryTitle')],
                    ['avatar', t(lang, 'avatarTitle')],
                    ['challenges', t(lang, 'challengesTitle')],
                    ['studio', t(lang, 'studioTitle')],
                    ['academy', t(lang, 'academyTitle')],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSubView(id)}
                    className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-red-600 text-start font-medium transition-colors"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5">
              <h3 className="font-bold text-sm">{t(lang, 'communities')}</h3>
              {communities.length === 0 ? (
                <p className="text-xs text-zinc-500">{t(lang, 'noCommunitiesYet')}</p>
              ) : (
                communities.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectTab('world')}
                    className="w-full text-start p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <p className="text-xs font-bold truncate">{c.name}</p>
                    <p className="text-[11px] text-zinc-500 truncate">{c.category} · {c.country}</p>
                  </button>
                ))
              )}
            </div>

            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5">
              <p className="text-xs font-bold">{t(lang, 'installApp')}</p>
              <p className="text-[11px] text-zinc-500 leading-relaxed">{t(lang, 'pwaHint')}</p>
              <PWAInstallButton lang={lang} compact />
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Fixed Bottom Navigation Bar — Exact 5 Sections */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-5 items-center">
        {navItems.map((item) => {
          const active = !subView && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors ${
                active ? 'text-red-600' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Offline Status Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 start-4 z-50 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold flex items-center gap-2 shadow-lg">
          <WifiOff className="w-4 h-4" />
          <span>{t(lang, 'offlineBanner')}</span>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 lg:top-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold shadow-lg animate-nova-slide-up"
        >
          {toast}
        </div>
      )}

      {/* Safety Report Modal */}
      {reportTarget && (
        <ReportModal
          lang={lang}
          reporterId={profile.uid}
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          onClose={() => setReportTarget(null)}
          onDone={showToast}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NovaApp />
    </ErrorBoundary>
  );
}
