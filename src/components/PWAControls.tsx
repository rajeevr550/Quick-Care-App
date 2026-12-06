import React, { useState } from 'react';
import { CheckCircle2, Download, Info, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useQuickCareStore } from '../store/useQuickCareStore';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'footer';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'hero' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'hero'
      ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-xl hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900 underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-4 h-4 shrink-0" />
        <span>{isIOS ? 'Install on iPhone / ऐप इंस्टॉल करें' : 'Install App / ऐप इंस्टॉल करें'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 border border-slate-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Install QuickCare App</h3>
                  <p className="text-xs text-slate-500">होम स्क्रीन पर जोड़ें</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-teal-700">1.</span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline" /></strong> button in Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-teal-700">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong> (होम स्क्रीन पर जोड़ें).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-teal-700">3.</span>
                  <span>
                    Tap <strong>Add</strong> for instant 1-tap booking access.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-teal-700">1.</span>
                  <span>
                    Open your browser menu (<strong>⋮</strong>) or address bar install icon.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-teal-700">2.</span>
                  <span>
                    Select <strong>Install App</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-teal-700">3.</span>
                  <span>
                    Works offline with saved bookings &amp; instant Sultanganj service access.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              Got It · ठीक है
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg no-print">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline Mode — Local bookings active / ऑफ़लाइन मोड सक्रिय</span>
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useQuickCareStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-16 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] no-print pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg bg-white ${
            toast.tone === 'amber'
              ? 'border-amber-200'
              : toast.tone === 'slate'
              ? 'border-slate-200'
              : 'border-teal-200'
          }`}
        >
          <div
            className={`mt-0.5 shrink-0 ${
              toast.tone === 'amber'
                ? 'text-amber-600'
                : toast.tone === 'slate'
                ? 'text-slate-600'
                : 'text-teal-700'
            }`}
          >
            {toast.tone === 'teal' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Info className="w-4 h-4" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 leading-snug">{toast.title}</p>
            {toast.detail && (
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.detail}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
