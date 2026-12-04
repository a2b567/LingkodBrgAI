import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Users, Plus, Search, Edit2, Trash2, FileSpreadsheet, QrCode,
  XCircle, UserX, UserCheck, Loader2, Upload, CheckCircle2, Sparkles, Save,
  Eye, EyeOff, ExternalLink, FileText, Download, AlertCircle, KeyRound, Copy, Check,
  Home, GitBranch, Phone, MapPin, Mail, Briefcase, Calendar
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../services/api';
import type { Resident, Household } from '../types';
import { usePrivacyStore } from '../store/privacyStore';
import { maskEmail, maskAddress } from '../utils/privacy';
import { capitalizeName } from '../utils/formatName';
import { FamilyTreeView } from '../components/FamilyTreeView';

// Production-resilient media URL helper (avoids broken hardcoded localhost:8080 URLs in production)
const resolveMediaUrl = (path?: string) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const baseUrl = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
    : (import.meta.env.PROD ? '' : 'http://localhost:8080');
  return `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
};

export const Residents: React.FC = () => {
  const { isPrivacyMode, isItemRevealed, toggleRevealItem } = usePrivacyStore();
  const [residents, setResidents] = useState<Resident[]>([]);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [voterStatus, setVoterStatus] = useState('');
  const [residencyStatus, setResidencyStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Editor Modal states
  const [showModal, setShowModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');

  const [form, setForm] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    suffix: '',
    birthdate: '',
    gender: 'Male',
    civil_status: 'Single',
    occupation: '',
    contact_number: '',
    email: '',
    address: '',
    citizenship: 'Filipino',
    residency_status: 'Permanent',
    voter_status: 'Not Registered',
    is_pregnant: false,
    is_senior: false,
    is_pwd: false,
    household_id: '',
    is_household_head: false,
    relationship_to_head: '',
  });

  // QR Modal States
  const [qrModal, setQrModal] = useState<Resident | null>(null);

  // Resident Profile, Household & Family Tree Modal State
  const [profileModalResident, setProfileModalResident] = useState<Resident | null>(null);
  const [isLoadingProfileModal, setIsLoadingProfileModal] = useState(false);

  const handleOpenProfileModal = async (r: Resident) => {
    setProfileModalResident(r);
    setIsLoadingProfileModal(true);
    try {
      const fresh = await api.residents.get(r.id);
      if (fresh && fresh.id) {
        setProfileModalResident(fresh);
      }
    } catch {
      // Keep the table record if fetch fails
    } finally {
      setIsLoadingProfileModal(false);
    }
  };

  // Resident Account Management / Recovery modal (para sa staff kung hindi ma-open ang account)
  const [accountModalResident, setAccountModalResident] = useState<Resident | null>(null);
  const [fixPassword, setFixPassword] = useState('SantaCruz@2026');
  const [fixEmail, setFixEmail] = useState('');
  const [isFixingAccount, setIsFixingAccount] = useState(false);
  const [fixSuccessInfo, setFixSuccessInfo] = useState<{ message: string; username: string; email: string; new_password: string } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Duplicate name detection map
  const duplicateNameMap = useMemo(() => {
    const map: Record<string, number> = {};
    residents.forEach(r => {
      const key = `${(r.first_name || '').trim().toLowerCase()} ${(r.last_name || '').trim().toLowerCase()}`;
      if (key.trim()) {
        map[key] = (map[key] || 0) + 1;
      }
    });
    return map;
  }, [residents]);

  const handleOpenAccountFix = (r: Resident) => {
    setAccountModalResident(r);
    setFixPassword('SantaCruz@2026');
    setFixEmail(r.email || '');
    setFixSuccessInfo(null);
    setCopiedCreds(false);
  };

  const handleExecuteAccountFix = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountModalResident) return;
    setIsFixingAccount(true);

    try {
      const res = await (api.residents as any).resetAccount(accountModalResident.id, {
        new_password: fixPassword,
        new_email: fixEmail,
      });
      setFixSuccessInfo(res);
      fetchResidents();
    } catch (err: any) {
      alert(err.response?.data?.error || "Hindi maayos ang account. Pakisubukang muli.");
    } finally {
      setIsFixingAccount(false);
    }
  };

  // Import CSV states
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importRows, setImportRows] = useState<any[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<number | null>(null);
  const importFileInputRef = useRef<HTMLInputElement>(null);

  const fetchResidents = async () => {
    setIsLoading(true);
    try {
      const data = await api.residents.list({
        page,
        limit: 10,
        search,
        voter_status: voterStatus,
        residency_status: residencyStatus,
      });
      setResidents(data.data);
      setTotal(data.total);
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  };

  const fetchHouseholdsList = async () => {
    try {
      const data = await api.households.list();
      if (Array.isArray(data)) {
        setHouseholds(data);
      }
    } catch {
      // Ignore if unavailable
    }
  };

  useEffect(() => {
    fetchHouseholdsList();
  }, []);

  useEffect(() => {
    fetchResidents();
  }, [page, voterStatus, residencyStatus]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchResidents();
  };

  

  const handleExportCSV = () => {
    if (residents.length === 0) {
      alert('No resident records available to export.');
      return;
    }

    const headers = ['ID', 'First Name', 'Middle Name', 'Last Name', 'Suffix', 'Gender', 'Birthdate', 'Civil Status', 'Occupation', 'Contact Number', 'Email', 'Address', 'Citizenship', 'Residency Status', 'Voter Status'];

    const csvRows = [
      headers.join(','),
      ...residents.map(r => [
        `"${r.id || ''}"`,
        `"${(r.first_name || '').replace(/"/g, '""')}"`,
        `"${(r.middle_name || '').replace(/"/g, '""')}"`,
        `"${(r.last_name || '').replace(/"/g, '""')}"`,
        `"${(r.suffix || '').replace(/"/g, '""')}"`,
        `"${r.gender || ''}"`,
        `"${r.birthdate ? new Date(r.birthdate).toISOString().split('T')[0] : ''}"`,
        `"${r.civil_status || ''}"`,
        `"${(r.occupation || '').replace(/"/g, '""')}"`,
        `"${(r.contact_number || '').replace(/"/g, '""')}"`,
        `"${(r.email || '').replace(/"/g, '""')}"`,
        `"${(r.address || '').replace(/"/g, '""')}"`,
        `"${r.citizenship || 'Filipino'}"`,
        `"${r.residency_status || 'Permanent'}"`,
        `"${r.voter_status || 'Not Registered'}"`
      ].join(','))
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `resident_registry_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download Sample CSV Format Template
  const handleDownloadSample = () => {
    const headers = [
      'first_name',
      'middle_name',
      'last_name',
      'suffix',
      'gender',
      'birthdate',
      'civil_status',
      'occupation',
      'contact_number',
      'email',
      'address',
      'citizenship',
      'residency_status',
      'voter_status',
      'is_pregnant',
      'is_senior',
      'is_pwd',
    ];

    const sampleRows = [
      [
        'Juan',
        'Reyes',
        'Dela Cruz',
        '',
        'Male',
        '1990-05-15',
        'Married',
        'Carpenter',
        '09171234567',
        'juan.delacruz@example.com',
        'Purok 1, Santa Cruz, Bay, Laguna',
        'Filipino',
        'Permanent',
        'Registered',
        'No',
        'No',
        'No',
      ],
      [
        'Maria',
        'Santos',
        'Garcia',
        '',
        'Female',
        '1995-10-22',
        'Single',
        'Teacher',
        '09189876543',
        'maria.garcia@example.com',
        'Purok 2, Santa Cruz, Bay, Laguna',
        'Filipino',
        'Permanent',
        'Registered',
        'Yes',
        'No',
        'No',
      ],
      [
        'Pedro',
        'Alvarez',
        'Mendoza',
        'Sr.',
        'Male',
        '1958-03-12',
        'Widowed',
        'Retired',
        '09205551234',
        'pedro.mendoza@example.com',
        'Purok 3, Santa Cruz, Bay, Laguna',
        'Filipino',
        'Permanent',
        'Registered',
        'No',
        'Yes',
        'No',
      ],
      [
        'Ana',
        'Lim',
        'Bautista',
        '',
        'Female',
        '2002-08-30',
        'Single',
        'Student',
        '09224445566',
        'ana.bautista@example.com',
        'Purok 4, Santa Cruz, Bay, Laguna',
        'Filipino',
        'Permanent',
        'Not Registered',
        'No',
        'No',
        'Yes',
      ],
    ];

    const csvContent = [
      headers.join(','),
      ...sampleRows.map(row =>
        row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'sample_residents_import.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Robust CSV parser supporting quotes and commas
  const parseCSV = (text: string) => {
    const lines = text.split(/\r\n|\n/).filter(line => line.trim() !== '');
    if (lines.length <= 1) {
      return { headers: [], rows: [] };
    }

    const parseLine = (line: string): string[] => {
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim());
      return values.map(v => v.replace(/^"|"$/g, '').trim());
    };

    const rawHeaders = parseLine(lines[0]);
    const headers = rawHeaders.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const rows = lines.slice(1).map(l => parseLine(l)).filter(r => r.some(v => v !== ''));

    return { headers, rows };
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFile(file);
    setImportErrors([]);
    setImportSuccess(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (!text) {
        setImportErrors(['Selected file is empty.']);
        setImportRows([]);
        return;
      }

      const { headers, rows } = parseCSV(text);
      if (rows.length === 0) {
        setImportErrors(['No valid data rows found in the CSV file.']);
        setImportRows([]);
        return;
      }

      const parsed: any[] = [];
      const errors: string[] = [];

      rows.forEach((vals, index) => {
        const rowNum = index + 2;
        const getValue = (keys: string[]) => {
          for (const k of keys) {
            const idx = headers.findIndex(h => h.includes(k));
            if (idx !== -1 && vals[idx] !== undefined && vals[idx] !== '') return vals[idx];
          }
          return '';
        };

        const getBool = (keys: string[]) => {
          const val = getValue(keys).toLowerCase();
          return val === 'true' || val === '1' || val === 'yes' || val === 'y' || val === 'oo';
        };

        const firstName = getValue(['first', 'fname', 'given']) || vals[0] || '';
        const lastName = getValue(['last', 'lname', 'surname']) || (vals.length > 2 ? vals[2] : vals[1]) || '';
        const middleName = getValue(['middle', 'mname']);
        const suffix = getValue(['suffix', 'ext']);
        const rawGender = getValue(['gender', 'sex']).toLowerCase();
        const gender = rawGender.startsWith('f') ? 'Female' : 'Male';
        
        const rawBday = getValue(['birth', 'bday', 'dob', 'date']);
        let birthdate = '2000-01-01';
        if (rawBday) {
          const d = new Date(rawBday);
          if (!isNaN(d.getTime())) {
            birthdate = d.toISOString().split('T')[0];
          }
        }

        const address = getValue(['address', 'purok', 'zone', 'street']) || 'Barangay Santa Cruz';
        const civilStatus = getValue(['civil', 'marital', 'status']) || 'Single';
        const occupation = getValue(['occupation', 'job', 'work']) || 'Resident';
        const contactNumber = getValue(['contact', 'phone', 'mobile']);
        const email = getValue(['email', 'mail']);
        const citizenship = getValue(['citizenship', 'nationality']) || 'Filipino';
        const residencyStatus = getValue(['residency', 'residence']) || 'Permanent';
        const rawVoter = getValue(['voter']);
        const voterStatus = rawVoter.toLowerCase().includes('not') || rawVoter.toLowerCase().includes('unreg')
          ? 'Not Registered'
          : (rawVoter.toLowerCase().includes('reg') ? 'Registered' : 'Not Registered');

        let isSenior = getBool(['senior']);
        if (!isSenior && birthdate) {
          const age = new Date().getFullYear() - new Date(birthdate).getFullYear();
          if (age >= 60) isSenior = true;
        }

        if (!firstName && !lastName) {
          errors.push(`Row ${rowNum}: Missing resident name.`);
          return;
        }

        parsed.push({
          first_name: firstName || 'Resident',
          middle_name: middleName || '',
          last_name: lastName || 'User',
          suffix: suffix || '',
          gender: gender,
          birthdate: new Date(birthdate).toISOString(),
          civil_status: civilStatus,
          occupation: occupation,
          contact_number: contactNumber,
          email: email,
          address: address,
          citizenship: citizenship,
          residency_status: residencyStatus,
          voter_status: voterStatus,
          is_pregnant: getBool(['pregnant', 'pregnancy']),
          is_senior: isSenior,
          is_pwd: getBool(['pwd', 'disability']),
        });
      });

      setImportErrors(errors);
      setImportRows(parsed);
    };

    reader.readAsText(file);
  };

  const handleExecuteImport = async () => {
    if (importRows.length === 0) return;
    setIsImporting(true);
    let count = 0;
    try {
      for (const row of importRows) {
        try {
          await api.residents.create(row);
          count++;
        } catch (err) {
          console.error('Failed to import resident row:', row, err);
        }
      }
      setImportSuccess(count);
      fetchResidents();
      setTimeout(() => {
        setShowImportModal(false);
        setImportFile(null);
        setImportRows([]);
        setImportSuccess(null);
      }, 1500);
    } catch (err) {
      console.error('Batch import failed:', err);
    } finally {
      setIsImporting(false);
    }
  };

  const handleOpenEdit = (res: Resident) => {
    setEditingId(res.id);
    setForm({
      first_name: res.first_name || '',
      middle_name: res.middle_name || '',
      last_name: res.last_name || '',
      suffix: res.suffix || '',
      birthdate: res.birthdate ? res.birthdate.split('T')[0] : '',
      gender: res.gender || 'Male',
      civil_status: res.civil_status || 'Single',
      occupation: res.occupation || '',
      contact_number: res.contact_number || '',
      email: res.email || '',
      address: res.address || '',
      citizenship: res.citizenship || 'Filipino',
      residency_status: res.residency_status || 'Permanent',
      voter_status: res.voter_status || 'Not Registered',
      is_pregnant: !!res.is_pregnant,
      is_senior: !!res.is_senior,
      is_pwd: !!res.is_pwd,
      household_id: res.household_id || res.household?.id || '',
      is_household_head: !!res.is_household_head,
      relationship_to_head: res.relationship_to_head || (res.is_household_head ? 'Punong Pamilya (Head of Household)' : ''),
    });
    setPhotoUrl(res.profile_photo || '');
    setShowModal(true);
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setForm({
      first_name: '',
      middle_name: '',
      last_name: '',
      suffix: '',
      birthdate: '',
      gender: 'Male',
      civil_status: 'Single',
      occupation: '',
      contact_number: '',
      email: '',
      address: '',
      citizenship: 'Filipino',
      residency_status: 'Permanent',
      voter_status: 'Not Registered',
      is_pregnant: false,
      is_senior: false,
      is_pwd: false,
      household_id: '',
      is_household_head: false,
      relationship_to_head: '',
    });
    setPhotoUrl('');
    setShowModal(true);
  };

  const handleUploadPhoto = async (file: File) => {
    const formData = new FormData();
    formData.append('photo', file);
    try {
      const res = await api.residents.uploadPhoto(formData);
      setPhotoUrl(res.photo_url);
    } catch {
      // Photo upload failed
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    // Strict One-Record Rule: Bawal gumawa ng duplicate resident record
    if (!editingId) {
      const cleanFirst = (form.first_name || '').trim().toLowerCase();
      const cleanLast = (form.last_name || '').trim().toLowerCase();
      const isDuplicate = residents.some(r => 
        (r.first_name || '').trim().toLowerCase() === cleanFirst &&
        (r.last_name || '').trim().toLowerCase() === cleanLast
      );
      if (isDuplicate) {
        alert(`Bawal ang duplicate profile! Mayroon nang umiiral na profile si '${form.first_name} ${form.last_name}' sa Barangay Registry. I-edit o ayusin na lamang ang umiiral na profile sa halip na gumawa ng bago.`);
        setIsSaving(false);
        return;
      }
    }

    try {
      const payload: any = {
        ...form,
        birthdate: new Date(form.birthdate).toISOString(),
        profile_photo: photoUrl,
        household_id: form.household_id ? form.household_id : null,
        is_household_head: form.household_id ? form.is_household_head : false,
        relationship_to_head: form.household_id
          ? (form.relationship_to_head || (form.is_household_head ? 'Punong Pamilya (Head of Household)' : 'Miyembro ng Pamilya'))
          : '',
      };

      if (editingId) {
        await api.residents.update(editingId, payload);
      } else {
        await api.residents.create(payload);
      }

      setShowModal(false);
      fetchResidents();
      fetchHouseholdsList();
    } catch (err: any) {
      alert(err.response?.data?.error || "Nabigong i-save ang resident profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this resident record?')) {
      try {
        await api.residents.delete(id);
        fetchResidents();
      } catch {
        // Delete error
      }
    }
  };

  return (
    <div className="space-y-6 relative z-10">
      
      {/* Header titles */}
      <div className="flex items-center justify-between flex-wrap gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-md">
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-black font-display text-slate-900 dark:text-white tracking-tight uppercase">
            Resident Registry
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
            Manage, update, and search official citizen profiles
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Sample Format Download */}
          <button 
            type="button"
            onClick={handleDownloadSample}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
            title="Download sample CSV format template"
          >
            <FileText size={16} className="text-indigo-600 dark:text-indigo-400" />
            <span>Sample Format</span>
          </button>

          {/* Import CSV Modal Trigger */}
          <button 
            type="button"
            onClick={() => {
              setShowImportModal(true);
              setImportFile(null);
              setImportRows([]);
              setImportErrors([]);
              setImportSuccess(null);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
            title="Import Residents from CSV file"
          >
            <Upload size={16} className="text-blue-600 dark:text-blue-400" />
            <span>Import CSV</span>
          </button>

          {/* Export CSV */}
          <button 
            type="button"
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
            title="Export Resident Registry to CSV file"
          >
            <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400" />
            <span>Export CSV</span>
          </button>

          <button 
            onClick={handleOpenAdd}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-gov-blue-600 to-indigo-700 hover:from-gov-blue-700 hover:to-indigo-800 text-white text-xs font-black rounded-2xl shadow-lg shadow-gov-blue-600/25 border border-blue-400/30 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
          >
            <Plus size={16} strokeWidth={3} />
            <span>Add Resident</span>
          </button>
        </div>
      </div>

      {/* Query Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <Search size={16} className="absolute left-3 top-3 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            placeholder="Search name, zone, or QR..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-gov-blue-500"
          />
        </form>

        <div className="flex gap-3 w-full md:w-auto">
          <select 
            value={voterStatus} 
            onChange={(e) => { setVoterStatus(e.target.value); setPage(1); }}
            title="Voter Status Filter"
            className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl px-3 py-2 text-xs focus:outline-none"
          >
            <option value="">All Voter Status</option>
            <option value="Registered">Registered</option>
            <option value="Not Registered">Not Registered</option>
          </select>

          <select 
            value={residencyStatus} 
            onChange={(e) => { setResidencyStatus(e.target.value); setPage(1); }}
            title="Residency Status Filter"
            className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl px-3 py-2 text-xs focus:outline-none"
          >
            <option value="">All Residency</option>
            <option value="Permanent">Permanent</option>
            <option value="Temporary">Temporary</option>
          </select>
        </div>
      </div>

      {/* Table Data */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/50 dark:border-slate-800/50 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
            <Loader2 size={32} className="animate-spin text-gov-blue-500" />
            <p className="text-xs">Loading residents data...</p>
          </div>
        ) : residents.length === 0 ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400">
            <Users size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-xs font-semibold">No residents found matching criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800">
                  <th className="p-4 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Resident Name</th>
                  <th className="p-4 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Age / Gender</th>
                  <th className="p-4 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Address</th>
                  <th className="p-4 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase text-center">Voter Status</th>
                  <th className="p-4 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase text-center">Residency</th>
                  <th className="p-4 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase text-center">QR ID</th>
                  <th className="p-4 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50 text-xs">
                {residents.map((r) => {
                  const isRevealed = isItemRevealed(r.id);
                  const displayEmail = isRevealed ? (r.email || 'No email') : maskEmail(r.email);
                  const displayAddress = isRevealed ? (r.address || '—') : maskAddress(r.address);
                  const nameKey = `${(r.first_name || '').trim().toLowerCase()} ${(r.last_name || '').trim().toLowerCase()}`;
                  const isDuplicateName = (duplicateNameMap[nameKey] || 0) > 1;

                  return (
                    <tr key={r.id} className={`hover:bg-slate-50/40 dark:hover:bg-slate-800/10 ${isDuplicateName ? 'bg-amber-500/5' : ''}`}>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center flex-shrink-0">
                            {r.profile_photo ? (
                              <img src={resolveMediaUrl(r.profile_photo)} alt={`${capitalizeName(r.first_name)} ${capitalizeName(r.last_name)} profile photo`} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase">{(r.first_name?.[0] || 'R').toUpperCase()}{(r.last_name?.[0] || 'D').toUpperCase()}</span>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleOpenProfileModal(r)}
                                className="font-bold text-left hover:text-gov-blue-600 dark:hover:text-gov-blue-400 transition-colors cursor-pointer"
                                title="Buksan ang Resident Profile, Household at Family Tree"
                              >
                                {capitalizeName(r.last_name) || 'Resident'}, {capitalizeName(r.first_name)} {capitalizeName(r.middle_name)}
                              </button>
                              {isDuplicateName && (
                                <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[8px] font-black uppercase rounded border border-amber-500/30 flex items-center gap-1" title="May higit sa isang profile ang pangalang ito. Bawal ang duplicate profile.">
                                  ⚠️ Duplicate
                                </span>
                              )}
                              {r.is_pregnant && <span title="Pregnant" className="text-[10px]">🤰</span>}
                              {r.is_senior && <span title="Senior Citizen" className="text-[10px]">👴</span>}
                              {r.is_pwd && <span title="Person with Disability" className="text-[9px] bg-blue-600 text-white px-1 rounded font-bold">♿ PWD</span>}
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                {displayEmail}
                                {isPrivacyMode && !isRevealed && (
                                  <span className="text-[8px] bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 px-1 rounded font-mono">PROTECTED</span>
                                )}
                              </span>
                              {r.household?.household_number && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenProfileModal(r)}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-gov-blue-50 dark:bg-gov-blue-950/60 text-gov-blue-700 dark:text-gov-blue-300 border border-gov-blue-200/70 dark:border-gov-blue-800/70 text-[9px] font-bold hover:bg-gov-blue-100 dark:hover:bg-gov-blue-900/60 transition-colors cursor-pointer"
                                  title={`Tingnan ang Household ${r.household.household_number} & Family Tree`}
                                >
                                  <Home size={9} />
                                  {r.household.household_number}
                                  {r.is_household_head ? ' • Head' : ''}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold">{r.age} yrs old</p>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-medium">{r.gender}</span>
                      </td>
                      <td className="p-4 max-w-xs truncate font-medium text-slate-600 dark:text-slate-300">
                        {displayAddress}
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold ${
                          r.voter_status === 'Registered' 
                            ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400' 
                            : 'bg-slate-50 dark:bg-slate-800/80 text-slate-500'
                        }`}>
                          {r.voter_status === 'Registered' ? <UserCheck size={10} /> : <UserX size={10} />}
                          {r.voter_status}
                        </span>
                      </td>
                      <td className="p-4 text-center font-bold">
                        {r.residency_status}
                      </td>
                      <td className="p-4 text-center">
                        <button 
                          onClick={() => setQrModal(r)}
                          className="p-1.5 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700/60 rounded-lg text-slate-500 hover:text-black dark:hover:text-slate-100 transition-colors inline-flex items-center gap-1 text-[10px] font-bold"
                        >
                          <QrCode size={14} className="text-gov-blue-500" />
                          {r.qr_id}
                        </button>
                      </td>
                      <td className="p-4 text-right space-x-1.5">
                        {isPrivacyMode && (
                          <button
                            onClick={() => toggleRevealItem(r.id)}
                            title={isRevealed ? "Mask Citizen PII" : "Reveal Citizen PII (Authorized)"}
                            className="p-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg text-slate-400 hover:text-blue-500 transition-colors inline-flex cursor-pointer"
                          >
                            {isRevealed ? <EyeOff size={14} className="text-blue-500" /> : <Eye size={14} />}
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenProfileModal(r)}
                          title="Tingnan ang Resident Profile, Household & Family Tree"
                          className="p-1.5 hover:bg-gov-blue-50 dark:hover:bg-gov-blue-950/40 rounded-lg text-slate-500 hover:text-gov-blue-600 dark:text-slate-400 dark:hover:text-gov-blue-400 transition-colors inline-flex cursor-pointer"
                        >
                          <GitBranch size={14} />
                        </button>
                        <button 
                          onClick={() => handleOpenAccountFix(r)}
                          title="Ayusin / I-reset ang Account ng Residente (Staff Tool)"
                          className="p-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg text-slate-500 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400 transition-colors inline-flex cursor-pointer"
                        >
                          <KeyRound size={14} />
                        </button>
                        <button 
                          onClick={() => handleOpenEdit(r)}
                          title="Edit Resident"
                          className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-gov-blue-600 transition-colors inline-flex cursor-pointer"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button 
                          onClick={() => handleDelete(r.id)}
                          title="Delete Resident"
                          className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg text-slate-500 hover:text-rose-500 dark:text-slate-400 transition-colors inline-flex cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Simple Pagination */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-500 dark:text-slate-400">Total: {total} records</span>
          <div className="flex gap-2">
            <button 
              disabled={page === 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-xl disabled:opacity-50 font-bold"
            >
              Previous
            </button>
            <button 
              disabled={page * 10 >= total}
              onClick={() => setPage(p => p + 1)}
              className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-xl disabled:opacity-50 font-bold"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Editor Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-2xl sm:max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden glass-panel relative">
            <div className="h-1 bg-gradient-to-r from-gov-blue-600 via-gov-gold-400 to-indigo-600" />
            
            {/* Title */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-gov-blue-500/10 text-gov-blue-600 dark:text-gov-blue-400 rounded-xl border border-gov-blue-500/20">
                  <Users size={18} />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-gov-blue-900 dark:text-gov-blue-300 uppercase tracking-wide">
                    {editingId ? 'Edit Resident Profile' : 'Register New Resident'}
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                    Barangay Santa Cruz Resident Database Entry
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowModal(false)} 
                title="Close Modal" 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-xl transition-colors cursor-pointer"
              >
                <XCircle size={22} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSave} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto scrollbar-thin">
              
              {/* SECTION F: Profile Photo */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-2">
                <span className="text-[10px] font-black text-gov-blue-600 dark:text-gov-blue-400 uppercase tracking-widest block">
                  F. Profile Photo (Litrato ng Mamamayan)
                </span>
                <div className="flex items-center gap-4 pt-1">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center flex-shrink-0 border border-slate-200 dark:border-slate-700 shadow-inner">
                    {photoUrl ? (
                      <img src={resolveMediaUrl(photoUrl)} alt="Resident profile photo preview" className="w-full h-full object-cover" />
                    ) : (
                      <Users size={24} className="text-slate-400 dark:text-slate-500" />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      Mag-upload ng malinaw na 2x2 o 1x1 ID photo (PNG, JPG, WEBP).
                    </p>
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-all text-slate-700 dark:text-slate-200 shadow-sm">
                      <Upload size={14} className="text-gov-blue-500" />
                      Upload Profile Photo
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleUploadPhoto(e.target.files[0]);
                          }
                        }} 
                        className="hidden" 
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* SECTION A: Personal na Impormasyon */}
              <div className="space-y-3">
                <span className="text-[10px] font-black text-gov-blue-600 dark:text-gov-blue-400 uppercase tracking-widest block border-b border-slate-100 dark:border-slate-800 pb-1">
                  A. Personal na Impormasyon (Personal Information)
                </span>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">First Name (Unang Pangalan) *</label>
                    <input type="text" required title="First Name" placeholder="Juan" value={form.first_name} onChange={(e) => setForm({...form, first_name: capitalizeName(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Middle Name (Gitnang Pangalan)</label>
                    <input type="text" title="Middle Name" placeholder="Mercado" value={form.middle_name} onChange={(e) => setForm({...form, middle_name: capitalizeName(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Last Name (Apelyido) *</label>
                    <input type="text" required title="Last Name" placeholder="Dela Cruz" value={form.last_name} onChange={(e) => setForm({...form, last_name: capitalizeName(e.target.value)})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Petsa ng Kapanganakan (Birthdate) *</label>
                    <input 
                      type="date" 
                      required 
                      title="Birthdate" 
                      value={form.birthdate} 
                      onChange={(e) => {
                        const bdate = e.target.value;
                        let isSeniorAuto = form.is_senior;
                        let isPregnantAuto = form.is_pregnant;
                        if (bdate) {
                          const birthYear = new Date(bdate).getFullYear();
                          const currentYear = new Date().getFullYear();
                          if (currentYear - birthYear >= 60) {
                            isSeniorAuto = true;
                            isPregnantAuto = false;
                          }
                        }
                        setForm({
                          ...form,
                          birthdate: bdate,
                          is_senior: isSeniorAuto,
                          is_pregnant: isPregnantAuto
                        });
                      }} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Kasarian (Gender)</label>
                    <select 
                      value={form.gender} 
                      title="Gender" 
                      onChange={(e) => {
                        const g = e.target.value;
                        setForm({
                          ...form,
                          gender: g,
                          is_pregnant: g === 'Male' ? false : form.is_pregnant
                        });
                      }} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white"
                    >
                      <option value="Male">Lalaki (Male)</option>
                      <option value="Female">Babae (Female)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Katayuang Sibil (Civil Status)</label>
                    <select value={form.civil_status} title="Civil Status" onChange={(e) => setForm({...form, civil_status: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white">
                      <option value="Single">Walang Asawa (Single)</option>
                      <option value="Married">Kasal (Married)</option>
                      <option value="Widowed">Biyudo / Biyuda (Widowed)</option>
                      <option value="Single Parent">Solo Parent (Single Parent)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION B: Contact at Trabaho */}
              <div className="space-y-3">
                <span className="text-[10px] font-black text-gov-blue-600 dark:text-gov-blue-400 uppercase tracking-widest block border-b border-slate-100 dark:border-slate-800 pb-1">
                  B. Contact at Trabaho (Contact & Occupation)
                </span>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Numero ng Telepono (Contact Number)</label>
                    <input type="text" title="Contact Number" placeholder="09XX-XXX-XXXX" value={form.contact_number} onChange={(e) => setForm({...form, contact_number: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Email Address</label>
                    <input type="email" title="Email" placeholder="resident@email.com" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Hanapbuhay (Occupation)</label>
                    <input type="text" title="Occupation" placeholder="E.g., Private Employee, Driver, Merchant" value={form.occupation} onChange={(e) => setForm({...form, occupation: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" />
                  </div>
                </div>
              </div>

              {/* SECTION C: Tirahan */}
              <div className="space-y-3">
                <span className="text-[10px] font-black text-gov-blue-600 dark:text-gov-blue-400 uppercase tracking-widest block border-b border-slate-100 dark:border-slate-800 pb-1">
                  C. Tirahan (Complete Address)
                </span>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Kumpletong Address (Street, Purok, Zone, Barangay) *</label>
                  <input type="text" required title="Address" placeholder="Street, Purok, Zone Location..." value={form.address} onChange={(e) => setForm({...form, address: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white" />
                </div>
              </div>

              {/* SECTION D: Katayuan sa Pagboto at Paninirahan */}
              <div className="space-y-3">
                <span className="text-[10px] font-black text-gov-blue-600 dark:text-gov-blue-400 uppercase tracking-widest block border-b border-slate-100 dark:border-slate-800 pb-1">
                  D. Katayuan sa Pagboto at Paninirahan (Voter & Residency Status)
                </span>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Voter Status (Katayuan sa Pagboto)</label>
                    <select value={form.voter_status} title="Voter Status" onChange={(e) => setForm({...form, voter_status: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white">
                      <option value="Not Registered">Not Registered (Hindi Rehistrado)</option>
                      <option value="Registered">Registered (Rehistradong Botante)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Residency Status (Uri ng Paninirahan)</label>
                    <select value={form.residency_status} title="Residency Status" onChange={(e) => setForm({...form, residency_status: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white">
                      <option value="Permanent">Permanent (Permanente)</option>
                      <option value="Temporary">Temporary (Pansamantala / Nangungupahan)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION E: Kalusugan at Priority Category */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950/70 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-3 shadow-inner">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black text-gov-gold-600 dark:text-gov-gold-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Sparkles size={13} className="text-gov-gold-500" />
                    E. KALUSUGAN AT PRIORITY CATEGORY
                  </label>
                  <span className="text-[9px] text-slate-400 font-semibold">Kategorya ng mamamayan</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Pregnant Option */}
                  <label 
                    className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between select-none ${
                      form.is_pregnant 
                        ? 'bg-pink-500/10 dark:bg-pink-500/15 border-pink-500/60 text-pink-700 dark:text-pink-200 shadow-sm ring-1 ring-pink-500/30' 
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg">🤰</span>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                          Pregnant
                        </div>
                        <div className="text-[9px] text-slate-500 dark:text-slate-400 font-medium">
                          Nagdadalang-tao
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.is_pregnant}
                      onChange={(e) => {
                        const isChecked = e.target.checked;
                        setForm({ 
                          ...form, 
                          is_pregnant: isChecked,
                          gender: isChecked ? 'Female' : form.gender,
                          is_senior: isChecked ? false : form.is_senior
                        });
                      }}
                      className="sr-only"
                    />
                    <div className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                      form.is_pregnant ? 'bg-pink-500 border-pink-400 text-white' : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950'
                    }`}>
                      {form.is_pregnant && <CheckCircle2 size={12} />}
                    </div>
                  </label>

                  {/* Senior Citizen Option */}
                  <label 
                    className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between select-none ${
                      form.is_senior 
                        ? 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/60 text-amber-700 dark:text-amber-200 shadow-sm ring-1 ring-amber-500/30' 
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg">👴</span>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white">Senior Citizen</div>
                        <div className="text-[9px] text-slate-500 dark:text-slate-400 font-medium">60+ Years Old</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.is_senior}
                      onChange={(e) => {
                        const isSeniorChecked = e.target.checked;
                        setForm({ 
                          ...form, 
                          is_senior: isSeniorChecked,
                          is_pregnant: isSeniorChecked ? false : form.is_pregnant
                        });
                      }}
                      className="sr-only"
                    />
                    <div className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                      form.is_senior ? 'bg-amber-500 border-amber-400 text-white' : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950'
                    }`}>
                      {form.is_senior && <CheckCircle2 size={12} />}
                    </div>
                  </label>

                  {/* PWD Option */}
                  <label 
                    className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between select-none ${
                      form.is_pwd 
                        ? 'bg-blue-500/10 dark:bg-blue-500/15 border-blue-500/60 text-blue-700 dark:text-blue-200 shadow-sm ring-1 ring-blue-500/30' 
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="px-1.5 py-0.5 bg-blue-600 text-white rounded text-[9px] font-black">♿</span>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white">PWD</div>
                        <div className="text-[9px] text-slate-500 dark:text-slate-400 font-medium">With Disability</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.is_pwd}
                      onChange={(e) => setForm({ ...form, is_pwd: e.target.checked })}
                      className="sr-only"
                    />
                    <div className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                      form.is_pwd ? 'bg-blue-500 border-blue-400 text-white' : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950'
                    }`}>
                      {form.is_pwd && <CheckCircle2 size={12} />}
                    </div>
                  </label>
                </div>
              </div>

              {/* SECTION F: Household & Family Tree */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950/70 rounded-2xl border border-slate-200/70 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800 pb-2">
                  <span className="text-[10px] font-black text-gov-blue-600 dark:text-gov-blue-400 uppercase tracking-widest flex items-center gap-1.5">
                    <GitBranch size={13} />
                    F. HOUSEHOLD AT FAMILY TREE (SAMBAHAYAN)
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">I-edit ang household at relasyon sa pamilya</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">
                      Household Number / Sambahayan
                    </label>
                    <select
                      value={form.household_id}
                      onChange={(e) => {
                        const hhId = e.target.value;
                        setForm({
                          ...form,
                          household_id: hhId,
                          is_household_head: hhId ? form.is_household_head : false,
                          relationship_to_head: hhId
                            ? (form.relationship_to_head || 'Anak (Son / Daughter)')
                            : '',
                        });
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white"
                    >
                      <option value="">-- Walang Household (Unassigned) --</option>
                      {households.map((hh) => {
                        const headLabel = hh.head
                          ? `${capitalizeName(hh.head.first_name)} ${capitalizeName(hh.head.last_name)}`
                          : (hh.head_first_name || hh.head_last_name
                            ? `${capitalizeName(hh.head_first_name)} ${capitalizeName(hh.head_last_name)}`
                            : 'No Head');
                        return (
                          <option key={hh.id} value={hh.id}>
                            {hh.household_number} • {headLabel}{hh.purok ? ` (${hh.purok})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">
                      Relasyon sa Punong Pamilya (Family Tree Role)
                    </label>
                    <select
                      value={form.relationship_to_head}
                      disabled={!form.household_id}
                      onChange={(e) => {
                        const rel = e.target.value;
                        const isHead = rel.toLowerCase().includes('punong pamilya') || rel.toLowerCase().includes('head');
                        setForm({
                          ...form,
                          relationship_to_head: rel,
                          is_household_head: isHead,
                        });
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-gov-blue-500 transition-colors font-medium text-slate-900 dark:text-white disabled:opacity-50"
                    >
                      <option value="">-- Piliin ang Relasyon --</option>
                      <option value="Punong Pamilya (Head of Household)">Punong Pamilya (Head of Household)</option>
                      <option value="Asawa (Spouse)">Asawa (Spouse)</option>
                      <option value="Anak (Son / Daughter)">Anak (Son / Daughter)</option>
                      <option value="Magulang (Parent)">Magulang (Parent)</option>
                      <option value="Kapatid (Sibling)">Kapatid (Sibling)</option>
                      <option value="Apo (Grandchild)">Apo (Grandchild)</option>
                      <option value="Kamag-anak (Relative)">Kamag-anak (Relative)</option>
                      <option value="Kasambahay / Helper">Kasambahay / Helper</option>
                    </select>
                  </div>
                </div>

                {form.household_id && (
                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_household_head}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm({
                          ...form,
                          is_household_head: checked,
                          relationship_to_head: checked
                            ? 'Punong Pamilya (Head of Household)'
                            : (form.relationship_to_head.includes('Punong Pamilya') ? 'Asawa (Spouse)' : form.relationship_to_head),
                        });
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-gov-blue-600 focus:ring-gov-blue-500"
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Itakda bilang Punong Pamilya (Head of Household)
                    </span>
                  </label>
                )}

                {/* Live Family Tree Preview for the selected household */}
                {(() => {
                  const selectedHh = households.find((hh) => hh.id === form.household_id);
                  if (!selectedHh) return null;
                  const currentId = editingId || 'draft-resident';
                  const draftMember: Resident = {
                    id: currentId,
                    first_name: form.first_name || 'Resident',
                    middle_name: form.middle_name,
                    last_name: form.last_name || '',
                    suffix: form.suffix,
                    birthdate: form.birthdate,
                    gender: form.gender,
                    civil_status: form.civil_status,
                    occupation: form.occupation,
                    address: form.address,
                    citizenship: form.citizenship,
                    residency_status: form.residency_status,
                    voter_status: form.voter_status,
                    household_id: selectedHh.id,
                    is_household_head: form.is_household_head,
                    relationship_to_head: form.relationship_to_head || (form.is_household_head ? 'Punong Pamilya (Head of Household)' : 'Miyembro ng Pamilya'),
                    qr_id: '',
                    created_at: '',
                    updated_at: '',
                  };
                  const mergedMembers = [
                    ...(selectedHh.members || []).filter((m) => m.id !== currentId),
                    draftMember,
                  ];
                  const previewHh: Household = {
                    ...selectedHh,
                    head_id: form.is_household_head ? currentId : selectedHh.head_id,
                    head: form.is_household_head ? draftMember : selectedHh.head,
                    members: mergedMembers,
                  };
                  return (
                    <div className="pt-1">
                      <FamilyTreeView
                        household={previewHh}
                        currentResidentId={currentId}
                        compact
                      />
                    </div>
                  );
                })()}
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isSaving}
                  className="px-5 py-2.5 bg-gradient-to-r from-gov-blue-600 to-indigo-600 hover:from-gov-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-extrabold shadow-lg shadow-gov-blue-600/25 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save Resident
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Resident Account Fix & Recovery Modal (Staff Tool para ayusin ang account kung hindi ma-open) */}
      {accountModalResident && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                    Ayusin ang Account ni Resident
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium">
                    I-recover, i-reset ang password, o i-update ang credentials
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAccountModalResident(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <XCircle size={18} />
              </button>
            </div>

            {/* Resident Info Summary Card */}
            <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 text-xs space-y-1">
              <p className="font-extrabold text-slate-900 dark:text-white">
                {accountModalResident.first_name} {accountModalResident.middle_name || ''} {accountModalResident.last_name}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>QR ID: <strong className="text-gov-blue-600">{accountModalResident.qr_id}</strong></span>
                <span>Address: {accountModalResident.address || 'Barangay Santa Cruz'}</span>
              </div>
            </div>

            {!fixSuccessInfo ? (
              <form onSubmit={handleExecuteAccountFix} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 block">
                    Bagong Password para kay Resident
                  </label>
                  <input
                    type="text"
                    value={fixPassword}
                    onChange={(e) => setFixPassword(e.target.value)}
                    required
                    placeholder="e.g. SantaCruz@2026"
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono focus:outline-none focus:border-amber-500 text-slate-900 dark:text-white"
                  />
                  <p className="text-[9px] text-slate-400">
                    Default: <span className="font-mono font-bold text-amber-600 dark:text-amber-400">SantaCruz@2026</span> (Maaaring baguhin)
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 block">
                    Registered Email Address
                  </label>
                  <input
                    type="email"
                    value={fixEmail}
                    onChange={(e) => setFixEmail(e.target.value)}
                    required
                    placeholder="resident@gmail.com"
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:border-amber-500 text-slate-900 dark:text-white"
                  />
                  <p className="text-[9px] text-slate-400">
                    Kung nagbago o nawala ang email ng residente, ilagay ang bago dito.
                  </p>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountModalResident(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Kanselahin
                  </button>
                  <button
                    type="submit"
                    disabled={isFixingAccount}
                    className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-md shadow-amber-600/20 disabled:opacity-50 cursor-pointer"
                  >
                    {isFixingAccount ? 'Inaayos...' : 'Ayusin at I-reset ang Account'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-black">
                    <CheckCircle2 size={18} className="text-emerald-600" />
                    <span>Naayos na ang Account!</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Maaari nang gamitin ng residente ang credentials na ito upang mag-log in sa citizen portal:
                  </p>
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60 space-y-1.5 font-mono text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Username / Email:</span>
                      <strong className="text-slate-900 dark:text-white">{fixSuccessInfo.username || fixSuccessInfo.email}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Temporary Password:</span>
                      <strong className="text-amber-600 dark:text-amber-400 font-bold">{fixSuccessInfo.new_password}</strong>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`Username: ${fixSuccessInfo.username || fixSuccessInfo.email}\nPassword: ${fixSuccessInfo.new_password}`);
                      setCopiedCreds(true);
                      setTimeout(() => setCopiedCreds(false), 2000);
                    }}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedCreds ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                    <span>{copiedCreds ? 'Nakopya Na!' : 'Kopyahin ang Credentials'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountModalResident(null)}
                    className="px-5 py-2.5 bg-gov-blue-600 hover:bg-gov-blue-700 text-white rounded-xl font-bold text-xs cursor-pointer"
                  >
                    Tapos Na
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* QR Verification Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 text-center glass-panel space-y-4">
            <div>
              <h3 className="font-extrabold text-sm text-black dark:text-white uppercase mb-1">Barangay Citizen QR ID</h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">Official Scannable Resident Security ID</p>
            </div>

            <div className="w-48 h-48 bg-white p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md mx-auto flex items-center justify-center">
              <QRCodeSVG 
                value={`${typeof window !== 'undefined' ? window.location.origin : ''}/verify/document/${qrModal.qr_id || `QR-RES-${qrModal.id}`}`}
                size={168}
                level="H"
                includeMargin={false}
              />
            </div>

            <div>
              <h4 className="font-black text-sm text-gov-blue-700 dark:text-gov-blue-300">{qrModal.first_name} {qrModal.last_name}</h4>
              <span className="text-[10px] font-mono bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded font-bold text-slate-500 mt-1 inline-block">
                {qrModal.qr_id || `QR-RES-${qrModal.id}`}
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                Tunay na QR code na nabe-verify sa opisyal na database.
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/85 flex gap-2">
              <a 
                href={`/verify/document/${qrModal.qr_id || `QR-RES-${qrModal.id}`}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink size={13} />
                <span>I-Verify</span>
              </a>
              <button 
                onClick={() => setQrModal(null)}
                className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-colors"
              >
                Isara
              </button>
            </div>
          </div>
        </div>
      )}

    
      {/* ── Import CSV Modal ── */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto">

            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <Upload size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-wider">Import Residents from CSV</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Bulk upload resident records using the standard CSV template</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  setImportFile(null);
                  setImportRows([]);
                  setImportErrors([]);
                }} 
                title="Close" 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <XCircle size={22} />
              </button>
            </div>

            <div className="p-6 space-y-5">

              {/* Download sample format banner */}
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                <FileText size={18} className="text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">Sample CSV Format Template</p>
                  <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80 mt-0.5">
                    Download our official sample CSV to ensure your columns (names, birthdates, addresses, voter status) match the required system format.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSample}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 transition-all flex-shrink-0 cursor-pointer"
                >
                  <Download size={13} />
                  <span>Download Sample</span>
                </button>
              </div>

              {/* File Upload Area */}
              <div
                onClick={() => importFileInputRef.current?.click()}
                className="relative border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-2xl p-7 text-center cursor-pointer transition-colors group"
              >
                <input
                  ref={importFileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-50 dark:group-hover:bg-blue-950/30 flex items-center justify-center transition-colors">
                    <Upload size={22} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
                  </div>
                  {importFile ? (
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-blue-600 dark:text-blue-400">{importFile.name}</p>
                      <p className="text-[11px] text-slate-500">{(importFile.size / 1024).toFixed(1)} KB — Click to change file</p>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Click to select CSV file</p>
                      <p className="text-[11px] text-slate-500">Supports standard .csv file exports</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Validation Errors */}
              {importErrors.length > 0 && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/20 p-4 space-y-1.5 max-h-36 overflow-y-auto">
                  <div className="flex items-center gap-1.5 mb-2">
                    <AlertCircle size={14} className="text-rose-500 flex-shrink-0" />
                    <p className="text-xs font-black text-rose-700 dark:text-rose-400 uppercase tracking-wide">Validation Errors ({importErrors.length})</p>
                  </div>
                  {importErrors.map((err, i) => (
                    <p key={i} className="text-[11px] text-rose-600 dark:text-rose-400 font-medium pl-5">{err}</p>
                  ))}
                </div>
              )}

              {/* Success Alert */}
              {importSuccess !== null && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  <CheckCircle2 size={16} className="text-emerald-500" />
                  <span>Successfully imported {importSuccess} resident{importSuccess !== 1 ? 's' : ''}!</span>
                </div>
              )}

              {/* Preview Table */}
              {importRows.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                      Preview — First {Math.min(importRows.length, 5)} of {importRows.length} Resident{importRows.length > 1 ? 's' : ''}
                    </p>
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-md">
                      {importRows.length} Valid Row{importRows.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 max-h-48 overflow-y-auto">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 sticky top-0">
                          {['Full Name', 'Gender', 'Birthdate', 'Civil Status', 'Address', 'Voter Status'].map(col => (
                            <th key={col} className="px-3 py-2 text-left font-black text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {importRows.slice(0, 5).map((row, i) => (
                          <tr key={i} className="border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {row.last_name}, {row.first_name} {row.middle_name || ''} {row.suffix || ''}
                            </td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{row.gender}</td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{row.birthdate ? row.birthdate.split('T')[0] : '—'}</td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{row.civil_status}</td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap max-w-[140px] truncate">{row.address}</td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                row.voter_status === 'Registered' 
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400' 
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                              }`}>
                                {row.voter_status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  setImportFile(null);
                  setImportRows([]);
                  setImportErrors([]);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={isImporting || importRows.length === 0}
                className="flex items-center gap-2 px-5 py-2 bg-gov-blue-600 hover:bg-gov-blue-700 text-white rounded-xl text-xs font-bold shadow-md disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isImporting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <Upload size={13} />
                    <span>Import {importRows.length > 0 ? `${importRows.length} Residents` : 'Residents'}</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Resident Profile, Household & Family Tree Modal */}
      {profileModalResident && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="h-1 bg-gradient-to-r from-gov-blue-600 via-gov-gold-400 to-indigo-600 shrink-0" />

            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gov-blue-50 dark:bg-gov-blue-950/60 border border-gov-blue-200 dark:border-gov-blue-800 flex items-center justify-center text-gov-blue-600 dark:text-gov-blue-400 font-black text-sm shrink-0 overflow-hidden">
                  {profileModalResident.profile_photo ? (
                    <img src={resolveMediaUrl(profileModalResident.profile_photo)} alt={`${profileModalResident.first_name} ${profileModalResident.last_name} profile photo`} className="w-full h-full object-cover" />
                  ) : (
                    <span>{(profileModalResident.first_name?.[0] || 'R')}{(profileModalResident.last_name?.[0] || 'D')}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                      {profileModalResident.first_name} {profileModalResident.middle_name ? `${profileModalResident.middle_name} ` : ''}{profileModalResident.last_name} {profileModalResident.suffix || ''}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold font-mono">
                      {profileModalResident.qr_id}
                    </span>
                    {profileModalResident.is_household_head && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold border border-amber-200 dark:border-amber-800">
                        Punong Pamilya
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Resident Profile • Household & Visual Family Tree
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalResident(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Close"
              >
                <XCircle size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {/* Personal Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <Calendar size={10} /> Age / Gender / Status
                  </span>
                  <p className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                    {profileModalResident.age ? `${profileModalResident.age} yrs` : '—'} • {profileModalResident.gender || '—'} • {profileModalResident.civil_status || '—'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <Phone size={10} /> Contact Number
                  </span>
                  <p className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                    {profileModalResident.contact_number || 'Walang nakatala'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <Mail size={10} /> Email Address
                  </span>
                  <p className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                    {profileModalResident.email || 'Walang email'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                    <Briefcase size={10} /> Occupation & Voter
                  </span>
                  <p className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                    {profileModalResident.occupation || 'Resident'} • {profileModalResident.voter_status || '—'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <MapPin size={14} className="text-gov-blue-500 shrink-0" />
                <span className="font-semibold">{profileModalResident.address || 'Barangay Santa Cruz, Bay, Laguna'}</span>
              </div>

              {/* Household & Family Tree */}
              {isLoadingProfileModal && !profileModalResident.household ? (
                <div className="p-8 text-center flex flex-col items-center gap-2 text-slate-500">
                  <Loader2 size={24} className="animate-spin text-gov-blue-500" />
                  <p className="text-xs font-medium">Loading Household & Family Tree...</p>
                </div>
              ) : (
                <FamilyTreeView
                  household={profileModalResident.household}
                  currentResidentId={profileModalResident.id}
                  onSelectMember={(member) => handleOpenProfileModal(member)}
                />
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const target = profileModalResident;
                  setProfileModalResident(null);
                  handleOpenEdit(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Edit2 size={13} />
                Edit Resident Info
              </button>
              <button
                type="button"
                onClick={() => setProfileModalResident(null)}
                className="px-5 py-2 bg-gov-blue-600 hover:bg-gov-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
export default Residents;
