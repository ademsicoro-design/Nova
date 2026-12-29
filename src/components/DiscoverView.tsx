import React, { useMemo, useState } from 'react';
import { MessageSquare, Search, UserCheck, UserPlus, Users } from 'lucide-react';
import { getCountryName } from '../lib/countries';
import { formatCompactCount } from '../lib/media';
import { toggleFollow } from '../lib/novaService';
import { t } from '../lib/i18n';
import type { Community, Language, Post, UserPublic } from '../types/nova';
import { UserAvatar } from './AvatarRenderer';

interface DiscoverViewProps {
  lang: Language;
  currentUser: UserPublic;
  users: UserPublic[];
  posts: Post[];
  communities: Community[];
  followingIds: string[];
  blockedUserIds: string[];
  onFollowingChange: (next: string[]) => void;
  onStartChat: (user: UserPublic) => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  lang,
  currentUser,
  users,
  posts,
  communities,
  followingIds,
  blockedUserIds,
  onFollowingChange,
  onStartChat,
}) => {
  const [queryText, setQueryText] = useState('');
  const [tab, setTab] = useState<'people' | 'posts' | 'communities'>('people');
  const blocked = new Set(blockedUserIds);
  const q = queryText.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    return users
      .filter((u) => u.uid !== currentUser.uid && !blocked.has(u.uid))
      .filter((u) => {
        if (!q) return true;
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q) ||
          (u.interests || []).some((i) => i.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const myInterests = new Set(currentUser.interests || []);
        const scoreA = (a.interests || []).filter((i) => myInterests.has(i)).length;
        const scoreB = (b.interests || []).filter((i) => myInterests.has(i)).length;
        return scoreB - scoreA || b.followersCount - a.followersCount;
      });
  }, [users, currentUser.uid, currentUser.interests, q, blockedUserIds]);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (blocked.has(p.authorId)) return false;
      if (!q) return true;
      return (
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.tags || []).some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [posts, q, blockedUserIds]);

  const filteredCommunities = useMemo(() => {
    return communities.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [communities, q]);

  const handleFollow = async (targetId: string) => {
    const isFollowing = followingIds.includes(targetId);
    const prev = followingIds;
    const next = isFollowing
      ? followingIds.filter((id) => id !== targetId)
      : [...followingIds, targetId];
    onFollowingChange(next);
    try {
      await toggleFollow(currentUser, targetId, isFollowing);
    } catch {
      onFollowingChange(prev);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{t(lang, 'discoverTitle')}</h2>
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute top-3.5 start-3.5 pointer-events-none" />
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t(lang, 'discoverPlaceholder')}
            className="w-full h-11 ps-10 pe-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:border-red-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-fit">
          {(['people', 'posts', 'communities'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === key
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {key === 'people'
                ? t(lang, 'tabPeople')
                : key === 'posts'
                  ? t(lang, 'tabPosts')
                  : t(lang, 'tabCommunities')}
            </button>
          ))}
        </div>
      </div>

      {tab === 'people' && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-500">{t(lang, 'suggestedForYou')}</h3>
          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500">
              {lang === 'ar' ? 'لا يوجد مستخدمون مطابقون حالياً.' : 'No matching profiles found.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredUsers.map((u) => {
                const isFollowing = followingIds.includes(u.uid);
                return (
                  <div
                    key={u.uid}
                    className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <UserAvatar name={u.displayName} avatarUrl={u.avatarUrl} avatarConfig={u.avatarConfig} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm truncate">{u.displayName}</p>
                        <p className="text-xs text-zinc-500" dir="ltr">@{u.username}</p>
                        <p className="text-xs text-zinc-400 mt-0.5">{getCountryName(u.country, lang)}</p>
                      </div>
                    </div>
                    {u.bio && <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2">{u.bio}</p>}
                    <div className="flex items-center gap-2 mt-auto">
                      <button
                        type="button"
                        onClick={() => handleFollow(u.uid)}
                        className={`flex-1 h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                          isFollowing
                            ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
                            : 'bg-red-600 text-white hover:bg-red-700'
                        }`}
                      >
                        {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                        <span>{isFollowing ? t(lang, 'following') : t(lang, 'follow')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartChat(u)}
                        className="h-9 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{t(lang, 'startChat')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'posts' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredPosts.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              {p.mediaUrl && p.mediaType === 'image' && (
                <img src={p.mediaUrl} alt="" className="w-full h-40 object-cover" />
              )}
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{p.authorName}</span>
                  <span>{getCountryName(p.country, lang)}</span>
                </div>
                <p className="text-sm line-clamp-3">{p.content}</p>
                {p.tags && p.tags.length > 0 && (
                  <p className="text-xs text-red-600 font-medium">{p.tags.map((tg) => `#${tg}`).join(' ')}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'communities' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredCommunities.map((c) => (
            <div key={c.id} className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span className="font-semibold text-red-600">{c.category}</span>
                <span>{getCountryName(c.country, lang)}</span>
              </div>
              <h4 className="font-bold text-base">{c.name}</h4>
              <p className="text-xs text-zinc-500 line-clamp-2">{c.description}</p>
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 pt-1 tabular-nums">
                <Users className="w-3.5 h-3.5" />
                <span>{formatCompactCount(c.membersCount)} {t(lang, 'members')}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
