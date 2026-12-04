import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';

const STORAGE_KEY = 'lingkodbrgy_cookie_consent_v1';

export const CookieBanner: React.FC = () => {
  const location = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  // Keep public lobby kiosks & TV queue monitors completely unobstructed
  if (
    !visible ||
    location.pathname.startsWith('/kiosk') ||
    location.pathname === '/privacy-policy' ||
    location.pathname === '/terms'
  ) {
    return null;
  }

  const handleAcknowledge = (choice: 'accepted' | 'dismissed') => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ status: choice, timestamp: new Date().toISOString() }));
    } catch {
      // ignore storage quota errors
    }
    setVisible(false);
  };

  return (
    <aside
      aria-label="Data Privacy and Essential Cookies Notice"
      className="fixed bottom-20 md:bottom-5 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[calc(100%-2rem)] sm:max-w-lg z-[70]"
    >
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gov-blue-50 dark:bg-gov-blue-950/60 text-gov-blue-600 dark:text-gov-blue-400 border border-gov-blue-200/70 dark:border-gov-blue-800/70 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck size={16} />
            </div>
            <div className="space-y-1">
              <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                Privacy &amp; Essential Cookies (RA 10173)
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                LingkodBrgyAI uses essential browser storage strictly for secure login sessions, theme preferences, and offline PWA support—never for third-party ads. Read our{' '}
                <Link to="/privacy-policy" className="text-gov-blue-600 dark:text-gov-blue-400 font-bold hover:underline">
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link to="/terms" className="text-gov-blue-600 dark:text-gov-blue-400 font-bold hover:underline">
                  Terms
                </Link>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleAcknowledge('dismissed')}
            aria-label="Close privacy banner"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2">
          <Link
            to="/privacy-policy"
            className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Learn More
          </Link>
          <button
            type="button"
            onClick={() => handleAcknowledge('accepted')}
            className="px-4 py-1.5 rounded-xl bg-gov-blue-600 hover:bg-gov-blue-700 text-white text-[11px] font-bold shadow-sm transition-colors cursor-pointer"
          >
            Accept &amp; Continue
          </button>
        </div>
      </div>
    </aside>
  );
};

export default CookieBanner;
