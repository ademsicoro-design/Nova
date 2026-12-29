import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { submitReport } from '../lib/novaService';
import { t } from '../lib/i18n';
import type { Language, ModerationReport } from '../types/nova';

interface ReportModalProps {
  lang: Language;
  reporterId: string;
  targetType: ModerationReport['targetType'];
  targetId: string;
  onClose: () => void;
  onDone: (msg: string) => void;
}

const REASONS: { id: ModerationReport['reason']; label: Record<Language, string> }[] = [
  { id: 'spam', label: { ar: 'رسائل مزعجة أو احتيال', en: 'Spam or scam', fr: 'Spam ou arnaque' } },
  { id: 'harassment', label: { ar: 'مضايقة أو تنمّر', en: 'Harassment or bullying', fr: 'Harcèlement' } },
  { id: 'hate', label: { ar: 'خطاب كراهية', en: 'Hate speech', fr: 'Discours de haine' } },
  { id: 'misinformation', label: { ar: 'معلومات مضللة', en: 'Misinformation', fr: 'Désinformation' } },
  { id: 'safety', label: { ar: 'محتوى غير آمن للمراهقين', en: 'Unsafe content', fr: 'Contenu dangereux' } },
  { id: 'other', label: { ar: 'سبب آخر', en: 'Other', fr: 'Autre' } },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  lang,
  reporterId,
  targetType,
  targetId,
  onClose,
  onDone,
}) => {
  const [reason, setReason] = useState<ModerationReport['reason']>('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await submitReport({ reporterId, targetType, targetId, reason, details });
      onDone(t(lang, 'reportSent'));
      onClose();
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر إرسال البلاغ، حاول مرة أخرى.'
          : lang === 'fr'
            ? 'Impossible d’envoyer le signalement.'
            : 'Could not submit report. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-nova-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold">
            <Flag className="w-4 h-4 text-red-600" />
            <span>{t(lang, 'reportTitle')}</span>
          </div>
          <button
            type="button"
            aria-label={t(lang, 'close')}
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500">{t(lang, 'reportReason')}</label>
            <div className="grid grid-cols-1 gap-1.5">
              {REASONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReason(r.id)}
                  className={`w-full text-start px-3.5 py-2.5 rounded-xl border text-sm transition-colors ${
                    reason === r.id
                      ? 'border-red-600 bg-red-600/10 text-red-600 dark:text-red-400 font-semibold'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  {r.label[lang]}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder={lang === 'ar' ? 'تفاصيل إضافية (اختياري)...' : 'Additional details (optional)...'}
            className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:border-red-600"
          />

          {error && (
            <p role="alert" className="text-xs text-red-600 font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
            >
              {busy ? t(lang, 'loading') : t(lang, 'send')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
