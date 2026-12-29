import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../lib/pwa';
import { t } from '../lib/i18n';
import type { Language } from '../types/nova';

interface PWAInstallButtonProps {
  lang: Language;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs' : 'w-full px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{t(lang, 'installApp')}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 font-medium transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs' : 'w-full px-4 py-2.5 text-sm'
        }`}
      >
        <Smartphone className="w-4 h-4 text-red-600 shrink-0" />
        <span>{t(lang, 'installApp')}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                {isIOS ? t(lang, 'installIosTitle') : t(lang, 'installApp')}
              </h3>
              <button
                type="button"
                aria-label={t(lang, 'close')}
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {isIOS
                ? t(lang, 'installIosBody')
                : lang === 'ar'
                  ? 'افتح قائمة المتصفح (⋮) في Chrome على Android واختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية" لتشغيل NOVA كتطبيق مستقل بدون شريط المتصفح.'
                  : lang === 'fr'
                    ? 'Ouvrez le menu Chrome (⋮) sur Android et sélectionnez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'
                    : 'Open your browser menu (⋮) in Chrome on Android and tap "Install app" or "Add to Home screen" to run NOVA as a standalone app.'}
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-semibold"
            >
              {t(lang, 'close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
