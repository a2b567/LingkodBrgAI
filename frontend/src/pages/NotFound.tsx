import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, ArrowLeft, Compass, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

export const NotFound: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 sm:p-10 shadow-xl text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/santacruz-seal.png"
            alt="Barangay Santa Cruz Official Seal"
            className="w-16 h-16 rounded-full object-contain shadow-md"
          />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[11px] font-black uppercase tracking-widest">
            <Compass size={13} />
            Error 404
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Page Not Found
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            The Barangay Santa Cruz portal page you requested could not be found or may have moved.
          </p>
          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl inline-block max-w-full truncate">
            {location.pathname}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft size={15} />
            Go Back
          </button>
          <Link
            to={user ? '/dashboard' : '/'}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gov-blue-600 hover:bg-gov-blue-700 text-white text-xs font-bold shadow-md shadow-gov-blue-600/20 transition-colors"
          >
            <Home size={15} />
            {user ? 'Go to Dashboard' : 'Return to Home Portal'}
          </Link>
        </div>

        <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400">
          <Link to="/login" className="hover:text-gov-blue-600 dark:hover:text-gov-blue-400 transition-colors">
            Citizen Login
          </Link>
          <span>&bull;</span>
          <Link to="/privacy-policy" className="inline-flex items-center gap-1 hover:text-gov-blue-600 dark:hover:text-gov-blue-400 transition-colors">
            <ShieldCheck size={12} />
            Privacy Policy
          </Link>
          <span>&bull;</span>
          <Link to="/terms" className="hover:text-gov-blue-600 dark:hover:text-gov-blue-400 transition-colors">
            Terms
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
