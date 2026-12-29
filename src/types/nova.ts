export type Language = 'ar' | 'en' | 'fr';
export type ThemeMode = 'dark' | 'light';
export type AppTab = 'home' | 'world' | 'discover' | 'messages' | 'profile';
export type SubView =
  | null
  | 'features'
  | 'settings'
  | 'notifications'
  | 'admin'
  | 'capsule'
  | 'group-story'
  | 'avatar'
  | 'challenges'
  | 'studio'
  | 'academy';

export interface AvatarConfig {
  bg: string;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'curly' | 'long' | 'bun' | 'fade';
  outfit: string;
  outfitStyle: 'hoodie' | 'jacket' | 'tee' | 'scarf';
  accessory: 'none' | 'glasses' | 'sunglasses' | 'headphones' | 'cap';
  expression: 'smile' | 'calm' | 'confident';
}

export interface UserPublic {
  uid: string;
  firstName: string;
  lastName: string;
  displayName: string;
  username: string;
  bio: string;
  country: string;
  city: string;
  showCity: boolean;
  avatarUrl: string;
  coverUrl: string;
  interests: string[];
  avatarConfig?: AvatarConfig;
  isCreator: boolean;
  teenSafeMode: boolean;
  privacyProfile: 'public' | 'followers' | 'private';
  allowMessagesFrom: 'everyone' | 'followers' | 'none';
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  language: Language;
  theme: ThemeMode;
  notifLikes: boolean;
  notifComments: boolean;
  notifFollows: boolean;
  notifMessages: boolean;
  notifReplies: boolean;
  notifStories: boolean;
  hideExactLocation: boolean;
  blockedUserIds: string[];
  savedPostIds: string[];
  updatedAt?: unknown;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  authorCountry: string;
  content: string;
  mediaType: 'none' | 'image' | 'video' | 'studio';
  mediaUrl: string;
  tags: string[];
  country: string;
  city: string;
  communityId: string;
  visibility: 'public' | 'followers';
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  text: string;
  createdAt?: unknown;
}

export interface Story {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  caption: string;
  mediaType: 'image' | 'text' | 'studio';
  mediaUrl: string;
  bgColor: string;
  privacy: 'everyone' | 'followers' | 'close';
  viewsCount: number;
  repliesCount: number;
  expiresAt: number;
  createdAt?: unknown;
}

export interface StoryReply {
  id: string;
  storyId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}

export type CommunityCategory =
  | 'culture'
  | 'art'
  | 'tech'
  | 'sports'
  | 'music'
  | 'education'
  | 'travel'
  | 'food';

export interface Community {
  id: string;
  creatorId: string;
  creatorName: string;
  name: string;
  description: string;
  country: string;
  city: string;
  category: CommunityCategory;
  kind: 'community' | 'event';
  eventDate: string;
  coverColor: string;
  membersCount: number;
  createdAt?: unknown;
}

export interface ParticipantMeta {
  name: string;
  username: string;
  avatar: string;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  participantMeta: Record<string, ParticipantMeta>;
  lastMessage: string;
  lastMessageType: 'text' | 'image' | 'voice' | 'video' | 'emoji';
  lastSenderId: string;
  lastMessageAt?: unknown;
  unreadBy: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Message {
  id: string;
  convoId: string;
  senderId: string;
  recipientId: string;
  type: 'text' | 'image' | 'voice' | 'video' | 'emoji';
  text: string;
  mediaUrl: string;
  audioDuration: number;
  status: 'sent' | 'delivered' | 'read';
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  actorUsername: string;
  actorAvatar: string;
  type: 'like' | 'comment' | 'follow' | 'message' | 'reply' | 'story' | 'capsule' | 'challenge';
  targetId: string;
  preview: string;
  read: boolean;
  createdAt?: unknown;
}

export interface TimeCapsule {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  message: string;
  mediaUrl: string;
  unlockAt: number;
  visibility: 'private' | 'public';
  createdAt?: unknown;
}

export interface GroupStory {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  theme: string;
  country: string;
  chaptersCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroupStoryChapter {
  id: string;
  groupStoryId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  color: string;
  createdAt?: unknown;
}

export interface Challenge {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  description: string;
  category: 'art' | 'culture' | 'sports' | 'photography' | 'music';
  deadline: string;
  entriesCount: number;
  createdAt?: unknown;
}

export interface ChallengeEntry {
  id: string;
  challengeId: string;
  authorId: string;
  authorName: string;
  caption: string;
  mediaUrl: string;
  votesCount: number;
  createdAt?: unknown;
}

export interface AcademyLesson {
  id: string;
  authorId: string;
  authorName: string;
  authorCountry: string;
  title: string;
  summary: string;
  content: string;
  category: 'design' | 'code' | 'language' | 'photo' | 'culture' | 'wellness' | 'music';
  level: 'beginner' | 'intermediate' | 'advanced';
  durationMin: number;
  likesCount: number;
  createdAt?: unknown;
}

export interface ModerationReport {
  id: string;
  reporterId: string;
  targetType: 'post' | 'user' | 'message' | 'comment' | 'community';
  targetId: string;
  reason: 'spam' | 'harassment' | 'hate' | 'misinformation' | 'safety' | 'other';
  details: string;
  status: 'pending' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}
