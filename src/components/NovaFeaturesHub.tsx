import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Download,
  Heart,
  ImagePlus,
  Lock,
  Palette,
  Plus,
  Send,
  Sparkles,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import {
  addChallengeEntry,
  addGroupStoryChapter,
  createAcademyLesson,
  createChallenge,
  createGroupStory,
  createPost,
  createStory,
  createTimeCapsule,
  likeAcademyLesson,
  listAcademyLessons,
  listChallengeEntries,
  listChallenges,
  listGroupStories,
  listGroupStoryChapters,
  listMyTimeCapsules,
  updateUserPublicProfile,
  voteChallengeEntry,
} from '../lib/novaService';
import { NOVA_ASSETS } from '../lib/assets';
import { clampDurationMinutes, getSafeUnlockTimestamp } from '../lib/helpers';
import { compressImageFile } from '../lib/media';
import { t } from '../lib/i18n';

const hubError = (lang: Language) =>
  lang === 'ar'
    ? 'تعذر تنفيذ العملية، حاول مرة أخرى'
    : lang === 'fr'
      ? 'Action impossible, réessayez'
      : 'Action failed, please try again';
import type {
  AcademyLesson,
  AvatarConfig,
  Challenge,
  ChallengeEntry,
  GroupStory,
  GroupStoryChapter,
  Language,
  SubView,
  TimeCapsule,
  UserPublic,
} from '../types/nova';
import { DEFAULT_AVATAR_CONFIG, DigitalAvatarSvg } from './AvatarRenderer';

interface NovaFeaturesHubProps {
  lang: Language;
  activeFeature: SubView;
  currentUser: UserPublic;
  onSelectFeature: (view: SubView) => void;
  onProfileUpdated: (next: UserPublic) => void;
  onFeedChanged: () => void;
  onToast: (msg: string) => void;
}

export const NovaFeaturesHub: React.FC<NovaFeaturesHubProps> = ({
  lang,
  activeFeature,
  currentUser,
  onSelectFeature,
  onProfileUpdated,
  onFeedChanged,
  onToast,
}) => {
  const cards: { id: SubView; title: string; desc: string; icon: React.ReactNode }[] = [
    { id: 'capsule', title: t(lang, 'capsuleTitle'), desc: t(lang, 'capsuleDesc'), icon: <Clock className="w-5 h-5 text-red-600" /> },
    { id: 'group-story', title: t(lang, 'groupStoryTitle'), desc: t(lang, 'groupStoryDesc'), icon: <Users className="w-5 h-5 text-red-600" /> },
    { id: 'avatar', title: t(lang, 'avatarTitle'), desc: t(lang, 'avatarDesc'), icon: <Sparkles className="w-5 h-5 text-red-600" /> },
    { id: 'challenges', title: t(lang, 'challengesTitle'), desc: t(lang, 'challengesDesc'), icon: <Trophy className="w-5 h-5 text-red-600" /> },
    { id: 'studio', title: t(lang, 'studioTitle'), desc: t(lang, 'studioDesc'), icon: <Palette className="w-5 h-5 text-red-600" /> },
    { id: 'academy', title: t(lang, 'academyTitle'), desc: t(lang, 'academyDesc'), icon: <BookOpen className="w-5 h-5 text-red-600" /> },
  ];

  if (!activeFeature || activeFeature === 'features') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{t(lang, 'features')}</h2>
          <p className="text-sm text-zinc-500 mt-1">{t(lang, 'tagline')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectFeature(c.id)}
              className="text-start rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-red-600 p-5 space-y-3 transition-colors group"
            >
              <div className="w-11 h-11 rounded-xl bg-red-600/10 flex items-center justify-center group-hover:scale-105 transition-transform">
                {c.icon}
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-base">{c.title}</h3>
                <p className="text-xs text-zinc-500 leading-relaxed">{c.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => onSelectFeature('features')}
        className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-500 hover:text-red-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
        <span>{t(lang, 'features')}</span>
      </button>

      {activeFeature === 'capsule' && (
        <TimeCapsuleSection lang={lang} currentUser={currentUser} onToast={onToast} />
      )}
      {activeFeature === 'group-story' && (
        <GroupStorySection lang={lang} currentUser={currentUser} onToast={onToast} />
      )}
      {activeFeature === 'avatar' && (
        <AvatarStudioSection
          lang={lang}
          currentUser={currentUser}
          onProfileUpdated={onProfileUpdated}
          onToast={onToast}
        />
      )}
      {activeFeature === 'challenges' && (
        <ChallengesSection lang={lang} currentUser={currentUser} onToast={onToast} />
      )}
      {activeFeature === 'studio' && (
        <CreativeStudioSection
          lang={lang}
          currentUser={currentUser}
          onFeedChanged={onFeedChanged}
          onToast={onToast}
        />
      )}
      {activeFeature === 'academy' && (
        <AcademySection lang={lang} currentUser={currentUser} onToast={onToast} />
      )}
    </div>
  );
};

/* ---------------- 1. Time Capsule ---------------- */
const TimeCapsuleSection: React.FC<{ lang: Language; currentUser: UserPublic; onToast: (m: string) => void }> = ({
  lang,
  currentUser,
  onToast,
}) => {
  const [capsules, setCapsules] = useState<TimeCapsule[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [unlockDate, setUnlockDate] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');

  const load = async () => {
    try {
      setCapsules(await listMyTimeCapsules(currentUser.uid));
    } catch {
      onToast(hubError(lang));
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.uid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !unlockDate) return;
    const unlockAt = getSafeUnlockTimestamp(unlockDate);
    if (!unlockAt) {
      onToast(lang === 'ar' ? 'تاريخ الفتح غير صالح' : lang === 'fr' ? 'Date de déverrouillage invalide' : 'Invalid unlock date');
      return;
    }
    try {
      await createTimeCapsule({
        owner: currentUser,
        title,
        message,
        mediaUrl,
        unlockAt,
        visibility: 'private',
      });
      setTitle('');
      setMessage('');
      setUnlockDate('');
      setMediaUrl('');
      await load();
      onToast(lang === 'ar' ? 'تم حفظ الكبسولة الزمنية' : lang === 'fr' ? 'Capsule temporelle scellée' : 'Time capsule sealed');
    } catch {
      onToast(hubError(lang));
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-extrabold flex items-center gap-2">
        <Clock className="w-5 h-5 text-red-600" />
        <span>{t(lang, 'capsuleTitle')}</span>
      </h2>

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={lang === 'ar' ? 'عنوان الكبسولة' : 'Capsule title'}
          className="w-full h-11 px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
        />
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          placeholder={lang === 'ar' ? 'رسالتك إلى المستقبل...' : 'Your message to the future...'}
          className="w-full p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
        />
        <div className="flex flex-wrap items-center gap-3">
          <input
            required
            type="date"
            value={unlockDate}
            onChange={(e) => setUnlockDate(e.target.value)}
            className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
          />
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs cursor-pointer">
            <ImagePlus className="w-4 h-4 text-red-600" />
            <span>{mediaUrl ? (lang === 'ar' ? 'تم إرفاق صورة' : 'Image attached') : t(lang, 'uploadImage')}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setMediaUrl(await compressImageFile(f, 640, 0.7, 130000));
                } catch {
                  onToast(hubError(lang));
                } finally {
                  e.target.value = '';
                }
              }}
            />
          </label>
          <button type="submit" className="ms-auto px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
            {t(lang, 'save')}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {capsules.map((cap) => {
          const unlocked = Date.now() >= cap.unlockAt;
          return (
            <div key={cap.id} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                  {unlocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {unlocked ? t(lang, 'unlocked') : t(lang, 'sealedUntil')}
                </span>
                <span className="text-zinc-400 tabular-nums">
                  {new Date(cap.unlockAt).toLocaleDateString()}
                </span>
              </div>
              <h3 className="font-bold text-base">{cap.title}</h3>
              {unlocked ? (
                <>
                  <p className="text-sm text-zinc-600 dark:text-zinc-300">{cap.message}</p>
                  {cap.mediaUrl && <img src={cap.mediaUrl} alt="" className="w-full h-40 object-cover rounded-xl" />}
                </>
              ) : (
                <p className="text-xs text-zinc-500">
                  {lang === 'ar' ? 'المحتوى محفوظ ومغلق حتى تاريخ الفتح.' : 'Sealed until the chosen date.'}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- 2. Group Story ---------------- */
const GroupStorySection: React.FC<{ lang: Language; currentUser: UserPublic; onToast: (m: string) => void }> = ({
  lang,
  currentUser,
  onToast,
}) => {
  const [stories, setStories] = useState<GroupStory[]>([]);
  const [selected, setSelected] = useState<GroupStory | null>(null);
  const [chapters, setChapters] = useState<GroupStoryChapter[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [firstChapter, setFirstChapter] = useState('');
  const [chapterText, setChapterText] = useState('');

  const load = async () => {
    try {
      setStories(await listGroupStories());
    } catch {
      onToast(hubError(lang));
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openStory = async (s: GroupStory) => {
    setSelected(s);
    try {
      setChapters(await listGroupStoryChapters(s.id));
    } catch {
      onToast(hubError(lang));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !firstChapter.trim()) return;
    try {
      await createGroupStory(currentUser, newTitle, 'creative', firstChapter);
      setNewTitle('');
      setFirstChapter('');
      await load();
      onToast(lang === 'ar' ? 'تم إنشاء القصة الجماعية' : lang === 'fr' ? 'Histoire collective lancée' : 'Group story started');
    } catch {
      onToast(hubError(lang));
    }
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !chapterText.trim()) return;
    try {
      await addGroupStoryChapter(selected.id, currentUser, chapterText);
      setChapterText('');
      setChapters(await listGroupStoryChapters(selected.id));
      await load();
    } catch {
      onToast(hubError(lang));
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-extrabold flex items-center gap-2">
        <Users className="w-5 h-5 text-red-600" />
        <span>{t(lang, 'groupStoryTitle')}</span>
      </h2>

      <form onSubmit={handleCreate} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
        <input
          required
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={lang === 'ar' ? 'عنوان قصة جماعية جديدة' : 'New collaborative story title'}
          className="w-full h-10 px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
        />
        <textarea
          required
          value={firstChapter}
          onChange={(e) => setFirstChapter(e.target.value)}
          rows={2}
          placeholder={lang === 'ar' ? 'اكتب الفقرة الافتتاحية...' : 'Write the opening paragraph...'}
          className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
        />
        <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 inline-flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" />
          <span>{t(lang, 'publish')}</span>
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          {stories.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => openStory(s)}
              className={`w-full text-start p-4 rounded-2xl border transition-colors ${
                selected?.id === s.id
                  ? 'bg-red-600/10 border-red-600'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-red-600/50'
              }`}
            >
              <p className="font-bold text-sm">{s.title}</p>
              <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                {s.creatorName} · {s.chaptersCount} {lang === 'ar' ? 'فصول' : 'chapters'}
              </p>
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
          {!selected ? (
            <p className="text-xs text-zinc-500 text-center py-6">
              {lang === 'ar' ? 'اختر قصة لقراءة فصولها والمشاركة في كتابتها.' : 'Select a story to read and contribute.'}
            </p>
          ) : (
            <>
              <h3 className="font-bold text-base">{selected.title}</h3>
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {chapters.map((ch, idx) => (
                  <div key={ch.id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1">
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span className="font-semibold text-red-600">#{idx + 1} · {ch.authorName}</span>
                    </div>
                    <p className="text-sm leading-relaxed">{ch.text}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddChapter} className="flex gap-2">
                <input
                  value={chapterText}
                  onChange={(e) => setChapterText(e.target.value)}
                  placeholder={lang === 'ar' ? 'أضف فصلاً جديداً...' : 'Add the next chapter...'}
                  className="flex-1 h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
                <button type="submit" aria-label={t(lang, 'send')} className="px-4 h-10 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 3. Digital Avatar Customizer ---------------- */
const AvatarStudioSection: React.FC<{
  lang: Language;
  currentUser: UserPublic;
  onProfileUpdated: (next: UserPublic) => void;
  onToast: (m: string) => void;
}> = ({ lang, currentUser, onProfileUpdated, onToast }) => {
  const [cfg, setCfg] = useState<AvatarConfig>(currentUser.avatarConfig || DEFAULT_AVATAR_CONFIG);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (currentUser.avatarConfig) setCfg(currentUser.avatarConfig);
  }, [currentUser.avatarConfig]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateUserPublicProfile(currentUser.uid, {
        avatarConfig: cfg,
        avatarUrl: 'avatar:custom',
      });
      onProfileUpdated({ ...currentUser, avatarConfig: cfg, avatarUrl: 'avatar:custom' });
      onToast(lang === 'ar' ? 'تم حفظ شخصيتك الرقمية وتعيينها كصورة شخصية' : lang === 'fr' ? 'Avatar numérique enregistré' : 'Digital avatar saved to your profile');
    } catch {
      onToast(hubError(lang));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 items-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-48 h-48 rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <DigitalAvatarSvg config={cfg} />
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="w-full py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
        >
          {saving ? t(lang, 'loading') : t(lang, 'save')}
        </button>
      </div>

      <div className="space-y-4 text-xs">
        <SwatchRow label={lang === 'ar' ? 'الخلفية' : 'Background'} colors={['#DC2626', '#09090B', '#991B1B', '#27272A', '#FFFFFF']} value={cfg.bg} onChange={(bg) => setCfg({ ...cfg, bg })} />
        <SwatchRow label={lang === 'ar' ? 'لون البشرة' : 'Skin'} colors={['#FDE2C8', '#E0AC69', '#C68642', '#8D5524', '#5C3A21']} value={cfg.skin} onChange={(skin) => setCfg({ ...cfg, skin })} />
        <SwatchRow label={lang === 'ar' ? 'لون الشعر' : 'Hair Color'} colors={['#09090B', '#3F2718', '#7C2D12', '#DC2626', '#A1A1AA']} value={cfg.hair} onChange={(hair) => setCfg({ ...cfg, hair })} />
        <SwatchRow label={lang === 'ar' ? 'لون الملابس' : 'Outfit Color'} colors={['#09090B', '#DC2626', '#FFFFFF', '#27272A', '#52525B']} value={cfg.outfit} onChange={(outfit) => setCfg({ ...cfg, outfit })} />

        <OptionRow label={lang === 'ar' ? 'تسريحة الشعر' : 'Hair Style'} options={['short', 'curly', 'fade', 'long', 'bun'] as const} value={cfg.hairStyle} onChange={(hairStyle) => setCfg({ ...cfg, hairStyle })} />
        <OptionRow label={lang === 'ar' ? 'الملابس' : 'Outfit'} options={['hoodie', 'jacket', 'tee', 'scarf'] as const} value={cfg.outfitStyle} onChange={(outfitStyle) => setCfg({ ...cfg, outfitStyle })} />
        <OptionRow label={lang === 'ar' ? 'الإكسسوار' : 'Accessory'} options={['none', 'glasses', 'sunglasses', 'headphones', 'cap'] as const} value={cfg.accessory} onChange={(accessory) => setCfg({ ...cfg, accessory })} />
        <OptionRow label={lang === 'ar' ? 'التعبير' : 'Expression'} options={['smile', 'calm', 'confident'] as const} value={cfg.expression} onChange={(expression) => setCfg({ ...cfg, expression })} />
      </div>
    </div>
  );
};

const SwatchRow: React.FC<{ label: string; colors: string[]; value: string; onChange: (c: string) => void }> = ({ label, colors, value, onChange }) => (
  <div className="space-y-1.5">
    <p className="font-semibold text-zinc-500">{label}</p>
    <div className="flex items-center gap-2">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`${label}: ${c}`}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={`w-8 h-8 rounded-full border-2 transition-transform ${value === c ? 'border-red-600 scale-110' : 'border-zinc-300 dark:border-zinc-700'}`}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  </div>
);

function OptionRow<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="font-semibold text-zinc-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`px-3 py-1.5 rounded-lg border font-medium transition-colors ${
              value === opt
                ? 'bg-red-600 text-white border-red-600'
                : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 4. Creative Challenges ---------------- */
const ChallengesSection: React.FC<{ lang: Language; currentUser: UserPublic; onToast: (m: string) => void }> = ({
  lang,
  currentUser,
  onToast,
}) => {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [selected, setSelected] = useState<Challenge | null>(null);
  const [entries, setEntries] = useState<ChallengeEntry[]>([]);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<Challenge['category']>('photography');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');

  const load = async () => {
    try {
      setChallenges(await listChallenges());
    } catch {
      onToast(hubError(lang));
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openChallenge = async (c: Challenge) => {
    setSelected(c);
    try {
      setEntries(await listChallengeEntries(c.id));
    } catch {
      onToast(hubError(lang));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await createChallenge({ creator: currentUser, title, description: desc, category, deadline: '2027-02-15' });
      setTitle('');
      setDesc('');
      await load();
      onToast(lang === 'ar' ? 'تم نشر التحدي' : lang === 'fr' ? 'Défi publié' : 'Challenge published');
    } catch {
      onToast(hubError(lang));
    }
  };

  const handleEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !caption.trim()) return;
    try {
      await addChallengeEntry(selected.id, currentUser, caption, mediaUrl);
      setCaption('');
      setMediaUrl('');
      setEntries(await listChallengeEntries(selected.id));
      await load();
      onToast(lang === 'ar' ? 'تم إرسال مشاركتك' : lang === 'fr' ? 'Participation envoyée' : 'Entry submitted');
    } catch {
      onToast(hubError(lang));
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-extrabold flex items-center gap-2">
        <Trophy className="w-5 h-5 text-red-600" />
        <span>{t(lang, 'challengesTitle')}</span>
      </h2>

      <form onSubmit={handleCreate} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lang === 'ar' ? 'عنوان تحدٍ جديد' : 'New challenge title'}
            className="sm:col-span-2 h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as Challenge['category'])}
            className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
          >
            {(['art', 'culture', 'sports', 'photography', 'music'] as const).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder={lang === 'ar' ? 'قواعد التحدي الآمن...' : 'Safe challenge rules...'}
          className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
        />
        <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
          {t(lang, 'publish')}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          {challenges.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => openChallenge(ch)}
              className={`w-full text-start p-4 rounded-2xl border transition-colors ${
                selected?.id === ch.id ? 'bg-red-600/10 border-red-600' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <p className="text-xs text-red-600 font-semibold">{ch.category}</p>
              <p className="font-bold text-sm mt-0.5">{ch.title}</p>
              <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{ch.description}</p>
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
          {!selected ? (
            <p className="text-xs text-zinc-500 py-6 text-center">{lang === 'ar' ? 'اختر تحدياً لعرض المشاركات والتصويت.' : 'Select a challenge to view & vote.'}</p>
          ) : (
            <>
              <h3 className="font-bold text-base">{selected.title}</h3>
              <form onSubmit={handleEntry} className="space-y-2">
                <input
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={lang === 'ar' ? 'وصف مشاركتك...' : 'Describe your entry...'}
                  className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
                <div className="flex items-center gap-2">
                  <label className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs inline-flex items-center gap-1 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-red-600" />
                    <span>{mediaUrl ? (lang === 'ar' ? 'تم إرفاق صورة' : 'Image attached') : t(lang, 'uploadImage')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          setMediaUrl(await compressImageFile(f, 640, 0.7, 130000));
                        } catch {
                          onToast(hubError(lang));
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="ms-auto px-4 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
                    {t(lang, 'submitEntry')}
                  </button>
                </div>
              </form>

              <div className="space-y-2 max-h-60 overflow-y-auto pt-2">
                {entries.map((en) => (
                  <div key={en.id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">{en.authorName}</p>
                      <p className="text-xs text-zinc-500">{en.caption}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await voteChallengeEntry(selected.id, en.id);
                          setEntries(await listChallengeEntries(selected.id));
                        } catch {
                          onToast(hubError(lang));
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-red-600/10 text-red-600 text-xs font-semibold shrink-0 tabular-nums hover:bg-red-600/20"
                    >
                      {t(lang, 'vote')} · {en.votesCount}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 5. Creative Studio (HTML5 Canvas Editor) ---------------- */
const CreativeStudioSection: React.FC<{
  lang: Language;
  currentUser: UserPublic;
  onFeedChanged: () => void;
  onToast: (m: string) => void;
}> = ({ lang, currentUser, onFeedChanged, onToast }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [caption, setCaption] = useState('NOVA CREATIVE');
  const [bgColor, setBgColor] = useState('#09090B');
  const [accent, setAccent] = useState('#DC2626');
  const [filter, setFilter] = useState<'none' | 'grayscale(100%)' | 'contrast(135%)' | 'sepia(35%)'>('none');
  const [imgSrc, setImgSrc] = useState<string>('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (loadedImg?: HTMLImageElement) => {
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (loadedImg) {
        ctx.filter = filter;
        const ratio = Math.max(canvas.width / loadedImg.width, canvas.height / loadedImg.height);
        const w = loadedImg.width * ratio;
        const h = loadedImg.height * ratio;
        ctx.drawImage(loadedImg, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        ctx.filter = 'none';
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = accent;
        ctx.fillRect(48, 48, 120, 14);
        ctx.beginPath();
        ctx.arc(canvas.width - 100, 120, 68, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(220,38,38,0.22)';
        ctx.fill();
      }

      // Editorial frame
      ctx.strokeStyle = accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

      // Caption text
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = 'bold 42px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(caption.slice(0, 32), canvas.width / 2, canvas.height / 2 + 12);

      // Brand signature
      ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText('NOVA STUDIO', canvas.width / 2, canvas.height - 48);
      ctx.restore();
    };

    if (imgSrc) {
      const img = new Image();
      img.onload = () => render(img);
      img.src = imgSrc;
    } else {
      render();
    }
  }, [caption, bgColor, accent, filter, imgSrc]);

  const exportDataUrl = (quality = 0.72) => canvasRef.current?.toDataURL('image/jpeg', quality) || '';

  const handleDownload = () => {
    const dataUrl = exportDataUrl(0.85);
    if (!dataUrl) {
      onToast(hubError(lang));
      return;
    }
    const link = document.createElement('a');
    link.download = 'nova-studio.jpg';
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePublishPost = async () => {
    setBusy(true);
    try {
      const dataUrl = exportDataUrl();
      await createPost({
        author: currentUser,
        content: caption,
        mediaType: 'studio',
        mediaUrl: dataUrl,
        tags: ['studio', 'nova'],
        country: currentUser.country || 'GLOBAL',
        visibility: 'public',
      });
      onFeedChanged();
      onToast(lang === 'ar' ? 'تم نشر التصميم في الرئيسية' : lang === 'fr' ? 'Création publiée' : 'Studio artwork posted to feed');
    } catch {
      onToast(hubError(lang));
    } finally {
      setBusy(false);
    }
  };

  const handlePublishStory = async () => {
    setBusy(true);
    try {
      const dataUrl = exportDataUrl();
      await createStory({
        author: currentUser,
        caption,
        mediaType: 'studio',
        mediaUrl: dataUrl,
        bgColor,
        privacy: 'everyone',
      });
      onFeedChanged();
      onToast(lang === 'ar' ? 'تم نشر التصميم كقصة يومية' : lang === 'fr' ? 'Création ajoutée aux stories' : 'Studio artwork posted as story');
    } catch {
      onToast(hubError(lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold flex items-center gap-2">
        <Palette className="w-5 h-5 text-red-600" />
        <span>{t(lang, 'studioTitle')}</span>
      </h2>
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
        <div className="flex items-center justify-center bg-zinc-100 dark:bg-zinc-950 rounded-2xl p-4">
          <canvas ref={canvasRef} width={640} height={480} className="w-full max-w-lg rounded-xl shadow-sm" />
        </div>
        <div className="space-y-4">
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={32}
            placeholder="Text overlay"
            className="w-full h-11 px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm"
          />
          <label className="w-full h-10 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <ImagePlus className="w-4 h-4 text-red-600" />
            <span>{t(lang, 'uploadImage')}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setImgSrc(await compressImageFile(f, 720, 0.78, 160000));
                } catch {
                  onToast(hubError(lang));
                } finally {
                  e.target.value = '';
                }
              }}
            />
          </label>
          <SwatchRow label={lang === 'ar' ? 'الخلفية' : 'Background'} colors={['#09090B', '#DC2626', '#18181B', '#7F1D1D']} value={bgColor} onChange={setBgColor} />
          <SwatchRow label={lang === 'ar' ? 'الإطار' : 'Frame Accent'} colors={['#DC2626', '#FFFFFF', '#09090B', '#F87171']} value={accent} onChange={setAccent} />
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: 'none', label: 'Original' },
              { id: 'grayscale(100%)', label: 'Noir' },
              { id: 'contrast(135%)', label: 'Punch' },
              { id: 'sepia(35%)', label: 'Warm' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id as typeof filter)}
                className={`px-3 py-1.5 rounded-lg border ${filter === f.id ? 'bg-red-600 text-white border-red-600' : 'border-zinc-200 dark:border-zinc-700'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="space-y-2 pt-2">
            <button type="button" disabled={busy} onClick={handlePublishPost} className="w-full py-2.5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
              {t(lang, 'publish')} ({t(lang, 'navHome')})
            </button>
            <button type="button" disabled={busy} onClick={handlePublishStory} className="w-full py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold">
              {t(lang, 'publish')} ({t(lang, 'addStory')})
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="w-full py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JPG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- 6. NOVA Academy ---------------- */
const AcademySection: React.FC<{ lang: Language; currentUser: UserPublic; onToast: (m: string) => void }> = ({
  lang,
  currentUser,
  onToast,
}) => {
  const [lessons, setLessons] = useState<AcademyLesson[]>([]);
  const [selected, setSelected] = useState<AcademyLesson | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AcademyLesson['category']>('design');
  const [durationMin, setDurationMin] = useState(10);

  const load = async () => {
    try {
      setLessons(await listAcademyLessons());
    } catch {
      onToast(hubError(lang));
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    try {
      await createAcademyLesson({
        author: currentUser,
        title,
        summary: summary || content.slice(0, 120),
        content,
        category,
        level: 'beginner',
        durationMin: clampDurationMinutes(durationMin),
      });
      setTitle('');
      setSummary('');
      setContent('');
      await load();
      onToast(lang === 'ar' ? 'تم نشر الدرس في الأكاديمية' : lang === 'fr' ? 'Leçon publiée' : 'Lesson published');
    } catch {
      onToast(hubError(lang));
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl overflow-hidden relative h-44 bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
        <img src={NOVA_ASSETS.academyBanner} alt="NOVA Academy" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex flex-col justify-end p-5 text-white">
          <h2 className="text-2xl font-extrabold">{t(lang, 'academyTitle')}</h2>
          <p className="text-xs text-zinc-200 mt-1">{t(lang, 'academyDesc')}</p>
        </div>
      </div>

      <form onSubmit={handlePublish} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={lang === 'ar' ? 'عنوان الدرس' : 'Lesson title'} className="sm:col-span-2 h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm" />
          <select value={category} onChange={(e) => setCategory(e.target.value as AcademyLesson['category'])} className="h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
            {(['design', 'code', 'language', 'photo', 'culture', 'wellness', 'music'] as const).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={lang === 'ar' ? 'ملخص قصير' : 'Short summary'} className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm" />
        <textarea required value={content} onChange={(e) => setContent(e.target.value)} rows={3} placeholder={lang === 'ar' ? 'محتوى الدرس أو المهارة...' : 'Full lesson content...'} className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm" />
        <div className="flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-500">
            <span>{lang === 'ar' ? 'المدة (دقيقة)' : lang === 'fr' ? 'Durée (min)' : 'Duration (min)'}</span>
            <input
              type="number"
              min={1}
              max={180}
              aria-label={lang === 'ar' ? 'مدة الدرس بالدقائق' : 'Lesson duration in minutes'}
              value={durationMin}
              onChange={(e) => setDurationMin(clampDurationMinutes(Number(e.target.value)))}
              className="w-20 h-9 px-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 tabular-nums"
            />
          </label>
          <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
            {t(lang, 'createLesson')}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {lessons.map((l) => (
          <div key={l.id} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span className="font-semibold text-red-600">{l.category}</span>
              <span className="tabular-nums">{l.durationMin} min</span>
            </div>
            <h3 className="font-bold text-base">{l.title}</h3>
            <p className="text-xs text-zinc-500">{l.summary}</p>
            {selected?.id === l.id && (
              <p className="text-sm text-zinc-700 dark:text-zinc-200 pt-2 border-t border-zinc-100 dark:border-zinc-800 leading-relaxed whitespace-pre-wrap">
                {l.content}
              </p>
            )}
            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={() => setSelected(selected?.id === l.id ? null : l)} className="text-xs font-semibold text-red-600 hover:underline">
                {selected?.id === l.id ? t(lang, 'close') : lang === 'ar' ? 'قراءة الدرس' : 'Read lesson'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await likeAcademyLesson(l.id);
                    await load();
                  } catch {
                    onToast(hubError(lang));
                  }
                }}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-600 tabular-nums"
              >
                <Heart className="w-3.5 h-3.5" />
                <span>{l.likesCount}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
