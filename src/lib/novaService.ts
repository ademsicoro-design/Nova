import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { NOVA_ASSETS } from './assets';
import type {
  AcademyLesson,
  AppNotification,
  AvatarConfig,
  Challenge,
  ChallengeEntry,
  Community,
  CommunityCategory,
  Conversation,
  GroupStory,
  GroupStoryChapter,
  Language,
  Message,
  ModerationReport,
  Post,
  PostComment,
  Story,
  StoryReply,
  ThemeMode,
  TimeCapsule,
  UserPrivate,
  UserPublic,
} from '../types/nova';

import { buildInitialUserPayloads, getConversationId, sanitizeUsername } from './helpers';
export { getConversationId, sanitizeUsername };

// ---------- User Profiles & Usernames ----------
export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const clean = sanitizeUsername(username);
  if (clean.length < 3) return false;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    return !snap.exists();
  } catch {
    return true;
  }
}

export async function getUserPublic(uid: string): Promise<UserPublic | null> {
  try {
    const snap = await getDoc(doc(db, 'users_public', uid));
    if (!snap.exists()) return null;
    return { uid: snap.id, ...(snap.data() as Omit<UserPublic, 'uid'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users_public/${uid}`);
  }
}

export async function getUserPrivate(uid: string): Promise<UserPrivate | null> {
  try {
    const snap = await getDoc(doc(db, 'users_private', uid));
    if (!snap.exists()) return null;
    return { uid: snap.id, ...(snap.data() as Omit<UserPrivate, 'uid'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users_private/${uid}`);
  }
}

export async function createOrEnsureUserProfile(params: {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  username: string;
  country: string;
  city?: string;
  avatarUrl?: string;
  language: Language;
  theme: ThemeMode;
}): Promise<{ pub: UserPublic; priv: UserPrivate }> {
  let existingPub;
  let existingPriv;
  try {
    existingPub = await getDoc(doc(db, 'users_public', params.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users_public/${params.uid}`);
  }
  try {
    existingPriv = await getDoc(doc(db, 'users_private', params.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users_private/${params.uid}`);
  }

  if (existingPub.exists() && existingPriv.exists()) {
    return {
      pub: { uid: existingPub.id, ...(existingPub.data() as Omit<UserPublic, 'uid'>) },
      priv: { uid: existingPriv.id, ...(existingPriv.data() as Omit<UserPrivate, 'uid'>) },
    };
  }

  const { username: baseUsername, pubBase, privBase } = buildInitialUserPayloads(params);
  const uidSuffix = sanitizeUsername(params.uid).slice(0, 8) || 'member';
  const randSuffix = () => Math.floor(100 + Math.random() * 899);
  const privData = {
    ...privBase,
    updatedAt: serverTimestamp(),
  };

  let candidateUsernames: string[] = [baseUsername];
  if (!existingPub.exists()) {
    const taken = !(await checkUsernameAvailable(baseUsername));
    const firstCandidate = taken
      ? `${baseUsername.slice(0, 22)}_${randSuffix()}`
      : baseUsername;
    candidateUsernames = [
      firstCandidate,
      `${baseUsername.slice(0, 22)}_${uidSuffix}`,
      `nova_${uidSuffix.slice(0, 6)}_${randSuffix()}`,
    ];
  }

  let lastError: unknown;
  let lastPath = existingPub.exists() ? `users_private/${params.uid}` : `users_public/${params.uid}`;
  for (let i = 0; i < candidateUsernames.length; i += 1) {
    const candidate = candidateUsernames[i];
    const pubData = {
      ...pubBase,
      username: candidate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const batch = writeBatch(db);
      if (!existingPub.exists()) {
        lastPath = `users_public/${params.uid}`;
        batch.set(doc(db, 'users_public', params.uid), pubData);
        batch.set(doc(db, 'usernames', candidate), {
          uid: params.uid,
          createdAt: serverTimestamp(),
        });
      }
      if (!existingPriv.exists()) {
        lastPath = existingPub.exists() ? `users_private/${params.uid}` : `users_public/${params.uid}`;
        batch.set(doc(db, 'users_private', params.uid), privData);
      }
      await batch.commit();
      return {
        pub: existingPub.exists()
          ? ({ uid: existingPub.id, ...(existingPub.data() as Omit<UserPublic, 'uid'>) } as UserPublic)
          : ({ ...pubData, createdAt: Date.now(), updatedAt: Date.now() } as UserPublic),
        priv: existingPriv.exists()
          ? ({ uid: existingPriv.id, ...(existingPriv.data() as Omit<UserPrivate, 'uid'>) } as UserPrivate)
          : ({ ...privData, updatedAt: Date.now() } as UserPrivate),
      };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const canRetry =
        !existingPub.exists() &&
        i < candidateUsernames.length - 1 &&
        (msg.includes('permission') || msg.includes('already'));
      if (!canRetry) break;
    }
  }

  handleFirestoreError(lastError, OperationType.WRITE, lastPath);
}

export async function updateUserPublicProfile(
  uid: string,
  updates: Partial<{
    firstName: string;
    lastName: string;
    displayName: string;
    bio: string;
    country: string;
    city: string;
    showCity: boolean;
    avatarUrl: string;
    coverUrl: string;
    interests: string[];
    avatarConfig: AvatarConfig;
    isCreator: boolean;
    teenSafeMode: boolean;
    privacyProfile: 'public' | 'followers' | 'private';
    allowMessagesFrom: 'everyone' | 'followers' | 'none';
  }>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users_public', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users_public/${uid}`);
  }
}

export async function updateUserPrivatePrefs(
  uid: string,
  updates: Partial<Omit<UserPrivate, 'uid' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users_private', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users_private/${uid}`);
  }
}

export async function listPublicUsers(maxItems = 40): Promise<UserPublic[]> {
  try {
    const q = query(
      collection(db, 'users_public'),
      where('privacyProfile', 'in', ['public', 'followers']),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserPublic, 'uid'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users_public');
  }
}

// ---------- Follows ----------
export async function listMyFollowingIds(uid: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'follows'), where('followerId', '==', uid), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().targetId));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'follows');
  }
}

export async function getMyFollowersCount(uid: string): Promise<number> {
  try {
    const q = query(collection(db, 'follows'), where('targetId', '==', uid));
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function toggleFollow(
  actor: UserPublic,
  targetId: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  const followId = `${actor.uid}_${targetId}`;
  try {
    const batch = writeBatch(db);
    if (currentlyFollowing) {
      batch.delete(doc(db, 'follows', followId));
      batch.update(doc(db, 'users_public', actor.uid), {
        followingCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(doc(db, 'follows', followId), {
        followerId: actor.uid,
        targetId,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users_public', actor.uid), {
        followingCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await createNotification({
        recipientId: targetId,
        actor,
        type: 'follow',
        targetId: actor.uid,
        preview: '',
      });
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `follows/${followId}`);
  }
}

// ---------- Saved Posts & Blocking ----------
export async function toggleSavePost(uid: string, postId: string, isSaved: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users_private', uid), {
      savedPostIds: isSaved ? arrayRemove(postId) : arrayUnion(postId),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users_private/${uid}`);
  }
}

export async function toggleBlockUser(uid: string, targetId: string, isBlocked: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users_private', uid), {
      blockedUserIds: isBlocked ? arrayRemove(targetId) : arrayUnion(targetId),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users_private/${uid}`);
  }
}

// ---------- Posts & Comments ----------
export async function listPosts(maxItems = 50): Promise<Post[]> {
  try {
    const q = query(
      collection(db, 'posts'),
      where('visibility', 'in', ['public', 'followers']),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Post, 'id'>) }));
    return rows.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'posts');
  }
}

export async function createPost(params: {
  author: UserPublic;
  content: string;
  mediaType: 'none' | 'image' | 'video' | 'studio';
  mediaUrl?: string;
  tags?: string[];
  country?: string;
  city?: string;
  communityId?: string;
  visibility?: 'public' | 'followers';
}): Promise<string> {
  const ref = doc(collection(db, 'posts'));
  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      authorId: params.author.uid,
      authorName: params.author.displayName,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl || '',
      authorCountry: params.author.country || 'GLOBAL',
      content: params.content.trim().slice(0, 1500),
      mediaType: params.mediaType,
      mediaUrl: (params.mediaUrl || '').slice(0, 180000),
      tags: (params.tags || []).slice(0, 8),
      country: params.country || params.author.country || 'GLOBAL',
      city: (params.city || '').slice(0, 60),
      communityId: (params.communityId || '').slice(0, 128),
      visibility: params.visibility || 'public',
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users_public', params.author.uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'posts');
  }
}

export async function deletePost(postId: string, authorId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'posts', postId));
    batch.update(doc(db, 'users_public', authorId), {
      postsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function toggleLikePost(post: Post, actor: UserPublic, isLiked: boolean): Promise<boolean> {
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'posts', post.id);
  try {
    const batch = writeBatch(db);
    if (isLiked) {
      batch.delete(likeRef);
      batch.update(postRef, { likesCount: increment(-1), updatedAt: serverTimestamp() });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, { userId: actor.uid, createdAt: serverTimestamp() });
      batch.update(postRef, { likesCount: increment(1), updatedAt: serverTimestamp() });
      await batch.commit();
      if (post.authorId !== actor.uid) {
        await createNotification({
          recipientId: post.authorId,
          actor,
          type: 'like',
          targetId: post.id,
          preview: post.content.slice(0, 80),
        });
      }
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/likes/${actor.uid}`);
  }
}

export async function incrementPostShare(postId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'posts', postId), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function isPostLikedByUser(postId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function listComments(postId: string): Promise<PostComment[]> {
  try {
    const q = query(
      collection(db, 'posts', postId, 'comments'),
      where('postId', '==', postId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PostComment, 'id'>) }))
      .sort((a, b) => getMillis(a.createdAt) - getMillis(b.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `posts/${postId}/comments`);
  }
}

export async function addComment(post: Post, actor: UserPublic, text: string): Promise<void> {
  const ref = doc(collection(db, 'posts', post.id, 'comments'));
  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      postId: post.id,
      authorId: actor.uid,
      authorName: actor.displayName,
      authorUsername: actor.username,
      authorAvatar: actor.avatarUrl || '',
      text: text.trim().slice(0, 600),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', post.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    if (post.authorId !== actor.uid) {
      await createNotification({
        recipientId: post.authorId,
        actor,
        type: 'comment',
        targetId: post.id,
        preview: text.trim().slice(0, 80),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${post.id}/comments`);
  }
}

// ---------- Stories (24h Ephemeral) ----------
export async function listActiveStories(): Promise<Story[]> {
  try {
    const q = query(
      collection(db, 'stories'),
      where('privacy', 'in', ['everyone', 'followers', 'close']),
      limit(40)
    );
    const snap = await getDocs(q);
    const now = Date.now();
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Story, 'id'>) }))
      .filter((s) => s.expiresAt > now)
      .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'stories');
  }
}

export async function createStory(params: {
  author: UserPublic;
  caption: string;
  mediaType: 'image' | 'text' | 'studio';
  mediaUrl?: string;
  bgColor?: string;
  privacy: 'everyone' | 'followers' | 'close';
}): Promise<string> {
  const ref = doc(collection(db, 'stories'));
  try {
    await setDoc(ref, {
      authorId: params.author.uid,
      authorName: params.author.displayName,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl || '',
      caption: params.caption.trim().slice(0, 300),
      mediaType: params.mediaType,
      mediaUrl: (params.mediaUrl || '').slice(0, 180000),
      bgColor: params.bgColor || '#DC2626',
      privacy: params.privacy,
      viewsCount: 0,
      repliesCount: 0,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'stories');
  }
}

export async function addStoryReply(story: Story, actor: UserPublic, text: string): Promise<void> {
  const ref = doc(collection(db, 'stories', story.id, 'replies'));
  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      storyId: story.id,
      authorId: actor.uid,
      authorName: actor.displayName,
      text: text.trim().slice(0, 400),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'stories', story.id), { repliesCount: increment(1) });
    await batch.commit();
    if (story.authorId !== actor.uid) {
      await createNotification({
        recipientId: story.authorId,
        actor,
        type: 'story',
        targetId: story.id,
        preview: text.trim().slice(0, 80),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `stories/${story.id}/replies`);
  }
}

export async function listStoryReplies(storyId: string): Promise<StoryReply[]> {
  try {
    const q = query(
      collection(db, 'stories', storyId, 'replies'),
      where('storyId', '==', storyId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoryReply, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `stories/${storyId}/replies`);
  }
}

export async function incrementStoryView(storyId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      viewsCount: increment(1),
    });
  } catch {
    // Non-fatal view counter update
  }
}

// ---------- Communities & Events (NOVA World) ----------
export async function listCommunities(): Promise<Community[]> {
  try {
    const q = query(
      collection(db, 'communities'),
      where('kind', 'in', ['community', 'event']),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Community, 'id'>) }))
      .sort((a, b) => b.membersCount - a.membersCount);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'communities');
  }
}

export async function createCommunity(params: {
  creator: UserPublic;
  name: string;
  description: string;
  country: string;
  city?: string;
  category: CommunityCategory;
  kind: 'community' | 'event';
  eventDate?: string;
  coverColor?: string;
}): Promise<string> {
  const ref = doc(collection(db, 'communities'));
  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      creatorId: params.creator.uid,
      creatorName: params.creator.displayName,
      name: params.name.trim().slice(0, 80),
      description: params.description.trim().slice(0, 500),
      country: params.country,
      city: (params.city || '').slice(0, 60),
      category: params.category,
      kind: params.kind,
      eventDate: (params.eventDate || '').slice(0, 40),
      coverColor: params.coverColor || '#DC2626',
      membersCount: 1,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'communities', ref.id, 'members', params.creator.uid), {
      userId: params.creator.uid,
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'communities');
  }
}

export async function toggleCommunityMember(
  communityId: string,
  uid: string,
  isJoined: boolean
): Promise<boolean> {
  const memberRef = doc(db, 'communities', communityId, 'members', uid);
  const comRef = doc(db, 'communities', communityId);
  try {
    const batch = writeBatch(db);
    if (isJoined) {
      batch.delete(memberRef);
      batch.update(comRef, { membersCount: increment(-1) });
      await batch.commit();
      return false;
    } else {
      batch.set(memberRef, { userId: uid, joinedAt: serverTimestamp() });
      batch.update(comRef, { membersCount: increment(1) });
      await batch.commit();
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `communities/${communityId}/members/${uid}`);
  }
}

export async function isCommunityMember(communityId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'communities', communityId, 'members', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ---------- Direct Messages ----------
export async function ensureConversation(
  actor: UserPublic,
  target: UserPublic
): Promise<string> {
  const convoId = getConversationId(actor.uid, target.uid);
  const ref = doc(db, 'conversations', convoId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        participantIds: [actor.uid, target.uid].sort(),
        participantMeta: {
          [actor.uid]: { name: actor.displayName, username: actor.username, avatar: actor.avatarUrl || '' },
          [target.uid]: { name: target.displayName, username: target.username, avatar: target.avatarUrl || '' },
        },
        lastMessage: '',
        lastMessageType: 'text',
        lastSenderId: actor.uid,
        lastMessageAt: serverTimestamp(),
        unreadBy: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return convoId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convoId}`);
  }
}

export async function sendMessage(params: {
  convoId: string;
  sender: UserPublic;
  recipientId: string;
  type: 'text' | 'image' | 'voice' | 'video' | 'emoji';
  text?: string;
  mediaUrl?: string;
  audioDuration?: number;
}): Promise<void> {
  const msgRef = doc(collection(db, 'conversations', params.convoId, 'messages'));
  const convoRef = doc(db, 'conversations', params.convoId);
  const preview =
    params.type === 'voice'
      ? 'Voice note'
      : params.type === 'image'
        ? 'Photo'
        : params.type === 'video'
          ? 'Video'
          : (params.text || '').trim().slice(0, 120);
  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      convoId: params.convoId,
      senderId: params.sender.uid,
      recipientId: params.recipientId,
      type: params.type,
      text: (params.text || '').trim().slice(0, 1500),
      mediaUrl: (params.mediaUrl || '').slice(0, 180000),
      audioDuration: Math.min(300, Math.max(0, params.audioDuration || 0)),
      status: 'sent',
      createdAt: serverTimestamp(),
    });
    batch.update(convoRef, {
      lastMessage: preview.slice(0, 200),
      lastMessageType: params.type,
      lastSenderId: params.sender.uid,
      lastMessageAt: serverTimestamp(),
      unreadBy: [params.recipientId],
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await createNotification({
      recipientId: params.recipientId,
      actor: params.sender,
      type: 'message',
      targetId: params.convoId,
      preview: preview.slice(0, 80),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${params.convoId}/messages`);
  }
}

export async function markConversationRead(convoId: string, uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', convoId), {
      unreadBy: arrayRemove(uid),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

// ---------- Notifications ----------
export async function createNotification(params: {
  recipientId: string;
  actor: UserPublic;
  type: AppNotification['type'];
  targetId: string;
  preview: string;
}): Promise<void> {
  if (!params.recipientId || params.recipientId === params.actor.uid) return;
  try {
    const ref = doc(collection(db, 'notifications'));
    await setDoc(ref, {
      recipientId: params.recipientId,
      actorId: params.actor.uid,
      actorName: params.actor.displayName,
      actorUsername: params.actor.username,
      actorAvatar: params.actor.avatarUrl || '',
      type: params.type,
      targetId: params.targetId.slice(0, 128),
      preview: params.preview.slice(0, 180),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Best-effort notification creation
  }
}

export async function listNotifications(uid: string): Promise<AppNotification[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
      .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function markAllNotificationsRead(items: AppNotification[]): Promise<void> {
  const unread = items.filter((n) => !n.read).slice(0, 40);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

// ---------- Time Capsules ----------
export async function listMyTimeCapsules(uid: string): Promise<TimeCapsule[]> {
  try {
    const q = query(collection(db, 'time_capsules'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TimeCapsule, 'id'>) }))
      .sort((a, b) => a.unlockAt - b.unlockAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'time_capsules');
  }
}

export async function createTimeCapsule(params: {
  owner: UserPublic;
  title: string;
  message: string;
  mediaUrl?: string;
  unlockAt: number;
  visibility: 'private' | 'public';
}): Promise<string> {
  const ref = doc(collection(db, 'time_capsules'));
  try {
    await setDoc(ref, {
      ownerId: params.owner.uid,
      ownerName: params.owner.displayName,
      title: params.title.trim().slice(0, 100),
      message: params.message.trim().slice(0, 2000),
      mediaUrl: (params.mediaUrl || '').slice(0, 180000),
      unlockAt: params.unlockAt,
      visibility: params.visibility,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'time_capsules');
  }
}

// ---------- Group Stories ----------
export async function listGroupStories(): Promise<GroupStory[]> {
  try {
    const q = query(collection(db, 'group_stories'), where('chaptersCount', '>=', 0), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GroupStory, 'id'>) }))
      .sort((a, b) => getMillis(b.updatedAt) - getMillis(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'group_stories');
  }
}

export async function createGroupStory(
  creator: UserPublic,
  title: string,
  theme: string,
  firstChapter: string
): Promise<string> {
  const ref = doc(collection(db, 'group_stories'));
  const chRef = doc(collection(db, 'group_stories', ref.id, 'chapters'));
  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      creatorId: creator.uid,
      creatorName: creator.displayName,
      title: title.trim().slice(0, 100),
      theme: theme.trim().slice(0, 60),
      country: creator.country || 'GLOBAL',
      chaptersCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(chRef, {
      groupStoryId: ref.id,
      authorId: creator.uid,
      authorName: creator.displayName,
      authorAvatar: creator.avatarUrl || '',
      text: firstChapter.trim().slice(0, 600),
      color: '#DC2626',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'group_stories');
  }
}

export async function listGroupStoryChapters(groupStoryId: string): Promise<GroupStoryChapter[]> {
  try {
    const q = query(
      collection(db, 'group_stories', groupStoryId, 'chapters'),
      where('groupStoryId', '==', groupStoryId),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GroupStoryChapter, 'id'>) }))
      .sort((a, b) => getMillis(a.createdAt) - getMillis(b.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `group_stories/${groupStoryId}/chapters`);
  }
}

export async function addGroupStoryChapter(
  groupStoryId: string,
  author: UserPublic,
  text: string,
  color = '#18181B'
): Promise<void> {
  const chRef = doc(collection(db, 'group_stories', groupStoryId, 'chapters'));
  try {
    const batch = writeBatch(db);
    batch.set(chRef, {
      groupStoryId,
      authorId: author.uid,
      authorName: author.displayName,
      authorAvatar: author.avatarUrl || '',
      text: text.trim().slice(0, 600),
      color,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'group_stories', groupStoryId), {
      chaptersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `group_stories/${groupStoryId}/chapters`);
  }
}

// ---------- Challenges ----------
export async function listChallenges(): Promise<Challenge[]> {
  try {
    const q = query(
      collection(db, 'challenges'),
      where('category', 'in', ['art', 'culture', 'sports', 'photography', 'music']),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Challenge, 'id'>) }))
      .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'challenges');
  }
}

export async function createChallenge(params: {
  creator: UserPublic;
  title: string;
  description: string;
  category: Challenge['category'];
  deadline: string;
}): Promise<string> {
  const ref = doc(collection(db, 'challenges'));
  try {
    await setDoc(ref, {
      creatorId: params.creator.uid,
      creatorName: params.creator.displayName,
      title: params.title.trim().slice(0, 100),
      description: params.description.trim().slice(0, 500),
      category: params.category,
      deadline: params.deadline.slice(0, 40),
      entriesCount: 0,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'challenges');
  }
}

export async function listChallengeEntries(challengeId: string): Promise<ChallengeEntry[]> {
  try {
    const q = query(
      collection(db, 'challenges', challengeId, 'entries'),
      where('challengeId', '==', challengeId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChallengeEntry, 'id'>) }))
      .sort((a, b) => b.votesCount - a.votesCount);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `challenges/${challengeId}/entries`);
  }
}

export async function addChallengeEntry(
  challengeId: string,
  author: UserPublic,
  caption: string,
  mediaUrl = ''
): Promise<void> {
  const entryRef = doc(collection(db, 'challenges', challengeId, 'entries'));
  try {
    const batch = writeBatch(db);
    batch.set(entryRef, {
      challengeId,
      authorId: author.uid,
      authorName: author.displayName,
      caption: caption.trim().slice(0, 400),
      mediaUrl: mediaUrl.slice(0, 180000),
      votesCount: 0,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'challenges', challengeId), { entriesCount: increment(1) });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `challenges/${challengeId}/entries`);
  }
}

export async function voteChallengeEntry(challengeId: string, entryId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'challenges', challengeId, 'entries', entryId), {
      votesCount: increment(1),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `challenges/${challengeId}/entries/${entryId}`);
  }
}

// ---------- NOVA Academy ----------
export async function listAcademyLessons(): Promise<AcademyLesson[]> {
  try {
    const q = query(
      collection(db, 'academy_lessons'),
      where('category', 'in', ['design', 'code', 'language', 'photo', 'culture', 'wellness', 'music']),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AcademyLesson, 'id'>) }))
      .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'academy_lessons');
  }
}

export async function createAcademyLesson(params: {
  author: UserPublic;
  title: string;
  summary: string;
  content: string;
  category: AcademyLesson['category'];
  level: AcademyLesson['level'];
  durationMin: number;
}): Promise<string> {
  const ref = doc(collection(db, 'academy_lessons'));
  try {
    await setDoc(ref, {
      authorId: params.author.uid,
      authorName: params.author.displayName,
      authorCountry: params.author.country || 'GLOBAL',
      title: params.title.trim().slice(0, 100),
      summary: params.summary.trim().slice(0, 300),
      content: params.content.trim().slice(0, 3000),
      category: params.category,
      level: params.level,
      durationMin: Math.min(240, Math.max(1, params.durationMin)),
      likesCount: 0,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'academy_lessons');
  }
}

export async function likeAcademyLesson(lessonId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'academy_lessons', lessonId), { likesCount: increment(1) });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `academy_lessons/${lessonId}`);
  }
}

// ---------- Reports & Admin Moderation ----------
export async function submitReport(params: {
  reporterId: string;
  targetType: ModerationReport['targetType'];
  targetId: string;
  reason: ModerationReport['reason'];
  details?: string;
}): Promise<void> {
  const ref = doc(collection(db, 'reports'));
  try {
    await setDoc(ref, {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 128),
      reason: params.reason,
      details: (params.details || '').trim().slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

export async function listReportsAdmin(): Promise<ModerationReport[]> {
  try {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ModerationReport, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ModerationReport['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

// ---------- Account Deletion ----------
export async function deleteUserAccountData(uid: string, username: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users_public', uid));
    batch.delete(doc(db, 'users_private', uid));
    if (username) {
      batch.delete(doc(db, 'usernames', sanitizeUsername(username)));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users_public/${uid}`);
  }
}

// ---------- Explicit One-Time Starter Content Seeder ----------
export async function seedStarterGlobalContent(actor: UserPublic): Promise<void> {
  try {
    const batch = writeBatch(db);

    const samplePosts = [
      {
        id: 'starter_post_tokyo',
        content: 'بعد المطر في طوكيو — انعكاس الفانوس الأحمر على الإسفلت الهادئ. #تصوير_ليلي #اليابان',
        mediaType: 'image' as const,
        mediaUrl: NOVA_ASSETS.tokyoNight,
        tags: ['photography', 'tokyo', 'night'],
        country: 'JP',
        city: 'Tokyo',
      },
      {
        id: 'starter_post_medina',
        content: 'حرفية الفخار والهندسة المعمارية البيضاء في شمال أفريقيا. كل قطعة تحكي قصة جيل. #ثقافة #فن',
        mediaType: 'image' as const,
        mediaUrl: NOVA_ASSETS.medinaCraft,
        tags: ['culture', 'craft', 'architecture'],
        country: 'MA',
        city: 'Marrakech',
      },
      {
        id: 'starter_post_paris',
        content: 'صباح هادئ في استوديو التصميم بباريس: دفتر أحمر، كاميرا فيلم، ودفقة ضوء طبيعي. #تصميم #إبداع',
        mediaType: 'image' as const,
        mediaUrl: NOVA_ASSETS.parisAtelier,
        tags: ['design', 'studio', 'paris'],
        country: 'FR',
        city: 'Paris',
      },
    ];

    samplePosts.forEach((p) => {
      batch.set(doc(db, 'posts', p.id), {
        authorId: actor.uid,
        authorName: actor.displayName,
        authorUsername: actor.username,
        authorAvatar: actor.avatarUrl || '',
        authorCountry: actor.country || 'GLOBAL',
        content: p.content,
        mediaType: p.mediaType,
        mediaUrl: p.mediaUrl,
        tags: p.tags,
        country: p.country,
        city: p.city,
        communityId: '',
        visibility: 'public',
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const sampleCommunities = [
      {
        id: 'starter_com_dz_art',
        name: 'مجتمع فناني الجزائر',
        description: 'مساحة للفنانين والمصورين والموسيقيين من الجزائر لتبادل الأعمال والتعاون.',
        country: 'DZ',
        city: 'Algiers',
        category: 'art' as const,
        kind: 'community' as const,
        eventDate: '',
        coverColor: '#DC2626',
      },
      {
        id: 'starter_com_jp_photo',
        name: 'Tokyo Street Lenses',
        description: 'Night photography walks, monochrome light studies, and camera craft across Japan.',
        country: 'JP',
        city: 'Tokyo',
        category: 'culture' as const,
        kind: 'community' as const,
        eventDate: '',
        coverColor: '#18181B',
      },
      {
        id: 'starter_evt_paris',
        name: 'Paris Minimalist Design Meetup',
        description: 'Open public gathering exploring typography, print zines, and digital storytelling.',
        country: 'FR',
        city: 'Paris',
        category: 'education' as const,
        kind: 'event' as const,
        eventDate: '2027-01-20',
        coverColor: '#B91C1C',
      },
    ];

    sampleCommunities.forEach((c) => {
      batch.set(doc(db, 'communities', c.id), {
        creatorId: actor.uid,
        creatorName: actor.displayName,
        ...c,
        membersCount: 1,
        createdAt: serverTimestamp(),
      });
    });

    batch.set(doc(db, 'challenges', 'starter_chal_red'), {
      creatorId: actor.uid,
      creatorName: actor.displayName,
      title: 'تحدي الأحمر والأسود | Monochrome + Red',
      description: 'التقط أو صمّم عملاً فنياً يجمع بين الأبيض والأسود مع لمسة واحدة باللون الأحمر.',
      category: 'photography',
      deadline: '2027-02-01',
      entriesCount: 0,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'academy_lessons', 'starter_lesson_1'), {
      authorId: actor.uid,
      authorName: actor.displayName,
      authorCountry: actor.country || 'GLOBAL',
      title: 'أساسيات التكوين البصري في التصوير',
      summary: 'تعلم قاعدة الأثلاث، الخطوط الموجهة، واستغلال الضوء الطبيعي في صور الهاتف.',
      content:
        'ابدأ بتفعيل شبكة التقسيم 3×3 في كاميرا هاتفك. ضع العنصر الرئيسي عند نقاط التقاطع بدلاً من المنتصف. ابحث عن الظلال القوية وقت الغروب أو قرب النوافذ لإضافة عمق فوري، وتجنب الفلاتر المبالغ فيها للحفاظ على صدق المشهد.',
      category: 'photo',
      level: 'beginner',
      durationMin: 8,
      likesCount: 0,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'group_stories', 'starter_gs_1'), {
      creatorId: actor.uid,
      creatorName: actor.displayName,
      title: 'رسالة من نافذة القطار',
      theme: 'travel',
      country: actor.country || 'GLOBAL',
      chaptersCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'group_stories', 'starter_gs_1', 'chapters', 'ch_1'), {
      groupStoryId: 'starter_gs_1',
      authorId: actor.uid,
      authorName: actor.displayName,
      authorAvatar: actor.avatarUrl || '',
      text: 'في تمام السابعة مساءً، توقف القطار أمام مدينة لم تظهر على الخريطة، ووجدت على المقعد ظرفاً أحمر مكتوباً عليه: اكتب ما تراه.',
      color: '#DC2626',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'starter_seed');
  }
}

function getMillis(value: unknown): number {
  if (value && typeof value === 'object') {
    if ('toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
      return (value as { toMillis: () => number }).toMillis();
    }
    if ('seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
      return (value as { seconds: number }).seconds * 1000;
    }
  }
  return typeof value === 'number' ? value : 0;
}
