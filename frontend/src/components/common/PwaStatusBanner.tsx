import React from 'react';
import { WifiOff, Wifi, Download, X } from 'lucide-react';

interface PwaStatusBannerProps {
  isOnline: boolean;
  showOnlineToast: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstall: () => void;
}

export const PwaStatusBanner: React.FC<PwaStatusBannerProps> = ({
  isOnline,
  showOnlineToast,
  isInstallable,
  isInstalled,
  onInstall,
}) => {
  const [dismissInstallBanner, setDismissInstallBanner] = React.useState(false);

  return (
    <>
      {/* Offline Status Alert */}
      {!isOnline && (
        <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all duration-300">
          <WifiOff className="w-4 h-4 shrink-0 animate-pulse" />
          <span>
            Offline Mode • No internet detected. All trip data is saved locally on your device!
          </span>
        </div>
      )}

      {/* Online Restored Toast */}
      {showOnlineToast && isOnline && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-semibold animate-bounce">
          <Wifi className="w-4 h-4" />
          <span>Back online! Local data is active.</span>
        </div>
      )}

      {/* Install PWA Prompt Banner */}
      {isInstallable && !isInstalled && !dismissInstallBanner && (
        <div className="bg-slate-900 dark:bg-slate-800 text-white border-b border-slate-700/80 px-4 py-2.5 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold">Install TripKhata App</span>
              <span className="text-slate-400 ml-1.5 hidden sm:inline">
                Access your vacation ledger faster from your home screen, even offline.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onInstall}
              className="px-3 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded-lg font-bold transition-colors cursor-pointer"
            >
              Install
            </button>
            <button
              type="button"
              onClick={() => setDismissInstallBanner(true)}
              className="p-1 text-slate-400 hover:text-white transition-colors"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
