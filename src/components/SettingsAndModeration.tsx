import React, { useEffect, useState } from 'react';
import { deleteUser, sendPasswordResetEmail, signOut } from 'firebase/auth';
import {
  Bell,
  CheckCheck,
  KeyRound,
  LogOut,
  Moon,
  Shield,
  Sun,
  Trash2,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  deleteUserAccountData,
  listNotifications,
  listReportsAdmin,
  markAllNotificationsRead,
  toggleBlockUser,
  updateReportStatus,
  updateUserPrivatePrefs,
} from '../lib/novaService';
import { formatRelativeTime } from '../lib/media';
import { t } from '../lib/i18n';
import type {
  AppNotification,
  Language,
  ModerationReport,
  ThemeMode,
  UserPrivate,
  UserPublic,
} from '../types/nova';
import { UserAvatar } from './AvatarRenderer';
import { PWAInstallButton } from './PWAInstallButton';

/* ---------- Notifications View ---------- */
export const NotificationsView: React.FC<{
  lang: Language;
  currentUser: UserPublic;
  onCountChange: (unread: number) => void;
}> = ({ lang, currentUser, onCountChange }) => {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await listNotifications(currentUser.uid);
      setItems(list);
      onCountChange(list.filter((n) => !n.read).length);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.uid]);

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(items);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      onCountChange(0);
    } catch {
      // keep unread state intact if update fails
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold flex items-center gap-2">
          <Bell className="w-5 h-5 text-red-600" />
          <span>{t(lang, 'notifications')}</span>
        </h2>
        {items.some((n) => !n.read) && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="text-xs font-semibold text-red-600 inline-flex items-center gap-1 hover:underline"
          >
            <CheckCheck className="w-4 h-4" />
            <span>{t(lang, 'markAllRead')}</span>
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-zinc-500 py-8 text-center">{t(lang, 'loading')}</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-10 text-center text-sm text-zinc-500">
          {t(lang, 'noNotifications')}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
          {items.map((n) => (
            <div key={n.id} className={`p-4 flex items-start gap-3 ${!n.read ? 'bg-red-600/5' : ''}`}>
              <UserAvatar name={n.actorName} avatarUrl={n.actorAvatar} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-bold">{n.actorName}</span>{' '}
                  <span className="text-zinc-500">{n.type}</span>
                </p>
                {n.preview && <p className="text-xs text-zinc-500 mt-0.5 truncate">{n.preview}</p>}
              </div>
              <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums">
                {formatRelativeTime(n.createdAt, lang)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------- Settings View ---------- */
export const SettingsView: React.FC<{
  lang: Language;
  theme: ThemeMode;
  currentUser: UserPublic;
  privateData: UserPrivate;
  onChangeLang: (l: Language) => void;
  onToggleTheme: () => void;
  onPrivateUpdate: (next: UserPrivate) => void;
  onToast: (msg: string) => void;
}> = ({
  lang,
  theme,
  currentUser,
  privateData,
  onChangeLang,
  onToggleTheme,
  onPrivateUpdate,
  onToast,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const errMsg = lang === 'ar' ? 'تعذر تنفيذ العملية، حاول مرة أخرى' : lang === 'fr' ? 'Action impossible, réessayez' : 'Action failed, please try again';

  const togglePref = async (key: 'notifLikes' | 'notifComments' | 'notifFollows' | 'notifMessages' | 'notifReplies' | 'notifStories') => {
    const prev = privateData;
    const val = !privateData[key];
    const next = { ...privateData, [key]: val };
    onPrivateUpdate(next);
    try {
      await updateUserPrivatePrefs(currentUser.uid, { [key]: val });
    } catch {
      onPrivateUpdate(prev);
      onToast(errMsg);
    }
  };

  const handleResetPassword = async () => {
    const email = auth.currentUser?.email;
    if (!email) {
      onToast(lang === 'ar' ? 'لا يوجد بريد إلكتروني مرتبط بهذا الحساب' : 'No email linked to this account');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      onToast(t(lang, 'resetSent'));
    } catch {
      onToast(errMsg);
    }
  };

  const handleUnblock = async (id: string) => {
    try {
      await toggleBlockUser(currentUser.uid, id, true);
      onPrivateUpdate({
        ...privateData,
        blockedUserIds: privateData.blockedUserIds.filter((b) => b !== id),
      });
    } catch {
      onToast(errMsg);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteUserAccountData(currentUser.uid, currentUser.username);
      if (auth.currentUser) {
        await deleteUser(auth.currentUser).catch(() => signOut(auth));
      }
    } catch {
      onToast(errMsg);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-xl font-extrabold">{t(lang, 'settings')}</h2>

      {/* Language & Theme */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-semibold">{t(lang, 'language')}</span>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            {(['ar', 'en', 'fr'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  lang === code ? 'bg-red-600 text-white' : 'text-zinc-500'
                }`}
              >
                {code === 'ar' ? 'العربية' : code === 'fr' ? 'Français' : 'English'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <span className="text-sm font-semibold">{t(lang, 'theme')}</span>
          <button
            type="button"
            onClick={onToggleTheme}
            className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold inline-flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-red-500" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? t(lang, 'lightMode') : t(lang, 'darkMode')}</span>
          </button>
        </div>
      </div>

      {/* PWA Install Card */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
        <p className="text-sm font-semibold">{t(lang, 'installApp')}</p>
        <p className="text-xs text-zinc-500">{t(lang, 'pwaHint')}</p>
        <PWAInstallButton lang={lang} />
      </div>

      {/* Notifications Toggles */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
        <p className="text-sm font-semibold">{t(lang, 'notifPrefs')}</p>
        {(
          [
            ['notifLikes', t(lang, 'like')],
            ['notifComments', t(lang, 'comment')],
            ['notifFollows', t(lang, 'follow')],
            ['notifMessages', t(lang, 'messagesTitle')],
            ['notifReplies', t(lang, 'replyStory')],
            ['notifStories', t(lang, 'stories')],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center justify-between text-sm py-1">
            <span className="text-zinc-600 dark:text-zinc-300">{label}</span>
            <input
              type="checkbox"
              checked={!!privateData[key]}
              onChange={() => togglePref(key)}
              className="accent-red-600 w-4 h-4"
            />
          </label>
        ))}
      </div>

      {/* Blocked Accounts */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
        <p className="text-sm font-semibold">{t(lang, 'blockedAccounts')} ({(privateData.blockedUserIds || []).length})</p>
        {(privateData.blockedUserIds || []).length === 0 ? (
          <p className="text-xs text-zinc-500">—</p>
        ) : (
          <div className="space-y-2">
            {privateData.blockedUserIds.map((id) => (
              <div key={id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-zinc-50 dark:bg-zinc-950">
                <span dir="ltr" className="truncate">{id}</span>
                <button type="button" onClick={() => handleUnblock(id)} className="text-red-600 font-semibold">
                  {t(lang, 'unblockUser')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account Actions */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
        <button
          type="button"
          onClick={handleResetPassword}
          className="w-full py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <KeyRound className="w-4 h-4" />
          <span>{t(lang, 'changePassword')}</span>
        </button>
        <button
          type="button"
          onClick={() => signOut(auth)}
          className="w-full py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>{t(lang, 'signOut')}</span>
        </button>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="w-full py-2.5 rounded-xl border border-red-600/40 text-red-600 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-red-600/10"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t(lang, 'deleteAccount')}</span>
          </button>
        ) : (
          <div className="p-3 rounded-xl bg-red-600/10 border border-red-600/30 space-y-2">
            <p className="text-xs text-red-600">{t(lang, 'deleteConfirm')}</p>
            <div className="flex gap-2">
              <button type="button" onClick={handleDeleteAccount} className="px-4 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold">
                {t(lang, 'delete')}
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="px-4 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs">
                {t(lang, 'cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- Admin Moderation Panel ---------- */
export const AdminModerationView: React.FC<{ lang: Language; onToast: (m: string) => void }> = ({
  lang,
  onToast,
}) => {
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const errMsg = lang === 'ar' ? 'تعذر تحميل أو تحديث البلاغات' : lang === 'fr' ? 'Erreur lors de la mise à jour' : 'Could not update reports';

  const load = async () => {
    try {
      setReports(await listReportsAdmin());
    } catch {
      onToast(errMsg);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold flex items-center gap-2">
        <Shield className="w-5 h-5 text-red-600" />
        <span>{t(lang, 'adminPanel')}</span>
      </h2>
      {reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500">
          {t(lang, 'emptyReports')}
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-red-600">{r.targetType} · {r.reason}</span>
                <span className="text-zinc-500">{r.status}</span>
              </div>
              <p className="text-xs text-zinc-400" dir="ltr">ID: {r.targetId}</p>
              {r.details && <p className="text-sm">{r.details}</p>}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await updateReportStatus(r.id, 'reviewed');
                      onToast(lang === 'ar' ? 'تم التحديث' : 'Updated');
                      await load();
                    } catch {
                      onToast(errMsg);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Reviewed
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await updateReportStatus(r.id, 'resolved');
                      onToast(lang === 'ar' ? 'تم الحل' : 'Resolved');
                      await load();
                    } catch {
                      onToast(errMsg);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                >
                  Resolved
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
