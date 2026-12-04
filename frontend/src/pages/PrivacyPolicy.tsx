import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Lock, Database, FileCheck, UserCheck, Mail, MapPin, Scale } from 'lucide-react';

export const PrivacyPolicy: React.FC = () => {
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
              to="/terms"
              className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-gov-blue-600 dark:hover:text-gov-blue-400 transition-colors"
            >
              Terms of Service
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-black uppercase tracking-wider">
            <ShieldCheck size={14} />
            Republic Act No. 10173 Compliant
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            Data Privacy Policy
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            The Local Government Unit of <strong>Barangay Santa Cruz, Municipality of Bay, Province of Laguna (4033)</strong> respects your right to privacy and is committed to protecting personal and sensitive personal information processed through the <strong>LingkodBrgyAI</strong> Barangay Management Information System in strict accordance with the <strong>Data Privacy Act of 2012 (Republic Act No. 10173)</strong> and its Implementing Rules and Regulations (IRR).
          </p>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Effective Date: January 1, 2026 &bull; Last Updated: December 2026
          </p>
        </section>

        {/* Policy Sections */}
        <div className="space-y-6">
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <Database size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                1. Personal Information We Collect
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              When you register as a resident, request official barangay services, or interact with Barangay Santa Cruz personnel through LingkodBrgyAI, we collect only information necessary for legitimate public service delivery:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              <li><strong>Identity &amp; Demographic Records (RBI):</strong> Full name, birthdate, gender, civil status, voter status, residency address (Purok/Sitio), contact details, and optional profile photo.</li>
              <li><strong>Household &amp; Socio-Economic Profiling:</strong> Household code, household head and family member relationships, housing tenure, 4Ps / sectoral classification (Senior Citizen, PWD, Solo Parent, Indigent), and supporting ID verification proofs.</li>
              <li><strong>Public Service Transactions:</strong> Certificate and clearance requests, business permit records, lobby appointment bookings, Katarungang Pambarangay blotter records, and Barangay Health Center visit/dispensing logs.</li>
              <li><strong>Security &amp; Audit Logs:</strong> Login timestamps, IP/device audit metadata, and transaction trails maintained for accountability and anti-fraud compliance.</li>
            </ul>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <FileCheck size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                2. Purpose &amp; Legal Basis of Processing
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Your personal data is collected and processed strictly under our statutory mandate pursuant to the <strong>Local Government Code of 1991 (RA 7160)</strong>, DILG Registry of Barangay Inhabitants (RBI) directives, and your explicit consent during registration for the following purposes:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              <li>Issuance and cryptographic QR verification of Barangay Clearances, Certificates of Indigency, Residency, Business Permits, and Resident Digital IDs.</li>
              <li>Delivery of Barangay Health Center consultations, immunization/medicine dispensing, and social welfare assistance.</li>
              <li>Administration of Katarungang Pambarangay mediation proceedings and public safety coordination.</li>
              <li>Scheduling of counter appointments, queue notifications, and official community advisories.</li>
            </ul>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <Lock size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                3. Data Security, Storage &amp; Access Controls
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              We implement organizational, physical, and technical safeguards to prevent unauthorized access, alteration, disclosure, or destruction of resident data:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              <li>All traffic between your browser and our servers is encrypted via HTTPS/TLS with Strict Transport Security (HSTS).</li>
              <li>Passwords are stored using cryptographic hashing; API endpoints enforce JWT authentication and strict Role-Based Access Control (RBAC).</li>
              <li>Staff portals apply automatic <strong>Privacy Masking</strong> to conceal sensitive resident emails, addresses, and contact numbers during shoulder-surfing exposure.</li>
              <li>We do <strong>not</strong> sell, rent, or share resident data with third-party marketers or commercial advertisers.</li>
            </ul>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <Scale size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                4. Essential Cookies &amp; Browser Storage
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              LingkodBrgyAI uses strictly necessary browser storage (<code className="text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">localStorage</code>, <code className="text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">sessionStorage</code>, and Service Worker caching) solely to maintain authenticated sessions, remember your light/dark theme preference, support Progressive Web App (PWA) offline access, and record your privacy notice acknowledgment. We do not deploy cross-site advertising cookies.
            </p>
          </section>

          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-gov-blue-600 dark:text-gov-blue-400">
              <UserCheck size={18} />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                5. Your Rights as a Data Subject (RA 10173)
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Under the Data Privacy Act of 2012, you have the right to:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              <li><strong>Be Informed</strong> about how your personal data is collected, processed, and retained.</li>
              <li><strong>Access &amp; Rectify</strong> your resident profile and request correction of inaccurate or outdated records through the Barangay Secretary.</li>
              <li><strong>Object or Request Erasure/Blocking</strong> of non-statutory personal data, subject to Philippine public record retention laws (National Archives of the Philippines Act, RA 9470).</li>
              <li><strong>Lodge a Complaint</strong> with our Barangay Data Protection Officer or the National Privacy Commission (NPC).</li>
            </ul>
          </section>

          <section className="bg-gov-blue-50/70 dark:bg-gov-blue-950/30 rounded-3xl border border-gov-blue-200/80 dark:border-gov-blue-900/60 p-6 sm:p-8 space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              6. Data Protection Officer (DPO) Contact
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              For privacy inquiries, record correction requests, or data security concerns, please contact the Office of the Barangay Secretary / Data Protection Officer:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <div className="flex items-start gap-2">
                <MapPin size={15} className="text-gov-blue-600 dark:text-gov-blue-400 shrink-0 mt-0.5" />
                <span>Barangay Hall, F.T. San Luis Avenue, Brgy. Santa Cruz, Bay, Laguna 4033</span>
              </div>
              <div className="flex items-start gap-2">
                <Mail size={15} className="text-gov-blue-600 dark:text-gov-blue-400 shrink-0 mt-0.5" />
                <span>brgysantacruz.bay@laguna.gov.ph</span>
              </div>
            </div>
          </section>
        </div>

        <footer className="pt-4 pb-8 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-center gap-4">
          <span>&copy; 2026 Barangay Santa Cruz, Bay, Laguna</span>
          <span>&bull;</span>
          <Link to="/terms" className="text-gov-blue-600 dark:text-gov-blue-400 font-bold hover:underline">
            Terms of Service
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

export default PrivacyPolicy;
