import React, { useState, useEffect } from 'react';
import { Download, Share } from 'lucide-react';
import { BottomSheet } from './bento';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSPrompt, setShowIOSPrompt] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;
  if (!deferredPrompt && !isIOS) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else if (isIOS) {
      setShowIOSPrompt(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        aria-label="Install DairyFlow app"
        className="min-h-[36px] px-3 rounded-full bg-sage text-forest inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em] active:scale-[0.97] transition-transform cursor-pointer"
      >
        <Download size={13} strokeWidth={2.5} />
        <span>Install app</span>
      </button>

      <BottomSheet
        open={showIOSPrompt}
        onClose={() => setShowIOSPrompt(false)}
        title="Install DairyFlow"
        subtitle="Add DairyFlow to your Home Screen for full offline access"
      >
        <div className="space-y-4">
          <div className="rounded-[20px] bg-canvas border border-line p-4 space-y-3 text-[13px] font-medium text-ink">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-sage text-forest font-extrabold text-[12px] flex items-center justify-center shrink-0">
                1
              </span>
              <span className="inline-flex items-center gap-1.5">
                Tap the <Share size={15} className="text-forest" /> Share icon in Safari
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-sage text-forest font-extrabold text-[12px] flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Scroll down and select <strong>Add to Home Screen</strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-sage text-forest font-extrabold text-[12px] flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                Tap <strong>Add</strong> in the top-right corner
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowIOSPrompt(false)}
            className="w-full min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta cursor-pointer active:scale-[0.98] transition-transform"
          >
            Got it
          </button>
        </div>
      </BottomSheet>
    </>
  );
};
