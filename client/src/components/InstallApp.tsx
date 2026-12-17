import { Download } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useInstallPrompt } from '@/lib/pwa';

/**
 * Small "Install app" pill shown on the home page only when Chrome/Edge has
 * offered an install prompt and the app is not already running standalone.
 */
export function InstallApp({ className = '' }: { className?: string }) {
  const { t } = useI18n();
  const { canInstall, installed, install } = useInstallPrompt();

  if (!canInstall || installed) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void install();
      }}
      aria-label={t('install_appAria')}
      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#c9506f]/25 bg-white/70 px-4 py-1.5 text-[11px] font-semibold text-[#a23f5b] shadow-soft backdrop-blur transition active:scale-[0.97] ${className}`}
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      {t('install_app')}
    </button>
  );
}
