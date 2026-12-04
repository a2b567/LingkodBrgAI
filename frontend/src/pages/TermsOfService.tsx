import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowLeft, ShieldAlert, CheckCircle2, Bot, Clock, Gavel } from 'lucide-react';

export const TermsOfService: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/santacruz-seal.png"
              alt="Barangay Santa Cruz Official Seal"
              className="w-9 h-9 rounded-full object-contain shrink-0"
            />
            <div>
              <p className="text-sm font-black tracking-tight text-gov-blue-900 dark:text-white group-hover:text-gov-blue-600 transition-colors">
                LingkodBrgyAI
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Barangay Santa Cruz, Bay, Laguna
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/privacy-policy"
              className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-gov-blue-600 dark:hover:text-gov-blue-400 transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gov-blue-600 hover:bg-gov-blue-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <ArrowLeft size={14} />
              Back to Portal
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        {/* Hero Card */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-sm space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gov-blue-500/10 text-gov-blue-700 dark:text-gov-blue-400 border border-gov-blue-500/20 text-[11px] font-black uppercase tracking-wider">
            <FileText size={14} />
            Official LGU E-Services Agreement
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            Terms of Service
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            By accessing or using the <strong>LingkodBrgyAI</strong> portal of <strong>Barangay Santa Cruz, Bay, Laguna (4033)</strong>, you agree to comply with these Terms of Service and all applicable Republic of the Philippines laws and barangay ordinances.
          </p>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Effective Date: January 1, 2026 &bull; Last Updated: December 2026
          </p>
        </section>

        <div className="space-y-6">
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <CheckCircle2 size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                1. Eligibility &amp; Truthfulness of Information
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Resident portal accounts are intended exclusively for bona fide residents, property owners, business operators, and authorized barangay personnel of Barangay Santa Cruz, Bay, Laguna. You certify that all personal data, household records, sectoral proofs (PWD / Senior Citizen IDs), and document purposes submitted are true, accurate, and complete.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Submitting falsified identification, impersonating another resident, or tampering with digital documents constitutes falsification of public documents punishable under the Revised Penal Code of the Philippines and will result in immediate account suspension and legal referral.
            </p>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <Clock size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                2. E-Certificates, Fees &amp; Pickup Schedules
              </h2>
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              <li>Online certificate and permit requests are subject to verification and approval by authorized Barangay Santa Cruz officials before official release.</li>
              <li>Applicable barangay fees follow the current Barangay Revenue Ordinance (Indigency certificates are issued free of charge to qualified indigent residents).</li>
              <li>Released documents include a cryptographic QR code verifiable at <code className="text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">/verify</code>. Any printed copy whose hash fails online ledger verification is deemed invalid.</li>
              <li>Counter pickups and scheduled appointments operate strictly during published Barangay Hall operating hours.</li>
            </ul>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <Bot size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                3. AI Operations Assistant Disclaimer
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              The built-in LingkodBrgyAI assistant and blotter digest tools are provided strictly for operational convenience and informational guidance. AI-generated summaries do not constitute binding legal advice, official Lupon Tagapamayapa resolutions, or final administrative determinations. Always rely on official signed documents issued by the Office of the Punong Barangay.
            </p>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <ShieldAlert size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                4. Account Security &amp; Prohibited Use
              </h2>
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              <li>You are responsible for safeguarding your login credentials and OTP verification codes.</li>
              <li>Automated scraping, brute-force authentication attempts, denial-of-service traffic, or bypassing security controls (rate limiters, RBAC, CAPTCHA) is strictly prohibited and logged for enforcement under the Cybercrime Prevention Act of 2012 (RA 10175).</li>
              <li>Authorized staff accounts must uphold strict confidentiality and use the Privacy Mask when operating in public counters.</li>
            </ul>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <Gavel size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                5. Service Availability &amp; Governing Law
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              While Barangay Santa Cruz strives for continuous 24/7 digital availability, scheduled maintenance or force majeure events may temporarily interrupt online access. Walk-in services remain available at Barangay Santa Cruz Hall during official working hours. These Terms are governed by the laws of the Republic of the Philippines.
            </p>
          </section>
        </div>

        <footer className="pt-4 pb-8 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-center gap-4">
          <span>&copy; 2026 Barangay Santa Cruz, Bay, Laguna</span>
          <span>&bull;</span>
          <Link to="/privacy-policy" className="text-gov-blue-600 dark:text-gov-blue-400 font-bold hover:underline">
            Privacy Policy (RA 10173)
          </Link>
          <span>&bull;</span>
          <Link to="/" className="text-gov-blue-600 dark:text-gov-blue-400 font-bold hover:underline">
            Home Portal
          </Link>
        </footer>
      </main>
    </div>
  );
};

export default TermsOfService;
