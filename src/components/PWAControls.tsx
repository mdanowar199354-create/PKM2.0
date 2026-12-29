import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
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
        <span>{compact ? 'ইনস্টল' : 'অ্যাপ ইনস্টল করুন'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] bg-white px-3 py-2 text-sm font-medium text-[#13231D] transition hover:bg-[#EFF4F1] whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-4 w-4 text-[#0D6B4F]" />
        <span>{compact ? 'মোবাইল' : 'মোবাইলে রাখুন'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-semibold text-[#13231D]">
                মোবাইলে অ্যাপ হিসেবে রাখুন
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
                aria-label="বন্ধ করুন"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#384D45]">
                <li>১. Safari ব্রাউজারের নিচে <strong>Share</strong> বাটনে ট্যাপ করুন।</li>
                <li>২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।</li>
                <li>৩. ডানদিকে উপরে <strong>Add</strong> চাপুন।</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#384D45]">
                <li>১. Chrome ব্রাউজারের ডানদিকে উপরে <strong>তিন ডট (⋮)</strong> মেনুতে ট্যাপ করুন।</li>
                <li>২. <strong>Install app</strong> অথবা <strong>Add to Home screen</strong> নির্বাচন করুন।</li>
                <li>৩. <strong>Install</strong> বাটনে ট্যাপ করলেই হোম স্ক্রিনে অ্যাপ চলে আসবে।</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 h-11 w-full rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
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
