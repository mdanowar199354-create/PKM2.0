import { useState } from 'react';
import { Check, Copy, Download, Share2, WifiOff, X } from 'lucide-react';
import { EMBLEM_SRC } from '../lib/firebase';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function useShareAppLink() {
  const [copied, setCopied] = useState(false);

  const shareOrCopy = async (appUrl?: string) => {
    const url = appUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: 'মাদ্রাসা পোর্টাল',
          text: 'মাদ্রাসা পোর্টাল অনলাইন অ্যাপ — নিচের লিংকে খুলে মোবাইলে ইনস্টল করুন:',
          url,
        });
        return 'shared';
      } catch {
        // User cancelled or share unsupported, fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      return 'copied';
    } catch {
      return 'failed';
    }
  };

  return { copied, shareOrCopy };
}

export function PWAInstallModal({ onClose }: { onClose: () => void }) {
  const { isInstallable, isIOS, install } = usePWAInstall();
  const { copied, shareOrCopy } = useShareAppLink();
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4 no-print" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={EMBLEM_SRC}
              alt="অ্যাপ আইকন"
              referrerPolicy="no-referrer"
              className="h-12 w-12 shrink-0 rounded-xl border border-[#D4DFDA] bg-white p-1 object-contain shadow-xs"
            />
            <div>
              <h3 className="text-lg font-bold text-[#13231D]">অ্যাপ ডাউনলোড ও ইনস্টল করুন</h3>
              <p className="mt-0.5 text-xs text-[#52665E]">
                যেকোনো অ্যান্ড্রয়েড, আইফোন বা কম্পিউটারে অ্যাপ হিসেবে ব্যবহার করুন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
            aria-label="বন্ধ করুন"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isInstallable && (
          <button
            type="button"
            onClick={async () => {
              const ok = await install();
              if (ok) onClose();
            }}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] text-sm font-semibold text-white shadow-sm transition hover:bg-[#09523C]"
          >
            <Download className="h-5 w-5" />
            <span>এখনই মোবাইলে ইনস্টল করুন</span>
          </button>
        )}

        {/* Shareable App Link */}
        <div className="mt-4 rounded-xl border border-[#D4DFDA] bg-[#F6F8F7] p-3.5">
          <div className="text-xs font-semibold text-[#384D45]">অ্যাপের সরাসরি লিংক</div>
          <div className="mt-2 flex items-center gap-2">
            <input
              readOnly
              value={appUrl}
              onFocus={(e) => e.target.select()}
              className="h-10 min-w-0 flex-1 rounded-lg border border-[#D4DFDA] bg-white px-2.5 font-mono text-xs text-[#13231D]"
            />
            <button
              type="button"
              onClick={() => shareOrCopy(appUrl)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#0D6B4F] px-3 text-xs font-medium text-white hover:bg-[#09523C]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'কপি হয়েছে' : 'কপি'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => shareOrCopy(appUrl)}
            className="mt-2.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4DFDA] bg-white text-xs font-medium text-[#13231D] hover:bg-[#ECF5F1]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#0D6B4F]" />
            <span>WhatsApp / Messenger-এ লিংক শেয়ার করুন</span>
          </button>
        </div>

        {/* Manual Install Steps */}
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#384D45]">
          <div className="font-semibold text-[#13231D]">
            {isIOS ? 'iPhone / iPad-এ ইনস্টল করার নিয়ম:' : 'অ্যান্ড্রয়েড মোবাইলে ইনস্টল করার নিয়ম:'}
          </div>
          {isIOS ? (
            <ol className="space-y-1.5 text-xs text-[#384D45]">
              <li>১. Safari ব্রাউজারে উপরের লিংকটি খুলুন।</li>
              <li>২. নিচে <strong>Share</strong> বাটনে ট্যাপ করুন।</li>
              <li>৩. স্ক্রল করে <strong>Add to Home Screen → Add</strong> চাপুন।</li>
            </ol>
          ) : (
            <ol className="space-y-1.5 text-xs text-[#384D45]">
              <li>১. Chrome ব্রাউজারে উপরের লিংকটি খুলুন।</li>
              <li>২. ডানদিকে উপরে <strong>তিন ডট (⋮)</strong> মেনুতে ট্যাপ করুন।</li>
              <li>৩. <strong>Install app</strong> অথবা <strong>Add to Home screen</strong> চাপুন।</li>
              <li>৪. হোম স্ক্রিনে <strong>মাদ্রাসা</strong> আইকন চলে আসবে এবং সাধারণ অ্যাপের মতো চলবে।</li>
            </ol>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-11 w-full rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#13231D] hover:bg-[#EFF4F1]"
        >
          বন্ধ করুন
        </button>
      </div>
    </div>
  );
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0D6B4F] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#09523C] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>{compact ? 'ডাউনলোড' : 'অ্যাপ ডাউনলোড করুন'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] bg-white px-3 py-2 text-sm font-medium text-[#13231D] transition hover:bg-[#ECF5F1] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 text-[#0D6B4F]" />
        <span>{compact ? 'ডাউনলোড' : 'অ্যাপ ডাউনলোড করুন'}</span>
      </button>

      {showGuide && <PWAInstallModal onClose={() => setShowGuide(false)} />}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl bg-[#B45309] px-4 py-2.5 text-sm font-medium text-white shadow-lg lg:bottom-5 lg:left-auto lg:right-5 no-print">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>ইন্টারনেট সংযোগ নেই — অফলাইন মোডে আছেন</span>
    </div>
  );
}
