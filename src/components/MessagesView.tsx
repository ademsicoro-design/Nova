import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Flag,
  ImagePlus,
  Mic,
  Send,
  Smile,
  Square,
  Video,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  markConversationRead,
  sendMessage,
  toggleBlockUser,
} from '../lib/novaService';
import { compressImageFile, formatRelativeTime } from '../lib/media';
import { t } from '../lib/i18n';
import type { Conversation, Language, Message, UserPrivate, UserPublic } from '../types/nova';
import { UserAvatar } from './AvatarRenderer';

interface MessagesViewProps {
  lang: Language;
  currentUser: UserPublic;
  privateData: UserPrivate;
  initialConvoId?: string | null;
  onBlockedChange: (next: string[]) => void;
  onOpenReport: (targetType: 'message' | 'user', targetId: string) => void;
  onToast: (msg: string) => void;
}

const EMOJIS = ['😀', '🔥', '❤️', '👏', '✨', '🌍', '🎨', '🎵', '🙌', '🤩', '💡', '🚀'];

export const MessagesView: React.FC<MessagesViewProps> = ({
  lang,
  currentUser,
  privateData,
  initialConvoId,
  onBlockedChange,
  onOpenReport,
  onToast,
}) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvoId, setActiveConvoId] = useState<string | null>(initialConvoId || null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showVideoInput, setShowVideoInput] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialConvoId) setActiveConvoId(initialConvoId);
  }, [initialConvoId]);

  useEffect(() => {
    setChatError('');
    const q = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', currentUser.uid),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }))
          .sort((a, b) => getMs(b.updatedAt) - getMs(a.updatedAt));
        setConversations(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'conversations');
        } catch {
          setChatError(
            lang === 'ar'
              ? 'تعذّر تحميل المحادثات حالياً.'
              : lang === 'fr'
                ? 'Impossible de charger les conversations.'
                : 'Could not load conversations right now.'
          );
        }
      }
    );
    return unsub;
  }, [currentUser.uid, lang]);

  useEffect(() => {
    if (!activeConvoId) {
      setMessages([]);
      return;
    }
    markConversationRead(activeConvoId, currentUser.uid);
    const q = query(
      collection(db, 'conversations', activeConvoId, 'messages'),
      where('convoId', '==', activeConvoId),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Message, 'id'>) }))
          .sort((a, b) => getMs(a.createdAt) - getMs(b.createdAt));
        setMessages(list);
        window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `conversations/${activeConvoId}/messages`);
        } catch {
          setChatError(
            lang === 'ar'
              ? 'تعذّر تحميل الرسائل في هذه المحادثة.'
              : lang === 'fr'
                ? 'Impossible de charger les messages.'
                : 'Could not load messages for this chat.'
          );
        }
      }
    );
    return unsub;
  }, [activeConvoId, currentUser.uid, lang]);

  const activeConvo = conversations.find((c) => c.id === activeConvoId) || null;
  const peerId = activeConvo?.participantIds.find((id) => id !== currentUser.uid) || '';
  const peerMeta = peerId ? activeConvo?.participantMeta?.[peerId] : undefined;
  const isBlocked = peerId ? (privateData.blockedUserIds || []).includes(peerId) : false;

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeConvo || !peerId || !text.trim() || isBlocked) return;
    setSending(true);
    try {
      await sendMessage({
        convoId: activeConvo.id,
        sender: currentUser,
        recipientId: peerId,
        type: 'text',
        text,
      });
      setText('');
      setShowEmoji(false);
    } catch {
      onToast(lang === 'ar' ? 'تعذّر إرسال الرسالة' : 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleSendImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConvo || !peerId || isBlocked) return;
    setSending(true);
    try {
      const compressed = await compressImageFile(file, 640, 0.7, 130000);
      await sendMessage({
        convoId: activeConvo.id,
        sender: currentUser,
        recipientId: peerId,
        type: 'image',
        mediaUrl: compressed,
      });
    } catch {
      onToast(lang === 'ar' ? 'تعذّر إرسال الصورة' : 'Could not send image');
    } finally {
      setSending(false);
    }
  };

  const handleSendVideoLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConvo || !peerId || isBlocked) return;
    const trimmed = videoUrl.trim();
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
      onToast(lang === 'ar' ? 'أدخل رابط فيديو صالح يبدأ بـ https://' : 'Enter a valid http(s) video URL');
      return;
    }
    setSending(true);
    try {
      await sendMessage({
        convoId: activeConvo.id,
        sender: currentUser,
        recipientId: peerId,
        type: 'video',
        mediaUrl: trimmed,
        text: trimmed,
      });
      setVideoUrl('');
      setShowVideoInput(false);
    } catch {
      onToast(lang === 'ar' ? 'تعذّر إرسال رابط الفيديو' : 'Could not send video link');
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (!activeConvo || !peerId || isBlocked) return;
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      setRecSeconds(0);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result);
          if (dataUrl.length <= 170000) {
            await sendMessage({
              convoId: activeConvo.id,
              sender: currentUser,
              recipientId: peerId,
              type: 'voice',
              mediaUrl: dataUrl,
              audioDuration: recSeconds || 1,
            });
          } else {
            onToast(lang === 'ar' ? 'الرسالة الصوتية طويلة جداً' : 'Voice note too large');
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      onToast(lang === 'ar' ? 'تعذّر الوصول إلى الميكروفون' : 'Microphone access unavailable');
    }
  };

  const handleToggleBlock = async () => {
    if (!peerId) return;
    const next = isBlocked
      ? privateData.blockedUserIds.filter((id) => id !== peerId)
      : [...privateData.blockedUserIds, peerId];
    onBlockedChange(next);
    await toggleBlockUser(currentUser.uid, peerId, isBlocked);
    onToast(isBlocked ? t(lang, 'unblockUser') : t(lang, 'blockUser'));
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden grid grid-cols-1 md:grid-cols-[280px_1fr] min-h-[68vh]">
      {/* Conversation List */}
      <aside className={`${activeConvoId ? 'hidden md:flex' : 'flex'} border-b md:border-b-0 md:border-e border-zinc-200 dark:border-zinc-800 flex-col`}>
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-2">
          <h2 className="font-bold text-base">{t(lang, 'messagesTitle')}</h2>
          {chatError && (
            <p className="text-xs text-red-600 dark:text-red-400 bg-red-600/10 rounded-lg px-2.5 py-1.5">
              {chatError}
            </p>
          )}
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {conversations.length === 0 ? (
            <p className="p-5 text-xs text-zinc-500 text-center">{t(lang, 'noChatsYet')}</p>
          ) : (
            conversations.map((convo) => {
              const otherId = convo.participantIds.find((id) => id !== currentUser.uid) || '';
              const meta = convo.participantMeta?.[otherId];
              const unread = (convo.unreadBy || []).includes(currentUser.uid);
              const active = convo.id === activeConvoId;
              return (
                <button
                  key={convo.id}
                  type="button"
                  onClick={() => setActiveConvoId(convo.id)}
                  className={`w-full text-start p-3.5 flex items-center gap-3 transition-colors ${
                    active
                      ? 'bg-red-600/10'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <UserAvatar name={meta?.name || 'NOVA'} avatarUrl={meta?.avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm truncate ${unread ? 'font-extrabold' : 'font-semibold'}`}>
                        {meta?.name || 'NOVA User'}
                      </span>
                      <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums">
                        {formatRelativeTime(convo.updatedAt, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span className={`text-xs truncate ${unread ? 'text-red-600 font-semibold' : 'text-zinc-500'}`}>
                        {convo.lastMessage || '...'}
                      </span>
                      {unread && (
                        <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Chat Panel */}
      <section className={`${activeConvoId ? 'flex' : 'hidden md:flex'} flex-col min-h-[420px]`}>
        {!activeConvo ? (
          <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-zinc-500">
            {t(lang, 'selectChat')}
          </div>
        ) : (
          <>
            <header className="p-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveConvoId(null)}
                  aria-label={t(lang, 'messagesTitle')}
                  className="md:hidden w-9 h-9 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                </button>
                <UserAvatar name={peerMeta?.name || 'NOVA'} avatarUrl={peerMeta?.avatar} size="sm" />
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{peerMeta?.name || 'NOVA User'}</p>
                  {peerMeta?.username && (
                    <p className="text-xs text-zinc-500" dir="ltr">@{peerMeta.username}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleBlock}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Ban className="w-3.5 h-3.5 text-red-600" />
                  <span className="hidden sm:inline">{isBlocked ? t(lang, 'unblockUser') : t(lang, 'blockUser')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenReport('user', peerId)}
                  aria-label={t(lang, 'report')}
                  className="w-9 h-9 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 hover:text-red-600"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-950/40">
              {messages.map((m) => {
                const mine = m.senderId === currentUser.uid;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm space-y-1.5 ${
                        mine
                          ? 'bg-red-600 text-white'
                          : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {m.type === 'image' && m.mediaUrl && (
                        <img src={m.mediaUrl} alt="Sent" className="rounded-xl max-h-60 object-cover" />
                      )}
                      {m.type === 'voice' && m.mediaUrl && (
                        <audio src={m.mediaUrl} controls className="max-w-[220px] h-9" />
                      )}
                      {m.type === 'video' && m.mediaUrl && (
                        <a
                          href={m.mediaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline text-xs break-all"
                        >
                          {m.mediaUrl}
                        </a>
                      )}
                      {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                    </div>
                    <div className="flex items-center gap-1 mt-1 px-1 text-[10px] text-zinc-400 tabular-nums">
                      <span>{formatRelativeTime(m.createdAt, lang)}</span>
                      {mine && (
                        m.status === 'read' ? (
                          <CheckCheck className="w-3 h-3 text-red-500" />
                        ) : (
                          <Check className="w-3 h-3" />
                        )
                      )}
                      {!mine && (
                        <button
                          type="button"
                          onClick={() => onOpenReport('message', m.id)}
                          className="hover:text-red-600 ms-1"
                        >
                          {t(lang, 'report')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {showEmoji && (
              <div className="px-3 py-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 flex-wrap bg-white dark:bg-zinc-900">
                {EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setText((prev) => prev + em)}
                    className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-lg"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            {showVideoInput && (
              <form
                onSubmit={handleSendVideoLink}
                className="px-3 py-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2 bg-zinc-50 dark:bg-zinc-950"
              >
                <input
                  type="url"
                  dir="ltr"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://... (video link)"
                  className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-red-600"
                />
                <button
                  type="submit"
                  disabled={sending || !videoUrl.trim()}
                  className="px-3 h-9 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  {t(lang, 'send')}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowVideoInput(false); setVideoUrl(''); }}
                  aria-label={t(lang, 'close')}
                  className="w-8 h-8 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            )}

            <form
              onSubmit={handleSendText}
              className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 bg-white dark:bg-zinc-900"
            >
              <button
                type="button"
                aria-label="Emoji"
                onClick={() => setShowEmoji((v) => !v)}
                className="w-9 h-9 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 shrink-0"
              >
                <Smile className="w-4 h-4" />
              </button>
              <label
                aria-label={t(lang, 'uploadImage')}
                className="w-9 h-9 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer shrink-0"
              >
                <ImagePlus className="w-4 h-4" />
                <input type="file" accept="image/*" onChange={handleSendImage} className="hidden" />
              </label>
              <button
                type="button"
                aria-label={t(lang, 'videoUrl')}
                onClick={() => setShowVideoInput((v) => !v)}
                className="w-9 h-9 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 shrink-0"
              >
                <Video className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={t(lang, 'voiceRecord')}
                onClick={toggleVoiceRecording}
                title={t(lang, 'voiceRecord')}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  recording ? 'bg-red-600 text-white' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500'
                }`}
              >
                {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-4 h-4" />}
              </button>

              <input
                disabled={isBlocked}
                value={recording ? `${t(lang, 'recording')} (${recSeconds}s)` : text}
                onChange={(e) => setText(e.target.value)}
                placeholder={isBlocked ? t(lang, 'blockUser') : t(lang, 'typeMessage')}
                className="flex-1 h-10 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:border-red-600 disabled:opacity-60"
              />
              <button
                type="submit"
                aria-label={t(lang, 'send')}
                disabled={sending || isBlocked || !text.trim()}
                className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center hover:bg-red-700 disabled:opacity-50 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
};

function getMs(v: unknown): number {
  if (v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function') {
    return (v as { toMillis: () => number }).toMillis();
  }
  return typeof v === 'number' ? v : 0;
}
