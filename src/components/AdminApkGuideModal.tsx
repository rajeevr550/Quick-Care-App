import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  Github,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';

interface AdminApkGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LOCAL_COMMANDS = `npm install
npm run android:sync
npx cap open android`;

export const AdminApkGuideModal: React.FC<AdminApkGuideModalProps> = ({ isOpen, onClose }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<'zip' | 'html' | null>(null);
  const [downloadError, setDownloadError] = useState('');

  if (!isOpen) return null;

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const handleDirectDownload = async (
    key: 'zip' | 'html',
    url: string,
    filename: string,
    mimeType: string
  ) => {
    setDownloadError('');
    setDownloadingKey(key);
    try {
      const response = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Download failed (${response.status})`);
      }
      const buffer = await response.arrayBuffer();
      if (key === 'zip') {
        const header = new Uint8Array(buffer.slice(0, 4));
        const isValidZip = header.length >= 2 && header[0] === 0x50 && header[1] === 0x4b;
        if (!isValidZip) {
          throw new Error('Archive verification failed. Please refresh the page and try again.');
        }
      }
      const blob = new Blob([buffer], { type: mimeType });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Unable to download file. Please try again.'
      );
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                Android APK Build &amp; Project Download
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                QuickCare Services · com.quickcare.sultanganj
              </p>
            </div>
          </div>
          <button
            type="button"
            data-android-modal-close="true"
            onClick={onClose}
            aria-label="Close Android APK guide"
            className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* DIRECT 1-CLICK DOWNLOAD BUTTONS */}
          <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-900">
              Direct Downloads · सीधे डाउनलोड करें
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={downloadingKey !== null}
                onClick={() =>
                  handleDirectDownload(
                    'zip',
                    '/downloads/QuickCare-GitHub-APK-Project.zip',
                    'QuickCare-GitHub-APK-Project.zip',
                    'application/zip'
                  )
                }
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold transition-colors text-center cursor-pointer"
              >
                <FolderArchive className="w-4 h-4 shrink-0" />
                <span>
                  {downloadingKey === 'zip' ? 'Downloading ZIP...' : 'GitHub APK Project (.zip)'}
                </span>
                <Download className="w-3.5 h-3.5 shrink-0" />
              </button>
              <button
                type="button"
                disabled={downloadingKey !== null}
                onClick={() =>
                  handleDirectDownload(
                    'html',
                    '/downloads/QuickCare-Netlify-index.html',
                    'index.html',
                    'text/html;charset=utf-8'
                  )
                }
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-60 border border-teal-300 text-teal-900 text-xs font-bold transition-colors text-center cursor-pointer"
              >
                <FileCode2 className="w-4 h-4 shrink-0 text-teal-700" />
                <span>
                  {downloadingKey === 'html' ? 'Downloading HTML...' : 'Netlify Single-File (.html)'}
                </span>
                <Download className="w-3.5 h-3.5 shrink-0 text-teal-700" />
              </button>
            </div>
            {downloadError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {downloadError}
              </p>
            )}
            <p className="text-[11px] text-teal-900/80 leading-relaxed">
              <strong>GitHub ZIP</strong> includes the complete Capacitor Android folder and
              auto-APK GitHub Actions workflow. <strong>Single-File HTML</strong> is ready for
              1-click drag-and-drop on Netlify.
            </p>
          </div>

          {/* App metadata summary */}
          <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs">
            <div>
              <p className="text-slate-500">App Name</p>
              <p className="font-semibold text-slate-900 mt-0.5">QuickCare Services</p>
            </div>
            <div>
              <p className="text-slate-500">Package ID</p>
              <p className="font-mono font-semibold text-teal-800 mt-0.5 truncate">
                com.quickcare.sultanganj
              </p>
            </div>
            <div>
              <p className="text-slate-500">Mode</p>
              <p className="font-semibold text-slate-900 mt-0.5">Offline Bundled APK</p>
            </div>
            <div>
              <p className="text-slate-500">Native Features</p>
              <p className="font-semibold text-slate-900 mt-0.5">Camera, WhatsApp, Maps, Back</p>
            </div>
          </div>

          {/* Method 1: GitHub Actions Auto-Build */}
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Github className="w-4 h-4 text-teal-700 shrink-0" />
              <span>Option 1: 1-Click Cloud APK via GitHub Actions (No PC Setup)</span>
            </div>
            <ol className="mt-2.5 space-y-2 text-sm text-slate-700">
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-bold text-teal-700 mt-0.5">1.</span>
                <span>
                  Download <strong>GitHub APK Project (.zip)</strong> above, unzip it, and upload
                  the files to a new GitHub repository.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-bold text-teal-700 mt-0.5">2.</span>
                <span>
                  Open the <strong>Actions</strong> tab in GitHub and select{' '}
                  <strong>Build QuickCare Android APK</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-bold text-teal-700 mt-0.5">3.</span>
                <span>
                  Wait 3–4 minutes for the automatic build to finish, then download{' '}
                  <strong>QuickCare-Services-APK</strong> from Artifacts.
                </span>
              </li>
            </ol>
          </div>

          {/* Method 2: Local Android Studio */}
          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Terminal className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Option 2: Build Locally in Android Studio</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('cmds', LOCAL_COMMANDS)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 transition-colors cursor-pointer"
              >
                {copiedId === 'cmds' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="mt-2 rounded-xl bg-slate-900 text-slate-100 p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
              {LOCAL_COMMANDS}
            </pre>
            <p className="mt-2 text-xs text-slate-500">
              In Android Studio, go to <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong>{' '}
              to generate the installable APK file.
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-teal-50 border border-teal-100 p-3 text-xs text-teal-900">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <span>
              Includes custom QuickCare adaptive icon, teal splash screen, non-overlapping status
              bar, Android 11+ WhatsApp/Call/Maps intents, and camera photo upload permissions.
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
