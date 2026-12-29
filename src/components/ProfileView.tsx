import React, { useEffect, useState } from 'react';
import {
  Camera,
  Edit3,
  Globe2,
  Settings,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { COUNTRIES, INTEREST_OPTIONS, getCountryName } from '../lib/countries';
import { NOVA_ASSETS } from '../lib/assets';
import { compressImageFile, formatCompactCount } from '../lib/media';
import { updateUserPublicProfile } from '../lib/novaService';
import { t } from '../lib/i18n';
import type { Language, Post, SubView, UserPrivate, UserPublic } from '../types/nova';
import { UserAvatar } from './AvatarRenderer';

interface ProfileViewProps {
  lang: Language;
  currentUser: UserPublic;
  privateData: UserPrivate;
  posts: Post[];
  isAdmin: boolean;
  onProfileUpdated: (next: UserPublic) => void;
  onOpenSubView: (view: SubView) => void;
  onToast: (msg: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  lang,
  currentUser,
  privateData,
  posts,
  isAdmin,
  onProfileUpdated,
  onOpenSubView,
  onToast,
}) => {
  const [tab, setTab] = useState<'posts' | 'media' | 'saved'>('posts');
  const [showEdit, setShowEdit] = useState(false);

  const [firstName, setFirstName] = useState(currentUser.firstName);
  const [lastName, setLastName] = useState(currentUser.lastName);
  const [bio, setBio] = useState(currentUser.bio || '');
  const [country, setCountry] = useState(currentUser.country || 'DZ');
  const [city, setCity] = useState(currentUser.city || '');
  const [showCity, setShowCity] = useState(!!currentUser.showCity);
  const [privacyProfile, setPrivacyProfile] = useState(currentUser.privacyProfile);
  const [allowMessagesFrom, setAllowMessagesFrom] = useState(currentUser.allowMessagesFrom);
  const [teenSafeMode, setTeenSafeMode] = useState(!!currentUser.teenSafeMode);
  const [interests, setInterests] = useState<string[]>(currentUser.interests || []);
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(currentUser.coverUrl || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (showEdit) {
      setFirstName(currentUser.firstName);
      setLastName(currentUser.lastName);
      setBio(currentUser.bio || '');
      setCountry(currentUser.country || 'DZ');
      setCity(currentUser.city || '');
      setShowCity(!!currentUser.showCity);
      setPrivacyProfile(currentUser.privacyProfile);
      setAllowMessagesFrom(currentUser.allowMessagesFrom);
      setTeenSafeMode(!!currentUser.teenSafeMode);
      setInterests(currentUser.interests || []);
      setAvatarUrl(currentUser.avatarUrl || '');
      setCoverUrl(currentUser.coverUrl || '');
    }
  }, [showEdit, currentUser]);

  const myPosts = posts.filter((p) => p.authorId === currentUser.uid);
  const myMediaPosts = myPosts.filter((p) => p.mediaUrl && p.mediaType !== 'none');
  const savedSet = new Set(privateData.savedPostIds || []);
  const savedPosts = posts.filter((p) => savedSet.has(p.id));

  const displayed = tab === 'posts' ? myPosts : tab === 'media' ? myMediaPosts : savedPosts;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'avatar' | 'cover') => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(
        file,
        target === 'cover' ? 900 : 380,
        0.7,
        target === 'cover' ? 140000 : 95000
      );
      if (target === 'avatar') setAvatarUrl(compressed);
      else setCoverUrl(compressed);
    } catch {
      onToast(lang === 'ar' ? 'تعذرت معالجة الصورة' : lang === 'fr' ? 'Impossible de traiter l’image' : 'Could not process image');
    } finally {
      e.target.value = '';
    }
  };

  const toggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : prev.length < 8 ? [...prev, tag] : prev
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim() || currentUser.displayName;
      const updates = {
        firstName: firstName.trim().slice(0, 50),
        lastName: lastName.trim().slice(0, 50),
        displayName: displayName.slice(0, 100),
        bio: bio.trim().slice(0, 300),
        country,
        city: city.trim().slice(0, 60),
        showCity,
        privacyProfile,
        allowMessagesFrom,
        teenSafeMode,
        interests,
        avatarUrl,
        coverUrl,
      };
      await updateUserPublicProfile(currentUser.uid, updates);
      onProfileUpdated({ ...currentUser, ...updates });
      setShowEdit(false);
      onToast(lang === 'ar' ? 'تم تحديث الملف الشخصي' : lang === 'fr' ? 'Profil mis à jour' : 'Profile updated');
    } catch {
      onToast(lang === 'ar' ? 'تعذر حفظ التعديلات، حاول مرة أخرى' : lang === 'fr' ? 'Impossible d’enregistrer le profil' : 'Could not save profile changes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Profile Card */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="relative h-36 sm:h-48 bg-zinc-900 overflow-hidden">
          <img
            src={currentUser.coverUrl || NOVA_ASSETS.worldCover}
            alt="Cover"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        </div>

        <div className="px-5 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 relative z-10">
            <div className="ring-4 ring-white dark:ring-zinc-900 rounded-full w-fit">
              <UserAvatar
                name={currentUser.displayName}
                avatarUrl={currentUser.avatarUrl}
                avatarConfig={currentUser.avatarConfig}
                size="xl"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenSubView('avatar')}
                className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Sparkles className="w-3.5 h-3.5 text-red-600" />
                <span>{t(lang, 'avatarTitle')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowEdit(true)}
                className="px-3.5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{t(lang, 'editProfile')}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSubView('settings')}
                aria-label={t(lang, 'settings')}
                className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Settings className="w-4 h-4" />
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onOpenSubView('admin')}
                  className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-700"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>{t(lang, 'adminPanel')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div>
              <h2 className="text-xl font-extrabold">{currentUser.displayName}</h2>
              <p className="text-sm text-zinc-500" dir="ltr">@{currentUser.username}</p>
            </div>
            {currentUser.bio && (
              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-xl">
                {currentUser.bio}
              </p>
            )}
            <div className="flex items-center gap-2 text-xs text-zinc-500 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Globe2 className="w-3.5 h-3.5 text-red-600" />
                {getCountryName(currentUser.country, lang)}
              </span>
              {currentUser.showCity && currentUser.city && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{currentUser.city}</span>
                </>
              )}
              {currentUser.teenSafeMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-600 font-medium">{t(lang, 'teenSafeMode')}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-6 pt-3 text-sm tabular-nums">
              <div>
                <span className="font-extrabold">{formatCompactCount(myPosts.length)}</span>{' '}
                <span className="text-zinc-500 text-xs">{t(lang, 'posts')}</span>
              </div>
              <div>
                <span className="font-extrabold">{formatCompactCount(currentUser.followersCount || 0)}</span>{' '}
                <span className="text-zinc-500 text-xs">{t(lang, 'followers')}</span>
              </div>
              <div>
                <span className="font-extrabold">{formatCompactCount(currentUser.followingCount || 0)}</span>{' '}
                <span className="text-zinc-500 text-xs">{t(lang, 'followingCount')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-fit">
        {(['posts', 'media', 'saved'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === key
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {key === 'posts' ? t(lang, 'posts') : key === 'media' ? t(lang, 'media') : t(lang, 'savedTab')}
          </button>
        ))}
      </div>

      {/* Profile Content Grid */}
      {displayed.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500">
          {t(lang, 'noPostsYet')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {displayed.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden"
            >
              {p.mediaUrl && p.mediaType === 'image' && (
                <img src={p.mediaUrl} alt="" className="w-full h-44 object-cover" />
              )}
              <div className="p-4 space-y-1.5">
                <p className="text-xs text-zinc-500">{getCountryName(p.country, lang)}</p>
                <p className="text-sm line-clamp-3">{p.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">{t(lang, 'editProfile')}</h3>
              <button
                type="button"
                aria-label={t(lang, 'close')}
                onClick={() => setShowEdit(false)}
                className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="relative h-20 rounded-xl bg-zinc-900 overflow-hidden border border-zinc-200 dark:border-zinc-800">
                <img
                  src={coverUrl || NOVA_ASSETS.worldCover}
                  alt=""
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-2 start-2 ring-2 ring-white dark:ring-zinc-900 rounded-full">
                  <UserAvatar
                    name={firstName || currentUser.displayName}
                    avatarUrl={avatarUrl}
                    avatarConfig={currentUser.avatarConfig}
                    size="md"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <label className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800">
                  <Camera className="w-4 h-4 text-red-600" />
                  <span>{lang === 'ar' ? 'الصورة الشخصية' : 'Avatar photo'}</span>
                  <input type="file" accept="image/*" onChange={(e) => handleUpload(e, 'avatar')} className="hidden" />
                </label>
                <label className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800">
                  <Camera className="w-4 h-4 text-zinc-500" />
                  <span>{lang === 'ar' ? 'صورة الغلاف' : 'Cover photo'}</span>
                  <input type="file" accept="image/*" onChange={(e) => handleUpload(e, 'cover')} className="hidden" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder={t(lang, 'firstName')}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              />
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder={t(lang, 'lastName')}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              />
            </div>

            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder={t(lang, 'bio')}
              className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.name[lang]}</option>
                ))}
              </select>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t(lang, 'cityOptional')}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
              />
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center justify-between gap-3 py-1">
                <span>{t(lang, 'showCityPublic')}</span>
                <input type="checkbox" checked={showCity} onChange={(e) => setShowCity(e.target.checked)} className="accent-red-600 w-4 h-4" />
              </label>
              <label className="flex items-center justify-between gap-3 py-1">
                <span>{t(lang, 'teenSafeMode')}</span>
                <input type="checkbox" checked={teenSafeMode} onChange={(e) => setTeenSafeMode(e.target.checked)} className="accent-red-600 w-4 h-4" />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <select
                value={privacyProfile}
                onChange={(e) => setPrivacyProfile(e.target.value as 'public' | 'followers' | 'private')}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
              >
                <option value="public">{t(lang, 'visibilityPublic')}</option>
                <option value="followers">{t(lang, 'visibilityFollowers')}</option>
                <option value="private">{lang === 'ar' ? 'خاص' : 'Private'}</option>
              </select>
              <select
                value={allowMessagesFrom}
                onChange={(e) => setAllowMessagesFrom(e.target.value as 'everyone' | 'followers' | 'none')}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
              >
                <option value="everyone">{t(lang, 'storyPrivacyEveryone')}</option>
                <option value="followers">{t(lang, 'storyPrivacyFollowers')}</option>
                <option value="none">{lang === 'ar' ? 'لا أحد' : 'None'}</option>
              </select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-zinc-500">
                {lang === 'ar' ? 'الاهتمامات' : 'Interests'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_OPTIONS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      interests.includes(tag)
                        ? 'bg-red-600 text-white border-red-600'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowEdit(false)} className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold">
                {t(lang, 'cancel')}
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50">
                {saving ? t(lang, 'loading') : t(lang, 'save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
