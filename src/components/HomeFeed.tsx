import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Eye,
  Flag,
  Globe2,
  Heart,
  ImagePlus,
  MessageCircle,
  MessageSquare,
  Palette,
  Plus,
  Send,
  Share2,
  Trash2,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import {
  addComment,
  addStoryReply,
  createPost,
  createStory,
  deletePost,
  incrementPostShare,
  incrementStoryView,
  isPostLikedByUser,
  listComments,
  listStoryReplies,
  seedStarterGlobalContent,
  toggleFollow,
  toggleLikePost,
  toggleSavePost,
} from '../lib/novaService';
import { COUNTRIES, getCountryName } from '../lib/countries';
import { parseTagsInput } from '../lib/helpers';
import { compressImageFile, formatCompactCount, formatRelativeTime, isValidHttpOrLocalUrl } from '../lib/media';
import { t } from '../lib/i18n';
import type { Language, Post, PostComment, Story, StoryReply, UserPrivate, UserPublic } from '../types/nova';
import { UserAvatar } from './AvatarRenderer';

interface HomeFeedProps {
  lang: Language;
  currentUser: UserPublic;
  privateData: UserPrivate;
  posts: Post[];
  stories: Story[];
  users: UserPublic[];
  followingIds: string[];
  onRefresh: () => void;
  onOpenStudio: () => void;
  onOpenReport: (targetType: 'post' | 'user', targetId: string) => void;
  onOpenChatWith: (userId: string) => void;
  onToast: (msg: string) => void;
  onFollowingChange: (next: string[]) => void;
  onSavedChange: (next: string[]) => void;
}

export const HomeFeed: React.FC<HomeFeedProps> = ({
  lang,
  currentUser,
  privateData,
  posts,
  stories,
  users,
  followingIds,
  onRefresh,
  onOpenStudio,
  onOpenReport,
  onOpenChatWith,
  onToast,
  onFollowingChange,
  onSavedChange,
}) => {
  const [feedMode, setFeedMode] = useState<'all' | 'following'>('all');
  const [composerText, setComposerText] = useState('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [mediaUrl, setMediaUrl] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [postCountry, setPostCountry] = useState(currentUser.country || 'GLOBAL');
  const [visibility, setVisibility] = useState<'public' | 'followers'>('public');
  const [showVideoInput, setShowVideoInput] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Story modal state
  const [showStoryCreate, setShowStoryCreate] = useState(false);
  const [storyCaption, setStoryCaption] = useState('');
  const [storyMediaUrl, setStoryMediaUrl] = useState('');
  const [storyBg, setStoryBg] = useState('#DC2626');
  const [storyPrivacy, setStoryPrivacy] = useState<'everyone' | 'followers' | 'close'>('everyone');
  const [activeStory, setActiveStory] = useState<Story | null>(null);
  const [storyReplies, setStoryReplies] = useState<StoryReply[]>([]);
  const [replyText, setReplyText] = useState('');

  // Comments & likes state
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [likeDeltas, setLikeDeltas] = useState<Record<string, number>>({});
  const [openCommentsPost, setOpenCommentsPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  const blockedSet = new Set(privateData.blockedUserIds || []);
  const savedSet = new Set(privateData.savedPostIds || []);

  const resolveAvatarConfig = (uid: string) => {
    if (uid === currentUser.uid) return currentUser.avatarConfig;
    return users.find((u) => u.uid === uid)?.avatarConfig;
  };

  const visiblePosts = posts.filter((p) => {
    if (blockedSet.has(p.authorId)) return false;
    if (feedMode === 'following') {
      return p.authorId === currentUser.uid || followingIds.includes(p.authorId);
    }
    return true;
  });

  useEffect(() => {
    let active = true;
    const checkLikes = async () => {
      const checks = await Promise.all(
        visiblePosts.slice(0, 20).map(async (p) => [p.id, await isPostLikedByUser(p.id, currentUser.uid)] as const)
      );
      if (!active) return;
      const next: Record<string, boolean> = {};
      checks.forEach(([id, val]) => {
        next[id] = val;
      });
      setLikedMap((prev) => ({ ...prev, ...next }));
    };
    if (visiblePosts.length > 0) checkLikes();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts.length, currentUser.uid]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>, target: 'post' | 'story') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.72, 145000);
      if (target === 'post') {
        setMediaType('image');
        setMediaUrl(compressed);
        setShowVideoInput(false);
      } else {
        setStoryMediaUrl(compressed);
      }
    } catch {
      onToast(lang === 'ar' ? 'تعذّرت معالجة الصورة' : 'Could not process image');
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim() && !mediaUrl) return;
    setPublishing(true);
    try {
      const tags = parseTagsInput(tagsInput, 8);
      await createPost({
        author: currentUser,
        content: composerText,
        mediaType: mediaUrl ? mediaType : 'none',
        mediaUrl: mediaUrl || '',
        tags,
        country: postCountry,
        visibility,
      });
      setComposerText('');
      setMediaUrl('');
      setMediaType('none');
      setTagsInput('');
      setShowVideoInput(false);
      onRefresh();
      onToast(lang === 'ar' ? 'تم نشر المنشور بنجاح' : 'Post published');
    } catch {
      onToast(lang === 'ar' ? 'تعذّر نشر المنشور، حاول مرة أخرى' : 'Could not publish post');
    } finally {
      setPublishing(false);
    }
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyCaption.trim() && !storyMediaUrl) return;
    setPublishing(true);
    try {
      await createStory({
        author: currentUser,
        caption: storyCaption,
        mediaType: storyMediaUrl ? 'image' : 'text',
        mediaUrl: storyMediaUrl,
        bgColor: storyBg,
        privacy: storyPrivacy,
      });
      setStoryCaption('');
      setStoryMediaUrl('');
      setShowStoryCreate(false);
      onRefresh();
      onToast(lang === 'ar' ? 'تم نشر القصة اليومية' : 'Story posted');
    } catch {
      onToast(lang === 'ar' ? 'تعذّر نشر القصة' : 'Could not publish story');
    } finally {
      setPublishing(false);
    }
  };

  const openStory = async (story: Story) => {
    setActiveStory(story.authorId !== currentUser.uid ? { ...story, viewsCount: (story.viewsCount || 0) + 1 } : story);
    setStoryReplies([]);
    if (story.authorId !== currentUser.uid) {
      incrementStoryView(story.id);
    }
    try {
      const list = await listStoryReplies(story.id);
      setStoryReplies(list);
    } catch {
      onToast(lang === 'ar' ? 'تعذّر تحميل ردود القصة' : 'Could not load story replies');
    }
  };

  const handleSendStoryReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory || !replyText.trim()) return;
    try {
      await addStoryReply(activeStory, currentUser, replyText);
      setReplyText('');
      const list = await listStoryReplies(activeStory.id);
      setStoryReplies(list);
      onToast(lang === 'ar' ? 'تم إرسال الرد' : 'Reply sent');
    } catch {
      onToast(lang === 'ar' ? 'تعذّر إرسال الرد' : 'Could not send reply');
    }
  };

  const handleLike = async (post: Post) => {
    const currently = !!likedMap[post.id];
    setLikedMap((prev) => ({ ...prev, [post.id]: !currently }));
    setLikeDeltas((prev) => ({ ...prev, [post.id]: (prev[post.id] || 0) + (currently ? -1 : 1) }));
    try {
      await toggleLikePost(post, currentUser, currently);
    } catch {
      setLikedMap((prev) => ({ ...prev, [post.id]: currently }));
      setLikeDeltas((prev) => ({ ...prev, [post.id]: (prev[post.id] || 0) + (currently ? 1 : -1) }));
      onToast(lang === 'ar' ? 'تعذّر تحديث الإعجاب' : 'Could not update like');
    }
  };

  const handleOpenComments = async (post: Post) => {
    setOpenCommentsPost(post);
    setLoadingComments(true);
    try {
      setComments(await listComments(post.id));
    } catch {
      onToast(lang === 'ar' ? 'تعذّر تحميل التعليقات' : 'Could not load comments');
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openCommentsPost || !commentText.trim()) return;
    try {
      await addComment(openCommentsPost, currentUser, commentText);
      setCommentText('');
      setComments(await listComments(openCommentsPost.id));
      onRefresh();
    } catch {
      onToast(lang === 'ar' ? 'تعذّر إضافة التعليق' : 'Could not add comment');
    }
  };

  const handleSave = async (postId: string) => {
    const isSaved = savedSet.has(postId);
    const next = isSaved
      ? privateData.savedPostIds.filter((id) => id !== postId)
      : [...privateData.savedPostIds, postId];
    onSavedChange(next);
    try {
      await toggleSavePost(currentUser.uid, postId, isSaved);
    } catch {
      onSavedChange(privateData.savedPostIds);
      onToast(lang === 'ar' ? 'تعذّر حفظ المنشور' : 'Could not save post');
    }
  };

  const handleShare = async (post: Post) => {
    const shareUrl = `${window.location.origin}/?post=${post.id}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    try {
      await incrementPostShare(post.id);
      onToast(t(lang, 'sharedCopied'));
    } catch {
      onToast(t(lang, 'sharedCopied'));
    }
  };

  const handleFollowToggle = async (targetId: string) => {
    const isFollowing = followingIds.includes(targetId);
    const next = isFollowing
      ? followingIds.filter((id) => id !== targetId)
      : [...followingIds, targetId];
    onFollowingChange(next);
    try {
      await toggleFollow(currentUser, targetId, isFollowing);
    } catch {
      onFollowingChange(followingIds);
      onToast(lang === 'ar' ? 'تعذّر تحديث المتابعة' : 'Could not update follow');
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedStarterGlobalContent(currentUser);
      onRefresh();
      onToast(lang === 'ar' ? 'تمت إضافة المحتوى العالمي' : 'Starter content loaded');
    } catch {
      onToast(lang === 'ar' ? 'تعذّرت إضافة المحتوى التجريبي' : 'Could not load starter content');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Daily Stories Strip */}
      <section className="pt-1">
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2">
          <button
            type="button"
            onClick={() => setShowStoryCreate(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 w-18 group"
          >
            <div className="relative w-16 h-16 rounded-2xl border-2 border-dashed border-red-600/70 bg-red-600/5 flex items-center justify-center group-hover:bg-red-600/10 transition-colors">
              <Plus className="w-6 h-6 text-red-600" />
            </div>
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 truncate max-w-[72px]">
              {t(lang, 'addStory')}
            </span>
          </button>

          {stories.filter((s) => !blockedSet.has(s.authorId)).map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => openStory(story)}
              className="flex flex-col items-center gap-1.5 shrink-0 w-18 group"
            >
              <div className="p-[2px] rounded-2xl bg-gradient-to-tr from-red-600 to-zinc-900 dark:to-white">
                <div className="w-15 h-15 rounded-[14px] overflow-hidden bg-zinc-900 flex items-center justify-center">
                  {story.mediaUrl ? (
                    <img src={story.mediaUrl} alt={story.authorName} className="w-full h-full object-cover" />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center p-1.5 text-center text-[10px] font-bold text-white leading-tight"
                      style={{ backgroundColor: story.bgColor || '#DC2626' }}
                    >
                      {story.caption.slice(0, 26)}
                    </div>
                  )}
                </div>
              </div>
              <span className="text-xs text-zinc-600 dark:text-zinc-300 truncate max-w-[72px]">
                {story.authorName.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Post Composer */}
      <form
        onSubmit={handlePublishPost}
        className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 space-y-3"
      >
        <div className="flex gap-3">
          <UserAvatar
            name={currentUser.displayName}
            avatarUrl={currentUser.avatarUrl}
            avatarConfig={currentUser.avatarConfig}
            size="md"
          />
          <div className="flex-1 min-w-0 space-y-2.5">
            <textarea
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              rows={2}
              maxLength={1500}
              placeholder={t(lang, 'whatsNew')}
              className="w-full bg-transparent text-sm sm:text-base resize-none focus:outline-none placeholder:text-zinc-400"
            />

            {mediaType === 'image' && mediaUrl && (
              <div className="relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 max-h-64">
                <img src={mediaUrl} alt="Upload preview" className="w-full h-full max-h-64 object-cover" />
                <button
                  type="button"
                  onClick={() => { setMediaUrl(''); setMediaType('none'); }}
                  aria-label={t(lang, 'close')}
                  className="absolute top-2 end-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {showVideoInput && (
              <input
                type="url"
                dir="ltr"
                value={mediaUrl}
                onChange={(e) => { setMediaType('video'); setMediaUrl(e.target.value); }}
                placeholder="https://... (.mp4 / video link)"
                className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs focus:outline-none focus:border-red-600"
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder={t(lang, 'tagsPlaceholder')}
                className="h-9 px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-red-600"
              />
              <div className="flex items-center gap-2">
                <select
                  value={postCountry}
                  onChange={(e) => setPostCountry(e.target.value)}
                  className="flex-1 h-9 px-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-red-600"
                >
                  <option value="GLOBAL">{getCountryName('GLOBAL', lang)}</option>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name[lang]}
                    </option>
                  ))}
                </select>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
                  className="h-9 px-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-red-600"
                >
                  <option value="public">{t(lang, 'visibilityPublic')}</option>
                  <option value="followers">{t(lang, 'visibilityFollowers')}</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800 gap-2">
          <div className="flex items-center gap-1">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer transition-colors">
              <ImagePlus className="w-4 h-4 text-red-600" />
              <span className="hidden sm:inline">{t(lang, 'uploadImage')}</span>
              <input type="file" accept="image/*" onChange={(e) => handleImagePick(e, 'post')} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => {
                setShowVideoInput((v) => !v);
                if (!showVideoInput) setMediaType('video');
                else { setMediaType('none'); setMediaUrl(''); }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium transition-colors"
            >
              <Video className="w-4 h-4 text-zinc-500" />
              <span className="hidden sm:inline">{t(lang, 'videoUrl')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenStudio}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium transition-colors"
            >
              <Palette className="w-4 h-4 text-zinc-500" />
              <span className="hidden sm:inline">{t(lang, 'studioCreate')}</span>
            </button>
          </div>
          <button
            type="submit"
            disabled={publishing || (!composerText.trim() && !mediaUrl)}
            className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {publishing ? t(lang, 'loading') : t(lang, 'publish')}
          </button>
        </div>
      </form>

      {/* Feed Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-fit">
        <button
          type="button"
          onClick={() => setFeedMode('all')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            feedMode === 'all'
              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          {t(lang, 'allPosts')}
        </button>
        <button
          type="button"
          onClick={() => setFeedMode('following')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            feedMode === 'following'
              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          {t(lang, 'followingFeed')}
        </button>
      </div>

      {/* Posts Feed */}
      {visiblePosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-10 text-center space-y-4">
          <Globe2 className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t(lang, 'noPostsYet')}</p>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {seeding ? t(lang, 'loading') : t(lang, 'loadSampleContent')}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const isLiked = !!likedMap[post.id];
            const displayLikes = Math.max(0, (post.likesCount || 0) + (likeDeltas[post.id] || 0));
            const isSaved = savedSet.has(post.id);
            const isMine = post.authorId === currentUser.uid;
            const isFollowing = followingIds.includes(post.authorId);

            return (
              <article
                key={post.id}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden"
              >
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      name={post.authorName}
                      avatarUrl={post.authorAvatar}
                      avatarConfig={resolveAvatarConfig(post.authorId)}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm truncate">{post.authorName}</span>
                        <span className="text-xs text-zinc-500" dir="ltr">@{post.authorUsername}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-500 mt-0.5">
                        <span>{getCountryName(post.country, lang)}</span>
                        {post.city && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{post.city}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatRelativeTime(post.createdAt, lang)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isMine && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleFollowToggle(post.authorId)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            isFollowing
                              ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                              : 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-red-600 dark:hover:bg-red-600 dark:hover:text-white'
                          }`}
                        >
                          {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                          <span className="hidden sm:inline">{isFollowing ? t(lang, 'following') : t(lang, 'follow')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenChatWith(post.authorId)}
                          aria-label={t(lang, 'startChat')}
                          className="w-9 h-9 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 hover:text-red-600 flex items-center justify-center transition-colors"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {isMine ? (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deletePost(post.id, currentUser.uid);
                            onRefresh();
                            onToast(lang === 'ar' ? 'تم حذف المنشور' : 'Post deleted');
                          } catch {
                            onToast(lang === 'ar' ? 'تعذّر حذف المنشور' : 'Could not delete post');
                          }
                        }}
                        aria-label={t(lang, 'delete')}
                        className="w-9 h-9 rounded-lg hover:bg-red-600/10 text-zinc-400 hover:text-red-600 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenReport('post', post.id)}
                        aria-label={t(lang, 'report')}
                        className="w-9 h-9 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-red-600 flex items-center justify-center transition-colors"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {post.content && (
                  <p className="px-4 pb-3 text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                    {post.content}
                  </p>
                )}

                {post.tags && post.tags.length > 0 && (
                  <div className="px-4 pb-3 flex items-center gap-2 flex-wrap text-xs text-red-600 dark:text-red-400 font-medium">
                    {post.tags.map((tag) => (
                      <span key={tag}>#{tag}</span>
                    ))}
                  </div>
                )}

                {post.mediaUrl && isValidHttpOrLocalUrl(post.mediaUrl) && (
                  <div className="bg-zinc-100 dark:bg-zinc-950 border-y border-zinc-100 dark:border-zinc-800">
                    {post.mediaType === 'video' ? (
                      <video
                        src={post.mediaUrl}
                        controls
                        preload="metadata"
                        className="w-full max-h-[420px] bg-black"
                      />
                    ) : (
                      <img
                        src={post.mediaUrl}
                        alt={post.content.slice(0, 40) || 'NOVA post'}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full max-h-[460px] object-cover"
                      />
                    )}
                  </div>
                )}

                <div className="px-3 py-2 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleLike(post)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        isLiked ? 'text-red-600 bg-red-600/10' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-red-600' : ''}`} />
                      <span className="tabular-nums">{formatCompactCount(displayLikes)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenComments(post)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span className="tabular-nums">{formatCompactCount(post.commentsCount || 0)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShare(post)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                      <span className="tabular-nums">{formatCompactCount(post.sharesCount || 0)}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSave(post.id)}
                    aria-label={t(lang, 'bookmark')}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      isSaved ? 'text-red-600 bg-red-600/10' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-red-600' : ''}`} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Story Modal */}
      {showStoryCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePublishStory}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">{t(lang, 'addStory')}</h3>
              <button
                type="button"
                onClick={() => setShowStoryCreate(false)}
                aria-label={t(lang, 'close')}
                className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="relative h-56 rounded-2xl overflow-hidden flex items-center justify-center p-5 text-center text-white"
              style={{ backgroundColor: storyBg }}
            >
              {storyMediaUrl ? (
                <img src={storyMediaUrl} alt="Story" className="absolute inset-0 w-full h-full object-cover" />
              ) : null}
              <textarea
                value={storyCaption}
                onChange={(e) => setStoryCaption(e.target.value)}
                rows={3}
                maxLength={300}
                placeholder={t(lang, 'whatsNew')}
                className="relative z-10 w-full bg-black/40 backdrop-blur-xs rounded-xl p-3 text-white text-sm text-center placeholder:text-white/75 focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {['#DC2626', '#09090B', '#991B1B', '#27272A'].map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={color}
                    onClick={() => setStoryBg(color)}
                    className={`w-7 h-7 rounded-full border-2 ${storyBg === color ? 'border-white ring-2 ring-red-600' : 'border-transparent'}`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer">
                <ImagePlus className="w-4 h-4 text-red-600" />
                <span>{t(lang, 'uploadImage')}</span>
                <input type="file" accept="image/*" onChange={(e) => handleImagePick(e, 'story')} className="hidden" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <select
                value={storyPrivacy}
                onChange={(e) => setStoryPrivacy(e.target.value as 'everyone' | 'followers' | 'close')}
                className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
              >
                <option value="everyone">{t(lang, 'storyPrivacyEveryone')}</option>
                <option value="followers">{t(lang, 'storyPrivacyFollowers')}</option>
                <option value="close">{t(lang, 'storyPrivacyClose')}</option>
              </select>
              <span className="text-xs text-zinc-500">{t(lang, 'storyExpires')}</span>
            </div>

            <button
              type="submit"
              disabled={publishing || (!storyCaption.trim() && !storyMediaUrl)}
              className="w-full py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
            >
              {publishing ? t(lang, 'loading') : t(lang, 'publish')}
            </button>
          </form>
        </div>
      )}

      {/* Story Viewer Modal */}
      {activeStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="w-full max-w-sm rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800 text-white flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <div className="flex items-center gap-2.5">
                <UserAvatar
                  name={activeStory.authorName}
                  avatarUrl={activeStory.authorAvatar}
                  avatarConfig={resolveAvatarConfig(activeStory.authorId)}
                  size="sm"
                />
                <div>
                  <p className="text-sm font-bold leading-none">{activeStory.authorName}</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-2 tabular-nums">
                    <span>{t(lang, 'storyExpires')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {formatCompactCount(activeStory.viewsCount || 0)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label={t(lang, 'close')}
                className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="relative flex-1 min-h-[280px] flex items-center justify-center p-6 text-center"
              style={{ backgroundColor: activeStory.bgColor || '#DC2626' }}
            >
              {activeStory.mediaUrl && (
                <img src={activeStory.mediaUrl} alt="Story" className="absolute inset-0 w-full h-full object-cover" />
              )}
              {activeStory.caption && (
                <p className="relative z-10 text-lg font-bold bg-black/50 px-4 py-2 rounded-xl">
                  {activeStory.caption}
                </p>
              )}
            </div>

            {storyReplies.length > 0 && (
              <div className="p-3 space-y-1.5 max-h-28 overflow-y-auto bg-zinc-950/60">
                {storyReplies.map((r) => (
                  <div key={r.id} className="text-xs text-zinc-200">
                    <span className="font-bold text-red-400">{r.authorName}: </span>
                    <span>{r.text}</span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSendStoryReply} className="p-3 flex items-center gap-2 border-t border-zinc-800">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t(lang, 'replyStory')}
                className="flex-1 h-10 px-3 rounded-xl bg-zinc-800 text-sm text-white placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                aria-label={t(lang, 'send')}
                className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center hover:bg-red-700"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Comments Drawer Modal */}
      {openCommentsPost && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 max-h-[80vh] flex flex-col">
            <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-bold text-sm">{t(lang, 'comment')} ({comments.length})</h3>
              <button
                type="button"
                onClick={() => setOpenCommentsPost(null)}
                aria-label={t(lang, 'close')}
                className="w-9 h-9 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loadingComments ? (
                <p className="text-xs text-zinc-500 text-center py-6">{t(lang, 'loading')}</p>
              ) : comments.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">
                  {lang === 'ar' ? 'لا توجد تعليقات بعد.' : 'No comments yet.'}
                </p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="flex gap-2.5">
                    <UserAvatar
                      name={c.authorName}
                      avatarUrl={c.authorAvatar}
                      avatarConfig={resolveAvatarConfig(c.authorId)}
                      size="xs"
                    />
                    <div className="flex-1 min-w-0 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 px-3 py-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold">{c.authorName}</span>
                        <span className="text-zinc-500">{formatRelativeTime(c.createdAt, lang)}</span>
                      </div>
                      <p className="text-sm mt-0.5 break-words">{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleAddComment} className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={t(lang, 'writeComment')}
                className="flex-1 h-10 px-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:border-red-600"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                aria-label={t(lang, 'send')}
                className="px-4 h-10 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
