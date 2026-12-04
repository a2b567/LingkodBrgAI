import React, { useRef, useState } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
import { AlertCircle, RefreshCw, ShieldCheck, CheckCircle2 } from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// Google reCAPTCHA v2 Site Key
// Google's public test key ("6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI") always
// passes and displays a red testing banner in production.
// If a REAL production VITE_RECAPTCHA_SITE_KEY is configured, we render Google
// reCAPTCHA v2; otherwise we render our built-in human math security challenge
// so production is protected against automated bots without any test banner.
// ─────────────────────────────────────────────────────────────────────────────
const GOOGLE_TEST_SITE_KEY = '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI';
const ENV_RECAPTCHA_KEY = (import.meta.env.VITE_RECAPTCHA_SITE_KEY || '').trim();
const HAS_PRODUCTION_RECAPTCHA =
  Boolean(ENV_RECAPTCHA_KEY) && ENV_RECAPTCHA_KEY !== GOOGLE_TEST_SITE_KEY;

export interface RobotCaptchaProps {
  isVerified?: boolean;
  onVerify?: (verified: boolean) => void;
  onCodeChange?: (code: string) => void;
  value?: string;
  onChange?: (val: string) => void;
  error?: boolean;
  captchaRef?: React.RefObject<ReCAPTCHA>;
}

const generateChallenge = () => {
  const a = Math.floor(Math.random() * 8) + 2; // 2..9
  const b = Math.floor(Math.random() * 8) + 2; // 2..9
  return { a, b, answer: a + b };
};

export const RobotCaptcha: React.FC<RobotCaptchaProps> = ({
  onChange,
  onCodeChange,
  onVerify,
  error = false,
  captchaRef: externalRef,
}) => {
  const internalRef = useRef<ReCAPTCHA>(null);
  const captchaRef = externalRef || internalRef;

  const [challenge, setChallenge] = useState(() => generateChallenge());
  const [userAnswer, setUserAnswer] = useState('');
  const [localError, setLocalError] = useState('');
  const [solved, setSolved] = useState(false);

  const emitToken = (token: string) => {
    if (onChange) onChange(token);
    if (onCodeChange) onCodeChange(token);
    if (onVerify) onVerify(Boolean(token));
  };

  const handleRecaptchaChange = (token: string | null) => {
    emitToken(token ?? '');
  };

  const handleRecaptchaExpired = () => {
    emitToken('');
  };

  const handleRefreshChallenge = () => {
    setChallenge(generateChallenge());
    setUserAnswer('');
    setLocalError('');
    setSolved(false);
    emitToken('');
  };

  const handleVerifyChallenge = () => {
    const parsed = parseInt(userAnswer.trim(), 10);
    if (Number.isNaN(parsed) || parsed !== challenge.answer) {
      setLocalError('Incorrect answer. Please try again.');
      setUserAnswer('');
      setChallenge(generateChallenge());
      emitToken('');
      return;
    }

    setLocalError('');
    setSolved(true);
    const nonce = Math.random().toString(36).slice(2, 10);
    emitToken(`human-verified-${Date.now()}-${nonce}`);
  };

  if (HAS_PRODUCTION_RECAPTCHA) {
    return (
      <div className="w-full space-y-1.5">
        <div
          className={`w-full flex items-center justify-center rounded-2xl border transition-all duration-200 overflow-hidden py-1 ${
            error
              ? 'border-rose-300 dark:border-rose-800 ring-2 ring-rose-500/20 bg-rose-50/30 dark:bg-rose-950/20'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
          }`}
        >
          <ReCAPTCHA
            ref={captchaRef}
            sitekey={ENV_RECAPTCHA_KEY}
            onChange={handleRecaptchaChange}
            onExpired={handleRecaptchaExpired}
            theme="light"
          />
        </div>

        {error && (
          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 pl-1 animate-in fade-in duration-200">
            <AlertCircle size={13} />
            Please complete the CAPTCHA before continuing.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-2.5 text-left">
      <div
        className={`w-full rounded-2xl border p-4 space-y-3 transition-all duration-200 ${
          error || localError
            ? 'border-rose-300 dark:border-rose-800 ring-2 ring-rose-500/20 bg-rose-50/30 dark:bg-rose-950/20'
            : solved
            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20'
            : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-gov-blue-600 dark:text-gov-blue-400 shrink-0" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Human Verification
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefreshChallenge}
            aria-label="Refresh security challenge"
            title="New challenge"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw size={13} />
          </button>
        </div>

        {solved ? (
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400 py-1">
            <CheckCircle2 size={16} />
            <span>Verified human user</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 select-none">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Solve to continue:
              </span>
              <span className="font-mono text-base font-black tracking-widest text-gov-blue-700 dark:text-gov-blue-300">
                {challenge.a} + {challenge.b} = ?
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                maxLength={3}
                value={userAnswer}
                onChange={(e) => {
                  setUserAnswer(e.target.value.replace(/[^0-9]/g, ''));
                  if (localError) setLocalError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleVerifyChallenge();
                  }
                }}
                placeholder="Type answer"
                aria-label={`What is ${challenge.a} plus ${challenge.b}`}
                className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-gov-blue-500 focus:ring-2 focus:ring-gov-blue-500/20"
              />
              <button
                type="button"
                onClick={handleVerifyChallenge}
                disabled={!userAnswer.trim()}
                className="px-4 py-2 rounded-xl bg-gov-blue-600 hover:bg-gov-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer shrink-0"
              >
                Verify
              </button>
            </div>
          </div>
        )}
      </div>

      {(localError || error) && (
        <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 pl-1 animate-in fade-in duration-200">
          <AlertCircle size={13} />
          {localError || 'Please complete the security check before continuing.'}
        </p>
      )}
    </div>
  );
};

// Aliased export for compatibility with existing imports in Login.tsx & CaptchaModal.tsx
export const VisualCaptcha = RobotCaptcha;
export default RobotCaptcha;
