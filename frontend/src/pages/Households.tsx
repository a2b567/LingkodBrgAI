import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, Plus, Search, Edit2, Trash2, 
  MapPin, Loader2, Sparkles, UserPlus, XCircle, Users, ShieldAlert,
  User, DollarSign, Phone, Trash, CheckCircle2, ChevronRight, RefreshCw,
  Eye, EyeOff, Info, Download, Upload, FileText, AlertCircle, UserCheck
} from 'lucide-react';
import { api } from '../services/api';
import type { Household, Resident, HouseholdMemberInfo } from '../types';
import { PageHeader, Badge, Button, EmptyState } from '../components/ui';
import { usePrivacyStore } from '../store/privacyStore';
import { maskAddress } from '../utils/privacy';
import { HouseholdDetailsModal } from '../components/HouseholdDetailsModal';
import { FamilyTreeView } from '../components/FamilyTreeView';
import { capitalizeName } from '../utils/formatName';


const SANTA_CRUZ_PUROKS = [
  'Purok 1',
  'Purok 2',
  'Purok 3',
  'Purok 4',
  'Purok 5',
  'Purok 6',
  'Purok 7',
  'Sitio Calo',
  'Sitio Luyong',
  'Sitio Ilaya',
  'Sitio Ibaba',
  'F.T. San Luis Avenue',
];

const resolveHouseholdPurok = (h: Household): string => {
  if (h.purok && h.purok.trim()) return h.purok.trim();
  const addr = (h.address || '').toLowerCase();
  for (const p of SANTA_CRUZ_PUROKS) {
    if (addr.includes(p.toLowerCase())) return p;
  }
  const match = (h.address || '').match(/\b(Purok\s*\d+|Sitio\s+[A-Za-z]+)\b/i);
  if (match) return match[1];
  return 'Unassigned Purok';
};

export const Households: React.FC = () => {
  const { isPrivacyMode, isItemRevealed, toggleRevealItem } = usePrivacyStore();
  const [households, setHouseholds] = useState<Household[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]); // For member assignment dropdown
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [poverty, setPoverty] = useState('');
  const [purokFilter, setPurokFilter] = useState('');

  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Resident Selector Modal states for Household creation
  const [showResidentPickerModal, setShowResidentPickerModal] = useState(false);
  const [residentPickerSearch, setResidentPickerSearch] = useState('');
  const [selectedRelationForMember, setSelectedRelationForMember] = useState<string>('Asawa (Spouse)');
  const [activeTab, setActiveTab] = useState<'head' | 'family' | 'housing' | 'economy' | 'contact'>('head');

  // View Details modal state
  const [viewingHousehold, setViewingHousehold] = useState<Household | null>(null);

  const defaultFormState = {
    household_number: '',
    poverty_level: 'Non-Poor',
    address: '',
    head_id: '',

    // 1. Household Head Details
    head_first_name: '',
    head_middle_name: '',
    head_last_name: '',
    head_birthdate: '',
    head_birthplace: '',
    head_gender: 'Male',
    head_civil_status: 'Single',
    head_religion: 'Roman Catholic',
    head_education: 'College',
    head_occupation: '',
    head_monthly_income: '',

    // 2. Family Composition (List of Housemates)
    family_members_list: [] as HouseholdMemberInfo[],

    // 3. Housing & Property Info
    housing_tenure: 'Owned',
    house_materials: 'Concrete',
    number_of_rooms: '2',
    water_source: 'Maynilad / Local Waterworks',
    power_source: 'Meralco / Local Electric Coop',
    toilet_type: 'Flush Toilet',
    waste_disposal: 'Garbage Collection',

    // 4. Socio-Economic & 4Ps
    total_family_income: '',
    other_income_sources: 'None',
    is_4ps_member: false,
    special_categories: 'None',
    philhealth_coverage: 'Yes',

    // 5. Contact Details
    contact_number: '',
    email_address: '',

    // 6. Purok / Sitio
    purok: '',
  };

  const [form, setForm] = useState(defaultFormState);

  const [assignForm, setAssignForm] = useState({
    household_id: '',
    resident_id: '',
    is_head: false,
  });

  const fetchHouseholds = async () => {
    setIsLoading(true);
    try {
      const data = await api.households.list({
        address: search,
        poverty_level: poverty,
      });
      setHouseholds(data);
    } catch {
      // Fetch error
    } finally {
      setIsLoading(false);
    }
  };

  const fetchResidentsWithoutHousehold = async () => {
    try {
      const data = await api.residents.list({ limit: 100 });
      setResidents(data.data);
    } catch {}
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchHouseholds();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, poverty]);

  useEffect(() => {
    fetchResidentsWithoutHousehold();
  }, []);

  const handleOpenAdd = () => {
    setEditingId(null);
    setActiveTab('head');
    setForm({
      ...defaultFormState,
      household_number: 'HH-2026-' + Math.floor(100 + Math.random() * 900),
    });
    setShowModal(true);
  };

  const handleOpenEdit = (h: Household) => {
    setEditingId(h.id);
    setActiveTab('head');
    setForm({
      household_number: h.household_number || `HH-2026-${Math.floor(100 + Math.random() * 900)}`,
      poverty_level: h.poverty_level || 'Non-Poor',
      address: h.address || '',
      head_id: h.head_id || h.head?.id || '',
      head_first_name: h.head_first_name || (h.head?.first_name || ''),
      head_middle_name: h.head_middle_name || (h.head?.middle_name || ''),
      head_last_name: h.head_last_name || (h.head?.last_name || ''),
      head_birthdate: h.head_birthdate || ((h.head as any)?.birth_date || h.head?.birthdate || ''),
      head_birthplace: h.head_birthplace || ((h.head as any)?.place_of_birth || ''),
      head_gender: h.head_gender || (h.head?.gender || 'Male'),
      head_civil_status: h.head_civil_status || (h.head?.civil_status || 'Single'),
      head_religion: h.head_religion || 'Roman Catholic',
      head_education: h.head_education || 'College',
      head_occupation: h.head_occupation || (h.head?.occupation || ''),
      head_monthly_income: h.head_monthly_income || '',
      family_members_list: (h.family_members_list && h.family_members_list.length > 0
        ? h.family_members_list.map((m) => {
            if (m.first_name || m.last_name) return m;
            const parts = (m.full_name || '').trim().split(/\s+/).filter(Boolean);
            const first_name = parts[0] || '';
            const last_name = parts.length > 1 ? parts[parts.length - 1] : '';
            const middle_name = parts.length > 2 ? parts.slice(1, -1).join(' ') : '';
            return { ...m, first_name, middle_name, last_name };
          })
        : (h.members || [])
            .filter((m) => !m.is_household_head && m.id !== h.head_id)
            .map((m) => ({
              id: m.id,
              first_name: m.first_name || '',
              middle_name: m.middle_name || '',
              last_name: m.last_name || '',
              full_name: `${m.first_name} ${m.middle_name ? m.middle_name + ' ' : ''}${m.last_name}`.trim(),
              relation: m.relationship_to_head || 'Miyembro ng Pamilya',
              birthdate: m.birthdate ? m.birthdate.split('T')[0] : '',
              gender: m.gender || 'Female',
              civil_status: m.civil_status || 'Single',
              education_level: 'High School',
              occupation: m.occupation || '',
              monthly_income: '0',
            }))
      ),
      housing_tenure: h.housing_tenure || 'Owned',
      house_materials: h.house_materials || 'Concrete',
      number_of_rooms: h.number_of_rooms || '2',
      water_source: h.water_source || 'Maynilad / Local Waterworks',
      power_source: h.power_source || 'Meralco / Local Electric Coop',
      toilet_type: h.toilet_type || 'Flush Toilet',
      waste_disposal: h.waste_disposal || 'Garbage Collection',
      total_family_income: h.total_family_income || '',
      other_income_sources: h.other_income_sources || 'None',
      is_4ps_member: h.is_4ps_member || false,
      special_categories: h.special_categories || 'None',
      philhealth_coverage: h.philhealth_coverage || 'Yes',
      contact_number: h.contact_number || ((h.head as any)?.phone || h.head?.email || ''),
      email_address: h.email_address || (h.head?.email || ''),
      purok: h.purok || '',
    });
    setShowModal(true);
  };

  const handleOpenAssign = (h: Household) => {
    setAssignForm({
      household_id: h.id,
      resident_id: '',
      is_head: false,
    });
    setShowAssignModal(true);
  };

  const handleAddFamilyMember = () => {
    setForm({
      ...form,
      family_members_list: [
        ...form.family_members_list,
        {
          id: Date.now().toString(),
          first_name: '',
          middle_name: '',
          last_name: '',
          full_name: '',
          relation: 'Asawa (Spouse)',
          birthdate: '',
          gender: 'Female',
          civil_status: 'Married',
          education_level: 'High School',
          occupation: '',
          monthly_income: '0',
        },
      ],
    });
  };

  const handleRemoveFamilyMember = (index: number) => {
    const updated = [...form.family_members_list];
    updated.splice(index, 1);
    setForm({ ...form, family_members_list: updated });
  };

  const handleUpdateFamilyMember = (index: number, field: keyof HouseholdMemberInfo, value: string) => {
    const updated = [...form.family_members_list];
    const isNameField = field === 'first_name' || field === 'middle_name' || field === 'last_name';
    const nextVal = isNameField ? capitalizeName(value) : value;
    const next = { ...updated[index], [field]: nextVal };
    if (isNameField) {
      next.full_name = [next.first_name, next.middle_name, next.last_name]
        .map((s) => (s || '').trim())
        .filter(Boolean)
        .join(' ');
    }
    updated[index] = next;
    setForm({ ...form, family_members_list: updated });
  };

  const handleAddResidentToFamily = (r: Resident) => {
    const fullName = `${r.first_name} ${r.middle_name ? r.middle_name + ' ' : ''}${r.last_name}${r.suffix ? ' ' + r.suffix : ''}`.trim();
    const exists = form.family_members_list.some(m => m.id === r.id || m.full_name.toLowerCase().trim() === fullName.toLowerCase().trim());
    if (exists) {
      alert(`${r.first_name} ${r.last_name} ay kasalukuyan nang miyembro ng pamilyang ito.`);
      return;
    }

    const newMember: HouseholdMemberInfo = {
      id: r.id,
      first_name: r.first_name || '',
      middle_name: r.middle_name || '',
      last_name: r.last_name || '',
      full_name: fullName,
      relation: selectedRelationForMember,
      birthdate: r.birthdate ? r.birthdate.split('T')[0] : '',
      gender: r.gender || 'Female',
      civil_status: r.civil_status || 'Single',
      education_level: 'High School',
      occupation: r.occupation || 'None',
      monthly_income: '0',
    };

    setForm({
      ...form,
      family_members_list: [...form.family_members_list, newMember],
    });

    setShowResidentPickerModal(false);
  };

  const handleSelectHeadFromResident = (residentId: string) => {
    if (!residentId) return;
    const r = residents.find(x => x.id === residentId);
    if (!r) return;
    setForm({
      ...form,
      head_id: r.id,
      head_first_name: r.first_name,
      head_middle_name: r.middle_name || '',
      head_last_name: r.last_name,
      head_birthdate: r.birthdate ? r.birthdate.split('T')[0] : '',
      head_gender: r.gender || 'Male',
      head_civil_status: r.civil_status || 'Single',
      head_occupation: r.occupation || '',
      address: r.address || form.address,
      contact_number: r.contact_number || form.contact_number,
      email_address: r.email || form.email_address,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const savedHousehold = editingId
        ? await api.households.update(editingId, form)
        : await api.households.create(form);

      // Automatically link any family members that were selected from registered Residents
      const targetHouseholdId = savedHousehold?.id || editingId;
      if (targetHouseholdId && Array.isArray(form.family_members_list) && form.family_members_list.length > 0) {
        const residentIds = new Set(residents.map((r) => r.id));
        const linkedMembers = form.family_members_list.filter((m) => m.id && residentIds.has(m.id));
        await Promise.allSettled(
          linkedMembers.map((m) =>
            api.households.assignMember({
              household_id: targetHouseholdId,
              resident_id: m.id,
              is_head: false,
              relationship_to_head: m.relation || 'Miyembro ng Pamilya',
            })
          )
        );
      }

      setShowModal(false);
      fetchHouseholds();
    } catch {
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.resident_id) return;
    setIsSaving(true);
    try {
      await api.households.assignMember(assignForm);
      setShowAssignModal(false);
      fetchHouseholds();
      fetchResidentsWithoutHousehold();
    } catch {
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Delete this household? Members will be unlinked but resident profiles remain intact.')) {
      try {
        await api.households.delete(id);
        fetchHouseholds();
      } catch {}
    }
  };

  // Import/Export state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<any[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // CSV Export
  const handleExportCSV = () => {
    const headers = [
      'household_number','address','purok','poverty_level',
      'head_first_name','head_middle_name','head_last_name',
      'head_birthdate','head_birthplace','head_gender','head_civil_status',
      'head_religion','head_education','head_occupation','head_monthly_income',
      'housing_tenure','house_materials','number_of_rooms',
      'water_source','power_source','toilet_type','waste_disposal',
      'total_family_income','other_income_sources',
      'is_4ps_member','special_categories','philhealth_coverage',
      'contact_number','email_address',
    ];
    const rows = households.map(h => [
      h.household_number || '',
      h.address || '',
      h.purok || '',
      h.poverty_level || '',
      h.head_first_name || h.head?.first_name || '',
      h.head_middle_name || h.head?.middle_name || '',
      h.head_last_name || h.head?.last_name || '',
      h.head_birthdate || '',
      h.head_birthplace || '',
      h.head_gender || h.head?.gender || '',
      h.head_civil_status || h.head?.civil_status || '',
      h.head_religion || '',
      h.head_education || '',
      h.head_occupation || h.head?.occupation || '',
      h.head_monthly_income || '',
      h.housing_tenure || '',
      h.house_materials || '',
      h.number_of_rooms || '',
      h.water_source || '',
      h.power_source || '',
      h.toilet_type || '',
      h.waste_disposal || '',
      h.total_family_income || '',
      h.other_income_sources || '',
      h.is_4ps_member ? 'true' : 'false',
      h.special_categories || '',
      h.philhealth_coverage || '',
      h.contact_number || '',
      h.email_address || '',
    ]);
    const csvContent = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `households_export_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Download Sample CSV Format
  const handleDownloadSample = () => {
    const headers = [
      'household_number','address','purok','poverty_level',
      'head_first_name','head_middle_name','head_last_name',
      'head_birthdate','head_birthplace','head_gender','head_civil_status',
      'head_religion','head_education','head_occupation','head_monthly_income',
      'housing_tenure','house_materials','number_of_rooms',
      'water_source','power_source','toilet_type','waste_disposal',
      'total_family_income','other_income_sources',
      'is_4ps_member','special_categories','philhealth_coverage',
      'contact_number','email_address',
    ];
    const sample = [
      'HH-2026-001','Block 1 Lot 2 Santa Cruz','Purok 1','Non-Poor',
      'Juan','Reyes','Dela Cruz',
      '1980-05-15','Santa Cruz','Male','Married',
      'Roman Catholic','College','Carpenter','15000',
      'Owned','Concrete','4',
      'Maynilad / Local Waterworks','Meralco / Local Electric Coop','Flush Toilet','Garbage Collection',
      '20000','None',
      'false','None','Yes',
      '09171234567','juan.delacruz@email.com',
    ];
    const csvContent = [headers, sample]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'household_sample_format.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Parse CSV for Import
  const parseCSV = (text: string): { headers: string[]; rows: Record<string, string>[] } => {
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim());
    const rows = lines.slice(1).map(line => {
      const vals: string[] = [];
      let inQuote = false, cur = '';
      for (const ch of line) {
        if (ch === '"') { inQuote = !inQuote; }
        else if (ch === ',' && !inQuote) { vals.push(cur); cur = ''; }
        else { cur += ch; }
      }
      vals.push(cur);
      return Object.fromEntries(headers.map((h, i) => [h, (vals[i] || '').trim()]));
    });
    return { headers, rows };
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(file);
    setImportErrors([]);
    setImportSuccess(0);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      try {
        const { rows } = parseCSV(text);
        const errors: string[] = [];
        rows.forEach((row, i) => {
          if (!row.household_number) errors.push(`Row ${i + 2}: Missing household_number`);
          if (!row.head_first_name) errors.push(`Row ${i + 2}: Missing head_first_name`);
          if (!row.head_last_name) errors.push(`Row ${i + 2}: Missing head_last_name`);
          if (!row.address) errors.push(`Row ${i + 2}: Missing address`);
        });
        setImportErrors(errors);
        setImportPreview(rows.slice(0, 5));
      } catch {
        setImportErrors(['Failed to parse CSV. Make sure it matches the sample format.']);
        setImportPreview([]);
      }
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = async () => {
    if (!importFile || importErrors.length > 0) return;
    setIsImporting(true);
    setImportSuccess(0);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = ev.target?.result as string;
      const { rows } = parseCSV(text);
      let successCount = 0;
      for (const row of rows) {
        try {
          await api.households.create({
            household_number: row.household_number || '',
            address: row.address || '',
            purok: row.purok || '',
            poverty_level: row.poverty_level || 'Non-Poor',
            head_first_name: row.head_first_name || '',
            head_middle_name: row.head_middle_name || '',
            head_last_name: row.head_last_name || '',
            head_birthdate: row.head_birthdate || '',
            head_birthplace: row.head_birthplace || '',
            head_gender: row.head_gender || 'Male',
            head_civil_status: row.head_civil_status || 'Single',
            head_religion: row.head_religion || 'Roman Catholic',
            head_education: row.head_education || 'College',
            head_occupation: row.head_occupation || '',
            head_monthly_income: row.head_monthly_income || '',
            family_members_list: [],
            housing_tenure: row.housing_tenure || 'Owned',
            house_materials: row.house_materials || 'Concrete',
            number_of_rooms: row.number_of_rooms || '2',
            water_source: row.water_source || 'Maynilad / Local Waterworks',
            power_source: row.power_source || 'Meralco / Local Electric Coop',
            toilet_type: row.toilet_type || 'Flush Toilet',
            waste_disposal: row.waste_disposal || 'Garbage Collection',
            total_family_income: row.total_family_income || '',
            other_income_sources: row.other_income_sources || 'None',
            is_4ps_member: row.is_4ps_member === 'true',
            special_categories: row.special_categories || 'None',
            philhealth_coverage: row.philhealth_coverage || 'Yes',
            contact_number: row.contact_number || '',
            email_address: row.email_address || '',
          } as any);
          successCount++;
        } catch {}
      }
      setImportSuccess(successCount);
      setIsImporting(false);
      if (successCount > 0) fetchHouseholds();
    };
    reader.readAsText(importFile);
  };

  // Compute overview stats from loaded data
  const totalHouseholds = households.length;
  const indigentCount = households.filter(h => h.poverty_level === 'Indigent' || h.poverty_level === 'Poor').length;
  const totalMembers = households.reduce((sum, h) => sum + (h.members?.length || h.family_members_list?.length || 0) + 1, 0);
  const fourPsCount = households.filter(h => h.is_4ps_member).length;

  return (
    <div className="space-y-6 relative z-10 w-full min-w-0">

      {/* Header */}
      <PageHeader
        title="Household Registry"
        subtitle="Complete RBI profiling: Household Heads, Family Members, Housing Conditions, 4Ps & Socio-Economic Index."
        badge={<Badge variant="neutral">{totalHouseholds} Registered</Badge>}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleDownloadSample}
              title="Download sample CSV format"
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <FileText size={13} />
              <span>Sample Format</span>
            </button>
            <button
              onClick={() => { setShowImportModal(true); setImportFile(null); setImportPreview([]); setImportErrors([]); setImportSuccess(0); }}
              title="Import households from CSV"
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer shrink-0"
            >
              <Upload size={13} />
              <span>Import CSV</span>
            </button>
            <button
              onClick={handleExportCSV}
              title="Export all households to CSV"
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-gov-blue-200 dark:border-gov-blue-800 bg-gov-blue-50 dark:bg-gov-blue-950/30 text-gov-blue-700 dark:text-gov-blue-400 hover:bg-gov-blue-100 dark:hover:bg-gov-blue-900/40 transition-colors cursor-pointer shrink-0"
            >
              <Download size={13} />
              <span>Export CSV</span>
            </button>
            <Button onClick={handleOpenAdd} leftIcon={<Plus size={15} />} className="shrink-0 whitespace-nowrap">
              Create Household
            </Button>
          </div>
        }
      />

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Households', value: totalHouseholds, icon: <Home size={20} />, iconBg: 'bg-gov-blue-50 dark:bg-gov-blue-950/40 text-gov-blue-600 dark:text-gov-blue-400 border-gov-blue-100 dark:border-gov-blue-900/50', valColor: 'text-gov-blue-700 dark:text-gov-blue-300', bar: 'from-gov-blue-400 to-gov-blue-600' },
          { label: 'Indigent / Poor', value: indigentCount, icon: <ShieldAlert size={20} />, iconBg: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/50', valColor: 'text-rose-600 dark:text-rose-400', bar: 'from-rose-400 to-rose-600' },
          { label: 'Population (Registered)', value: totalMembers, icon: <Users size={20} />, iconBg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/50', valColor: 'text-emerald-700 dark:text-emerald-300', bar: 'from-emerald-400 to-emerald-600' },
          { label: '4Ps Beneficiaries', value: fourPsCount, icon: <Sparkles size={20} />, iconBg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/50', valColor: 'text-amber-600 dark:text-amber-400', bar: 'from-amber-400 to-amber-500' },
        ].map((stat, i) => (
          <div key={i} className="relative overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-3.5 sm:p-4 md:p-5 flex items-center gap-3 sm:gap-4 hover:shadow-card-hover transition-all">
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${stat.bar}`} />
            <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center flex-shrink-0 mt-0.5 ${stat.iconBg}`}>
              {stat.icon}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate mb-1" title={stat.label}>
                {stat.label}
              </p>
              <p className={`text-2xl sm:text-3xl font-black leading-none ${stat.valColor}`}>{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Purok / Sitio Overview & Quick Filter Pills ── */}
      {(() => {
        const purokCounts: Record<string, number> = {};
        households.forEach((h) => {
          const p = resolveHouseholdPurok(h);
          purokCounts[p] = (purokCounts[p] || 0) + 1;
        });
        const allZones = Array.from(new Set([...SANTA_CRUZ_PUROKS, ...Object.keys(purokCounts)]));

        return (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <MapPin size={13} className="text-teal-600 dark:text-teal-400" />
                <span>Purok / Sitio Distribution (Barangay Santa Cruz)</span>
              </div>
              {purokFilter && (
                <button
                  type="button"
                  onClick={() => setPurokFilter('')}
                  className="text-[11px] font-bold text-gov-blue-600 dark:text-gov-blue-400 hover:underline cursor-pointer"
                >
                  Clear Purok Filter ({purokFilter})
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPurokFilter('')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  purokFilter === ''
                    ? 'bg-gov-blue-600 text-white border-gov-blue-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-gov-blue-400'
                }`}
              >
                <span>All Puroks</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-black ${
                  purokFilter === '' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}>
                  {households.length}
                </span>
              </button>
              {allZones.map((zone) => {
                const count = purokCounts[zone] || 0;
                const active = purokFilter === zone;
                return (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setPurokFilter(active ? '' : zone)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                        : count > 0
                        ? 'bg-teal-50/70 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-900/60 hover:border-teal-400'
                        : 'bg-slate-50/60 dark:bg-slate-950/40 text-slate-400 dark:text-slate-500 border-slate-200/70 dark:border-slate-800/70 hover:border-slate-300'
                    }`}
                  >
                    <span>{zone}</span>
                    <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-black ${
                      active
                        ? 'bg-white/20 text-white'
                        : count > 0
                        ? 'bg-teal-600/15 dark:bg-teal-400/20 text-teal-700 dark:text-teal-200'
                        : 'bg-slate-200/60 dark:bg-slate-800/60 text-slate-400'
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* ── Search & Filter ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by household code, head name, purok, or address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gov-blue-500/30 transition-shadow"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={purokFilter}
            onChange={(e) => setPurokFilter(e.target.value)}
            title="Filter by Purok / Sitio"
            className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gov-blue-500/30 transition-shadow"
          >
            <option value="">All Puroks / Sitios</option>
            {SANTA_CRUZ_PUROKS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select
            value={poverty}
            onChange={(e) => setPoverty(e.target.value)}
            title="Filter by poverty level"
            className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gov-blue-500/30 transition-shadow"
        >

          <option value="">All Poverty Levels</option>
          <option value="Non-Poor">Non-Poor</option>
          <option value="Low Income">Low Income</option>
          <option value="Poor">Poor</option>
          <option value="Indigent">Indigent</option>
          </select>
          <button
            onClick={fetchHouseholds}
            title="Refresh"
            className="p-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 hover:text-gov-blue-600 dark:hover:text-gov-blue-400 transition-colors"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* ── Household Grid ── */}
      {(() => {
        const displayedHouseholds = households.filter((h) => {
          if (purokFilter && resolveHouseholdPurok(h) !== purokFilter) return false;
          return true;
        });

        if (isLoading) {
          return (
            <div className="py-16 text-center flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-[3px] border-gov-blue-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Fetching household records...</p>
            </div>
          );
        }

        if (displayedHouseholds.length === 0) {
          return (
            <EmptyState
              icon={<Home size={36} className="text-slate-300 dark:text-slate-700" />}
              title="No household profiles found"
              description={search || poverty || purokFilter ? `No households found matching your current filter${purokFilter ? ` in ${purokFilter}` : ''}.` : 'Click "Create Household" to register the first household profile.'}
              action={!search && !poverty && !purokFilter ? <Button onClick={handleOpenAdd} leftIcon={<Plus size={14} />} size="sm">Create Household</Button> : undefined}
            />
          );
        }

        return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedHouseholds.map((h) => {
            const isRevealed = isItemRevealed(h.id);
            const resolvedPurok = resolveHouseholdPurok(h);
            const headName = h.head 
              ? `${h.head.first_name} ${h.head.last_name}` 
              : h.head_first_name 
              ? `${h.head_first_name} ${h.head_last_name}` 
              : 'No assigned head';

            const memberCount = (h.members?.length || 0) + (h.family_members_list?.length || 0);
            const displayAddress = isRevealed ? (h.address || 'No address specified') : maskAddress(h.address);
            const displayIncome = isRevealed ? (h.total_family_income ? `₱${h.total_family_income}/mo` : null) : (h.total_family_income ? '₱ ••,•••/mo' : null);

            return (
              <div key={h.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-card flex flex-col justify-between hover:shadow-card-hover transition-all hover:-translate-y-0.5 relative overflow-hidden group cursor-pointer" onClick={() => setViewingHousehold(h)}>
                {/* Top accent bar */}
                <div className={`absolute top-0 left-0 right-0 h-1 ${
                  h.poverty_level === 'Indigent' ? 'bg-gradient-to-r from-rose-400 to-rose-600'
                  : h.poverty_level === 'Poor' ? 'bg-gradient-to-r from-orange-400 to-orange-600'
                  : h.poverty_level === 'Low Income' ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                  : 'bg-gradient-to-r from-gov-blue-400 to-gov-blue-600'
                }`} />

                <div className="p-5">
                {/* Header */}
                <div className="space-y-1">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] bg-gov-blue-50 dark:bg-gov-blue-950/40 text-gov-blue-700 dark:text-gov-blue-300 font-bold px-2.5 py-0.5 rounded-lg tracking-wide uppercase border border-gov-blue-100 dark:border-gov-blue-900/60">
                        {h.household_number}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 font-extrabold px-2 py-0.5 rounded-lg border border-teal-200 dark:border-teal-800/60">
                        <MapPin size={9} />
                        {resolvedPurok}
                      </span>
                    </div>
                    <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      {isPrivacyMode && (
                        <button onClick={(e) => { e.stopPropagation(); toggleRevealItem(h.id); }} title={isRevealed ? "Mask Info" : "Reveal Info"} className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-blue-500 transition-colors">
                          {isRevealed ? <EyeOff size={12} className="text-blue-500" /> : <Eye size={12} />}
                        </button>
                      )}
                      <button onClick={(e) => { e.stopPropagation(); setViewingHousehold(h); }} title="View Details" className="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/30 text-teal-600 dark:text-teal-400 hover:bg-teal-100 border border-teal-100 dark:border-teal-900/60 transition-colors"><Info size={12} /></button>
                      <button onClick={(e) => { e.stopPropagation(); handleOpenEdit(h); }} title="Edit" className="p-1.5 rounded-lg bg-gov-blue-50 dark:bg-gov-blue-950/30 text-gov-blue-600 dark:text-gov-blue-400 hover:bg-gov-blue-100 border border-gov-blue-100 dark:border-gov-blue-900/60 transition-colors"><Edit2 size={12} /></button>
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(h.id); }} title="Delete" className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 border border-rose-100 dark:border-rose-900/60 transition-colors"><Trash2 size={12} /></button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white mt-3">
                    <Home size={14} className="text-gov-blue-500 flex-shrink-0" />
                    <span className="truncate">Head: {headName}</span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mt-1 font-medium truncate">
                    <MapPin size={12} className="flex-shrink-0 text-slate-400" />
                    {displayAddress}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {h.purok && (
                      <span className="flex items-center gap-1 text-[10px] bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-bold px-2 py-0.5 rounded-lg border border-teal-200 dark:border-teal-900/50">
                        <MapPin size={9} />
                        {h.purok}
                      </span>
                    )}
                    {h.housing_tenure && <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold px-2 py-0.5 rounded">🏠 {h.housing_tenure}</span>}
                    {displayIncome && <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded font-mono">{displayIncome}</span>}
                  </div>
                </div>

                {/* Members listing */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[9px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest block">FAMILY MEMBERS ({memberCount})</span>
                    {h.is_4ps_member && (
                      <span className="text-[8px] bg-amber-500/20 text-amber-400 border border-amber-500/30 font-black px-1.5 py-0.5 rounded uppercase">4Ps Member</span>
                    )}
                  </div>

                  {h.members && h.members.length > 0 ? (
                    <div className="space-y-1.5 max-h-24 overflow-y-auto pr-1">
                      {h.members.map((m) => (
                        <div key={m.id} className="flex items-center justify-between text-[11px] font-medium bg-slate-50 dark:bg-slate-950/60 px-2 py-1 rounded-lg">
                          <span className="truncate text-slate-700 dark:text-slate-200">{m.first_name} {m.last_name}</span>
                          {m.is_household_head && (
                            <span className="text-[8px] bg-gov-gold-100 dark:bg-gov-gold-950/50 text-gov-gold-700 dark:text-gov-gold-300 font-bold px-1 rounded uppercase">Head</span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : h.family_members_list && h.family_members_list.length > 0 ? (
                    <div className="space-y-1.5 max-h-24 overflow-y-auto pr-1">
                      {h.family_members_list.map((fm, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[11px] font-medium bg-slate-50 dark:bg-slate-950/60 px-2 py-1 rounded-lg">
                          <span className="truncate text-slate-700 dark:text-slate-200">{fm.full_name || 'Member'}</span>
                          <span className="text-[8px] bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold px-1.5 py-0.5 rounded">{fm.relation}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-500 dark:text-slate-300 italic">No family members registered.</p>
                  )}
                </div>

                {/* Poverty Indicator and Assignment button */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
                    h.poverty_level === 'Indigent' 
                      ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60' 
                      : h.poverty_level === 'Poor'
                      ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-900/60'
                      : h.poverty_level === 'Low Income'
                      ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/60'
                      : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60'
                  }`}>
                    <Sparkles size={10} />
                    {h.poverty_level}
                  </span>

                  <button 
                    onClick={(e) => { e.stopPropagation(); handleOpenAssign(h); }}
                    className="flex items-center gap-1 text-[10px] font-bold text-gov-blue-600 hover:text-gov-blue-800 dark:text-gov-blue-400 dark:hover:text-gov-blue-300 transition-colors cursor-pointer"
                  >
                    <UserPlus size={12} />
                    Link Resident
                  </button>
                </div>

                </div>{/* close p-5 inner div */}

              </div>
            );
          })}
        </div>
        );
      })()}

      {/* Comprehensive Create / Edit Household Profiling Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden glass-panel max-h-[90vh] flex flex-col my-auto">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gov-blue-500/10 text-gov-blue-500 flex items-center justify-center font-bold">
                  <Home size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-wider">
                    {editingId ? 'Edit Household Profile & RBI Record' : 'Create New Household Profile'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Registry of Barangay Inhabitants (RBI) Official Survey Form
                  </p>
                </div>
              </div>
              <button onClick={() => setShowModal(false)} title="Close Modal" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <XCircle size={22} />
              </button>
            </div>

            {/* Modal Nav Tabs */}
            <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-950/80 px-4 pt-2 gap-1 overflow-x-auto flex-shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('head')}
                className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'head'
                    ? 'bg-white dark:bg-slate-900 text-gov-blue-600 dark:text-gov-blue-400 border-t-2 border-gov-blue-500 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <User size={14} />
                1. Household Head
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('family')}
                className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'family'
                    ? 'bg-white dark:bg-slate-900 text-gov-blue-600 dark:text-gov-blue-400 border-t-2 border-gov-blue-500 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Users size={14} />
                2. Family Members ({form.family_members_list.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('housing')}
                className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'housing'
                    ? 'bg-white dark:bg-slate-900 text-gov-blue-600 dark:text-gov-blue-400 border-t-2 border-gov-blue-500 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Home size={14} />
                3. Housing & Property
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('economy')}
                className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'economy'
                    ? 'bg-white dark:bg-slate-900 text-gov-blue-600 dark:text-gov-blue-400 border-t-2 border-gov-blue-500 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <DollarSign size={14} />
                4. Socio-Economic & 4Ps
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('contact')}
                className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all flex items-center gap-2 cursor-pointer ${
                  activeTab === 'contact'
                    ? 'bg-white dark:bg-slate-900 text-gov-blue-600 dark:text-gov-blue-400 border-t-2 border-gov-blue-500 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Phone size={14} />
                5. Contact & Address
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
              
              {/* TAB 1: Impormasyon ng Household Head */}
              {activeTab === 'head' && (
                <div className="space-y-4">
                  {/* Quick Select from Registered Residents */}
                  <div className="p-3.5 bg-gov-blue-50/70 dark:bg-gov-blue-950/40 border border-gov-blue-200 dark:border-gov-blue-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-gov-blue-500/10 text-gov-blue-600 dark:text-gov-blue-400 flex items-center justify-center flex-shrink-0">
                        <UserCheck size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Pumili mula sa Rehistradong Residente</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Piliin ang residente para awtomatikong mapunan ang impormasyon ng Household Head</p>
                      </div>
                    </div>
                    <select
                      onChange={(e) => handleSelectHeadFromResident(e.target.value)}
                      defaultValue=""
                      className="bg-white dark:bg-slate-900 border border-gov-blue-300 dark:border-gov-blue-700 text-slate-800 dark:text-white text-xs font-bold rounded-xl px-3 py-2 focus:outline-none cursor-pointer max-w-xs truncate shadow-sm"
                    >
                      <option value="">-- Piliin ang Head mula sa Residents --</option>
                      {residents.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.last_name}, {r.first_name} {r.middle_name || ''} ({r.gender}, {r.age ? `${r.age}yo` : ''})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-gov-blue-600 dark:text-gov-blue-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-gov-blue-500"></span>
                      1. Impormasyon ng Household Head (Punong Kapatid)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Punan ang opisyal na impormasyon ng namumuno sa tahanan.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Unang Pangalan (First Name) *</label>
                      <input 
                        type="text" 
                        required 
                        placeholder="Juan"
                        value={form.head_first_name} 
                        onChange={(e) => setForm({...form, head_first_name: capitalizeName(e.target.value)})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Gitnang Pangalan (Middle Name)</label>
                      <input 
                        type="text" 
                        placeholder="Mercado"
                        value={form.head_middle_name} 
                        onChange={(e) => setForm({...form, head_middle_name: capitalizeName(e.target.value)})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Apelyido (Last Name) *</label>
                      <input 
                        type="text" 
                        required 
                        placeholder="Dela Cruz"
                        value={form.head_last_name} 
                        onChange={(e) => setForm({...form, head_last_name: capitalizeName(e.target.value)})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Petsa ng Kapanganakan (Birthdate)</label>
                      <input 
                        type="date" 
                        value={form.head_birthdate} 
                        onChange={(e) => setForm({...form, head_birthdate: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Lugar ng Kapanganakan (Birthplace)</label>
                      <input 
                        type="text" 
                        placeholder="City / Province"
                        value={form.head_birthplace} 
                        onChange={(e) => setForm({...form, head_birthplace: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Kasarian (Gender)</label>
                      <select 
                        value={form.head_gender} 
                        onChange={(e) => setForm({...form, head_gender: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Male">Lalaki (Male)</option>
                        <option value="Female">Babae (Female)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Katayuang Sibil (Civil Status)</label>
                      <select 
                        value={form.head_civil_status} 
                        onChange={(e) => setForm({...form, head_civil_status: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Single">Walang Asawa (Single)</option>
                        <option value="Married">Kasal (Married)</option>
                        <option value="Widowed">Biyudo / Biyuda (Widowed)</option>
                        <option value="Separated">Hiwalay (Separated)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Relihiyon (Religion)</label>
                      <input 
                        type="text" 
                        placeholder="E.g., Roman Catholic, INC, Islam, Christian"
                        value={form.head_religion} 
                        onChange={(e) => setForm({...form, head_religion: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Antas ng Edukasyon (Education)</label>
                      <select 
                        value={form.head_education} 
                        onChange={(e) => setForm({...form, head_education: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Elementary Graduate">Elementary Graduate</option>
                        <option value="High School Graduate">High School Graduate</option>
                        <option value="College Level">College Level</option>
                        <option value="College Graduate">College Graduate</option>
                        <option value="Vocational">Vocational / Technical</option>
                        <option value="Post Graduate">Post Graduate / Masteral</option>
                        <option value="None">Walang Pormal na Edukasyon</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Hanapbuhay / Trabaho (Occupation)</label>
                      <input 
                        type="text" 
                        placeholder="E.g., Vendor, Driver, Private Employee, Fisherman"
                        value={form.head_occupation} 
                        onChange={(e) => setForm({...form, head_occupation: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Buwanang Kita (Monthly Income ₱)</label>
                      <input 
                        type="number" 
                        placeholder="15000.00"
                        value={form.head_monthly_income} 
                        onChange={(e) => setForm({...form, head_monthly_income: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white font-mono" 
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Komposisyon ng Pamilya */}
              {activeTab === 'family' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2 flex-wrap gap-2">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-gov-blue-600 dark:text-gov-blue-400 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-gov-blue-500"></span>
                        2. Komposisyon ng Pamilya (Listahan ng mga Kasambahay)
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Ilista ang lahat ng miyembro ng pamilya o kasambahay na nakatira sa parehong tirahan.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowResidentPickerModal(true);
                          setResidentPickerSearch('');
                          setSelectedRelationForMember('Asawa (Spouse)');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                        title="Pumili mula sa mga rehistradong residente para idagdag bilang miyembro"
                      >
                        <UserCheck size={14} />
                        <span>Pumili sa Residents</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleAddFamilyMember}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-gov-blue-600 hover:bg-gov-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Dagdag Miyembro</span>
                      </button>
                    </div>
                  </div>

                  {form.family_members_list.length === 0 ? (
                    <div className="p-8 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-center space-y-3">
                      <Users size={36} className="mx-auto text-slate-400" />
                      <div>
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Walang karagdagang miyembro ng pamilya na nairehistro.</p>
                        <p className="text-[11px] text-slate-400 mt-1">Maaari kang pumili mula sa opisyal na Resident Registry o manu-manong maglagay ng detalye.</p>
                      </div>
                      <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setShowResidentPickerModal(true);
                            setResidentPickerSearch('');
                            setSelectedRelationForMember('Asawa (Spouse)');
                          }}
                          className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                        >
                          <UserCheck size={14} />
                          <span>Pumili mula sa Rehistradong Residente</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleAddFamilyMember}
                          className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>Manu-manong Idagdag</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {form.family_members_list.map((m, idx) => (
                        <div key={m.id || idx} className="p-4 bg-slate-50 dark:bg-slate-950/70 rounded-2xl border border-slate-200/80 dark:border-slate-800 relative space-y-3">
                          <div className="flex justify-between items-center pb-2 border-b border-slate-200/60 dark:border-slate-800">
                            <span className="text-[11px] font-black text-gov-blue-600 dark:text-gov-blue-400 uppercase tracking-wider">
                              Miyembro #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-400 hidden sm:inline">Punan mula sa Residente:</span>
                              <select
                                onChange={(e) => {
                                  const resId = e.target.value;
                                  if (!resId) return;
                                  const r = residents.find(x => x.id === resId);
                                  if (!r) return;
                                  const updated = [...form.family_members_list];
                                  updated[idx] = {
                                    ...updated[idx],
                                    id: r.id,
                                    first_name: r.first_name || '',
                                    middle_name: r.middle_name || '',
                                    last_name: r.last_name || '',
                                    full_name: `${r.first_name} ${r.middle_name ? r.middle_name + ' ' : ''}${r.last_name}${r.suffix ? ' ' + r.suffix : ''}`.trim(),
                                    birthdate: r.birthdate ? r.birthdate.split('T')[0] : '',
                                    gender: r.gender || 'Female',
                                    civil_status: r.civil_status || 'Single',
                                    occupation: r.occupation || '',
                                  };
                                  setForm({ ...form, family_members_list: updated });
                                }}
                                defaultValue=""
                                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none max-w-[150px] truncate cursor-pointer"
                              >
                                <option value="">-- Piliin ang Residente --</option>
                                {residents.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.last_name}, {r.first_name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveFamilyMember(idx)}
                              className="text-rose-500 hover:text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Trash size={12} />
                              Alisin
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">First Name (Unang Pangalan) *</label>
                              <input
                                type="text"
                                required
                                placeholder="Maria"
                                value={m.first_name || ''}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'first_name', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Middle Name (Gitnang Pangalan)</label>
                              <input
                                type="text"
                                placeholder="Santos"
                                value={m.middle_name || ''}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'middle_name', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Last Name (Apelyido) *</label>
                              <input
                                type="text"
                                required
                                placeholder="Dela Cruz"
                                value={m.last_name || ''}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'last_name', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Relasyon sa Head *</label>
                              <select
                                value={m.relation}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'relation', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                              >
                                <option value="Asawa (Spouse)">Asawa (Spouse)</option>
                                <option value="Anak (Son / Daughter)">Anak (Son / Daughter)</option>
                                <option value="Magulang (Parent)">Magulang (Parent)</option>
                                <option value="Kapatid (Sibling)">Kapatid (Sibling)</option>
                                <option value="Apo (Grandchild)">Apo (Grandchild)</option>
                                <option value="Kamag-anak (Relative)">Kamag-anak (Relative)</option>
                                <option value="Kasambahay / Helper">Kasambahay / Helper</option>
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Petsa ng Kapanganakan</label>
                              <input
                                type="date"
                                value={m.birthdate}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'birthdate', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Kasarian</label>
                              <select
                                value={m.gender}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'gender', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                              >
                                <option value="Male">Lalaki</option>
                                <option value="Female">Babae</option>
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Katayuang Sibil</label>
                              <select
                                value={m.civil_status}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'civil_status', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                              >
                                <option value="Single">Single</option>
                                <option value="Married">Married</option>
                                <option value="Widowed">Widowed</option>
                                <option value="Separated">Separated</option>
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Antas ng Edukasyon</label>
                              <input
                                type="text"
                                placeholder="E.g., Grade 10 / College"
                                value={m.education_level}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'education_level', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Buwanang Kita (₱)</label>
                              <input
                                type="number"
                                placeholder="0"
                                value={m.monthly_income}
                                onChange={(e) => handleUpdateFamilyMember(idx, 'monthly_income', e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white font-mono"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Live Family Tree Preview connected directly to Tab 1 Head + Tab 2 Members */}
                  {(form.head_first_name || form.head_last_name || form.family_members_list.length > 0) && (
                    <div className="pt-2">
                      <FamilyTreeView
                        compact
                        household={{
                          id: editingId || 'preview',
                          household_number: form.household_number || 'HH-PREVIEW',
                          poverty_level: form.poverty_level,
                          purok: form.purok,
                          address: form.address || 'Barangay Santa Cruz, Bay, Laguna',
                          is_4ps_member: form.is_4ps_member,
                          head_first_name: form.head_first_name,
                          head_middle_name: form.head_middle_name,
                          head_last_name: form.head_last_name,
                          head_birthdate: form.head_birthdate,
                          head_gender: form.head_gender,
                          head_civil_status: form.head_civil_status,
                          head_occupation: form.head_occupation,
                          family_members_list: form.family_members_list,
                          created_at: '',
                          updated_at: '',
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Uri ng Tirahan at Ari-arian */}
              {activeTab === 'housing' && (
                <div className="space-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-gov-blue-600 dark:text-gov-blue-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-gov-blue-500"></span>
                      3. Uri ng Tirahan at Ari-arian (Housing & Living Conditions)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Impormasyon ukol sa kalagayan ng bahay at mga batayang serbisyo.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Uri ng Bahay (Housing Tenure)</label>
                      <select 
                        value={form.housing_tenure} 
                        onChange={(e) => setForm({...form, housing_tenure: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Owned">Sarili / Owned</option>
                        <option value="Rented">Nangungupahan / Rented</option>
                        <option value="Rent-Free">Rent-Free (nakitira sa kamag-anak)</option>
                        <option value="Informal Settler">Informal Settler</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Materyales ng Bahay (House Structure)</label>
                      <select 
                        value={form.house_materials} 
                        onChange={(e) => setForm({...form, house_materials: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Concrete">Semento / Concrete</option>
                        <option value="Semi-Concrete">Semi-Concrete (Kahoy & Semento)</option>
                        <option value="Light Materials">Kahoy / Kawayan / Light Materials</option>
                        <option value="Salvaged">Salvaged / Temporary Materials</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Bilang ng Kuwarto (No. of Rooms)</label>
                      <select 
                        value={form.number_of_rooms} 
                        onChange={(e) => setForm({...form, number_of_rooms: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white font-mono"
                      >
                        <option value="1">1 Kuwarto / Studio</option>
                        <option value="2">2 Kuwarto</option>
                        <option value="3">3 Kuwarto</option>
                        <option value="4+">4 o Higit Pang Kuwarto</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Pinagmumulan ng Tubig (Water Source)</label>
                      <select 
                        value={form.water_source} 
                        onChange={(e) => setForm({...form, water_source: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Maynilad / Local Waterworks">Maynilad / Manila Water / Local Waterworks</option>
                        <option value="Deep Well">Deep Well / Poso (Motorized)</option>
                        <option value="Poso">Manwal na Poso (Handpump)</option>
                        <option value="Balon">Balon / Spring</option>
                        <option value="Bottled Water">Mineral / Bottled Water Station</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Pinagmumulan ng Kuryente (Power Source)</label>
                      <select 
                        value={form.power_source} 
                        onChange={(e) => setForm({...form, power_source: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Meralco / Local Electric Coop">Meralco / Local Electric Coop</option>
                        <option value="Solar Power">Solar Power System</option>
                        <option value="Generator">Generator</option>
                        <option value="Walang Kuryente">Walang Kuryente / Kerosene</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Uri ng Palikuran (Sanitation Toilet Type)</label>
                      <select 
                        value={form.toilet_type} 
                        onChange={(e) => setForm({...form, toilet_type: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Flush Toilet">Flush Toilet (Water-sealed w/ Septic Tank)</option>
                        <option value="Poso / Pit Latrine">Pit Latrine / Balon na Palikuran</option>
                        <option value="Walang Palikuran">Walang Sariling Palikuran (Public/Shared)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Paraan ng Pagtatapon ng Basura (Waste Disposal)</label>
                      <select 
                        value={form.waste_disposal} 
                        onChange={(e) => setForm({...form, waste_disposal: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Garbage Collection">Barangay / City Garbage Collection</option>
                        <option value="Segregation">Materials Recovery Facility (MRF) Segregation</option>
                        <option value="Composting">Composting (Pagbubulok)</option>
                        <option value="Burning">Pagsisiga / Burning</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Katayuang Pang-ekonomiya at Pantawid */}
              {activeTab === 'economy' && (
                <div className="space-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-gov-blue-600 dark:text-gov-blue-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-gov-blue-500"></span>
                      4. Katayuang Pang-ekonomiya at Pantawid (Socio-Economic & Assistance Status)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Kabuuang kita ng pamilya at eligibility para sa pamahalaang ayuda (4Ps, Social Pension, PhilHealth).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Kabuuang Buwanang Kita ng Pamilya (Total Household Income ₱)</label>
                      <input 
                        type="number" 
                        placeholder="25000.00"
                        value={form.total_family_income} 
                        onChange={(e) => setForm({...form, total_family_income: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white font-mono" 
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Iba pang Pinagkukunan ng Kita (Other Income Sources)</label>
                      <input 
                        type="text" 
                        placeholder="E.g., OFW Remittances, Small Business, Pension, Tulong sa Kamag-anak"
                        value={form.other_income_sources} 
                        onChange={(e) => setForm({...form, other_income_sources: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-3 bg-slate-50 dark:bg-slate-950/80 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1">
                      <label className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase block">Kasapi ba sa 4Ps? (Pantawid Pamilya)</label>
                      <div className="flex items-center gap-3 pt-1">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white cursor-pointer">
                          <input 
                            type="radio" 
                            name="is_4ps" 
                            checked={form.is_4ps_member} 
                            onChange={() => setForm({...form, is_4ps_member: true})} 
                            className="text-gov-blue-600 focus:ring-gov-blue-500"
                          />
                          Oo (Yes)
                        </label>
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white cursor-pointer">
                          <input 
                            type="radio" 
                            name="is_4ps" 
                            checked={!form.is_4ps_member} 
                            onChange={() => setForm({...form, is_4ps_member: false})} 
                            className="text-gov-blue-600 focus:ring-gov-blue-500"
                          />
                          Hindi (No)
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">May Senior Citizen / PWD sa Pamilya?</label>
                      <select 
                        value={form.special_categories} 
                        onChange={(e) => setForm({...form, special_categories: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="None">Wala (None)</option>
                        <option value="Senior Citizen">May Senior Citizen</option>
                        <option value="PWD">May PWD (Persons with Disability)</option>
                        <option value="Both Senior & PWD">May parehong Senior Citizen & PWD</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">PhilHealth Coverage</label>
                      <select 
                        value={form.philhealth_coverage} 
                        onChange={(e) => setForm({...form, philhealth_coverage: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white"
                      >
                        <option value="Yes">Oo (Active Member / Beneficiary)</option>
                        <option value="Dependent">Dependent Member</option>
                        <option value="No">Walang PhilHealth Coverage</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: Contact Details & Address */}
              {activeTab === 'contact' && (
                <div className="space-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-gov-blue-600 dark:text-gov-blue-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-gov-blue-500"></span>
                      5. Contact Details & Barangay Location
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Pangalan ng kalye, numero sa barangay registry, at opisyal na contact details.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Household Code (RBI Index)</label>
                      <input 
                        type="text" 
                        readOnly 
                        value={form.household_number} 
                        className="w-full bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-500 dark:text-slate-400 font-mono" 
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Poverty Index Level (Assessment)</label>
                      <select 
                        value={form.poverty_level} 
                        onChange={(e) => setForm({...form, poverty_level: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none text-slate-800 dark:text-white font-semibold"
                      >
                        <option value="Non-Poor">Non-Poor (Higit sa Poverty Threshold)</option>
                        <option value="Low Income">Low Income (Mababang Kita)</option>
                        <option value="Poor">Poor (Mahirap)</option>
                        <option value="Indigent">Indigent (Nangangailangan ng Lubos na Tulong)</option>
                      </select>
                    </div>
                  </div>

                  {/* Purok / Sitio Select */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block flex items-center gap-1.5">
                      <span className="text-teal-500">📍</span>
                      Purok / Sitio / Zone *
                    </label>
                    <select
                      value={form.purok}
                      onChange={(e) => setForm({...form, purok: e.target.value})}
                      className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 text-slate-800 dark:text-white"
                    >
                      <option value="">-- Piliin ang Purok / Sitio --</option>
                      <option value="Purok 1">Purok 1</option>
                      <option value="Purok 2">Purok 2</option>
                      <option value="Purok 3">Purok 3</option>
                      <option value="Purok 4">Purok 4</option>
                      <option value="Purok 5">Purok 5</option>
                      <option value="Purok 6">Purok 6</option>
                      <option value="Purok 7">Purok 7</option>
                      <option value="Purok 8">Purok 8</option>
                      <option value="Sitio Calo">Sitio Calo</option>
                      <option value="Sitio Ilaya">Sitio Ilaya</option>
                      <option value="Sitio Ibaba">Sitio Ibaba</option>
                      <option value="Zone 1">Zone 1</option>
                      <option value="Zone 2">Zone 2</option>
                      <option value="Zone 3">Zone 3</option>
                      <option value="Block 1">Block 1</option>
                      <option value="Block 2">Block 2</option>
                      <option value="Block 3">Block 3</option>
                      <option value="Phase 1">Phase 1</option>
                      <option value="Phase 2">Phase 2</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Kumpletong Tirahan sa Barangay (Barangay Address) *</label>
                    <input 
                      type="text" 
                      required 
                      placeholder="House No., Street Name, Zone Location, Barangay Santa Cruz"
                      value={form.address} 
                      onChange={(e) => setForm({...form, address: e.target.value})} 
                      className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Numero ng Telepono / Mobile Phone *</label>
                      <input 
                        type="text" 
                        placeholder="0917-XXX-XXXX"
                        value={form.contact_number} 
                        onChange={(e) => setForm({...form, contact_number: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white font-mono" 
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase block">Email Address (kung mayroon)</label>
                      <input 
                        type="email" 
                        placeholder="household@example.com"
                        value={form.email_address} 
                        onChange={(e) => setForm({...form, email_address: e.target.value})} 
                        className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white" 
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer Controls */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex gap-1">
                  {activeTab !== 'head' && (
                    <button
                      type="button"
                      onClick={() => {
                        const tabs: ('head' | 'family' | 'housing' | 'economy' | 'contact')[] = ['head', 'family', 'housing', 'economy', 'contact'];
                        const currIdx = tabs.indexOf(activeTab);
                        if (currIdx > 0) setActiveTab(tabs[currIdx - 1]);
                      }}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      Previous Tab
                    </button>
                  )}
                  {activeTab !== 'contact' && (
                    <button
                      type="button"
                      onClick={() => {
                        const tabs: ('head' | 'family' | 'housing' | 'economy' | 'contact')[] = ['head', 'family', 'housing', 'economy', 'contact'];
                        const currIdx = tabs.indexOf(activeTab);
                        if (currIdx < tabs.length - 1) setActiveTab(tabs[currIdx + 1]);
                      }}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      Next Tab
                      <ChevronRight size={14} />
                    </button>
                  )}
                </div>

                <div className="flex gap-3">
                  <button 
                    type="button" 
                    onClick={() => setShowModal(false)} 
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    disabled={isSaving} 
                    className="px-5 py-2 bg-gov-blue-600 hover:bg-gov-blue-700 text-white rounded-xl text-xs font-bold shadow-md disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSaving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    {isSaving ? 'Saving Profile...' : 'Save Profile'}
                  </button>
                </div>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ── Resident Picker Modal ── */}
      {showResidentPickerModal && (
        <div className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[85vh]">

            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <UserCheck size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-wider">
                    Pumili ng Rehistradong Residente
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Piliin ang residente mula sa opisyal na registry para idagdag bilang miyembro ng pamilya.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowResidentPickerModal(false)}
                title="Close"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer transition-colors"
              >
                <XCircle size={22} />
              </button>
            </div>

            {/* Relation selector + Search */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/30 flex-shrink-0 space-y-3">
              {/* Relation type */}
              <div className="flex items-center gap-3 flex-wrap">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  Relasyon sa Head:
                </label>
                <select
                  value={selectedRelationForMember}
                  onChange={(e) => setSelectedRelationForMember(e.target.value)}
                  className="flex-1 min-w-[180px] bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-slate-800 dark:text-white text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer shadow-sm"
                >
                  <option value="Asawa (Spouse)">Asawa (Spouse)</option>
                  <option value="Anak (Son / Daughter)">Anak (Son / Daughter)</option>
                  <option value="Magulang (Parent)">Magulang (Parent)</option>
                  <option value="Kapatid (Sibling)">Kapatid (Sibling)</option>
                  <option value="Apo (Grandchild)">Apo (Grandchild)</option>
                  <option value="Kamag-anak (Relative)">Kamag-anak (Relative)</option>
                  <option value="Kasambahay / Helper">Kasambahay / Helper</option>
                </select>
              </div>
              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Hanapin ang residente sa pangalan, QR ID, o tirahan..."
                  value={residentPickerSearch}
                  onChange={(e) => setResidentPickerSearch(e.target.value)}
                  autoFocus
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-shadow"
                />
              </div>
            </div>

            {/* Resident List */}
            <div className="overflow-y-auto flex-1 p-4 space-y-2 custom-scrollbar">
              {(() => {
                const q = residentPickerSearch.toLowerCase().trim();
                const filtered = residents.filter((r) => {
                  const fullName = `${r.first_name} ${r.middle_name || ''} ${r.last_name}`.toLowerCase();
                  return !q || fullName.includes(q) || (r.qr_id || '').toLowerCase().includes(q) || (r.address || '').toLowerCase().includes(q);
                });

                if (filtered.length === 0) {
                  return (
                    <div className="py-12 text-center space-y-2">
                      <Users size={32} className="mx-auto text-slate-300 dark:text-slate-700" />
                      <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Walang nahanap na residente.</p>
                      <p className="text-[11px] text-slate-400">Subukang maghanap gamit ang ibang pangalan o QR ID.</p>
                    </div>
                  );
                }

                return filtered.map((r) => {
                  const alreadyAdded = form.family_members_list.some(
                    (m) => m.id === r.id || m.full_name.toLowerCase().trim() === `${r.first_name} ${r.last_name}`.toLowerCase().trim()
                  );
                  const isHead = form.head_id === r.id || (
                    form.head_first_name.toLowerCase() === r.first_name.toLowerCase() &&
                    form.head_last_name.toLowerCase() === r.last_name.toLowerCase()
                  );
                  const disabled = alreadyAdded || isHead;

                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleAddResidentToFamily(r)}
                      className={`w-full text-left flex items-center gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        disabled
                          ? 'bg-slate-50 dark:bg-slate-950/40 border-slate-100 dark:border-slate-800/60 opacity-60 cursor-not-allowed'
                          : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 hover:shadow-md'
                      }`}
                    >
                      {/* Avatar */}
                      <div className="w-10 h-10 rounded-xl bg-gov-blue-100 dark:bg-gov-blue-950/50 text-gov-blue-600 dark:text-gov-blue-400 flex items-center justify-center font-black text-sm flex-shrink-0 uppercase">
                        {r.first_name.charAt(0)}{r.last_name.charAt(0)}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                            {r.last_name}, {r.first_name} {r.middle_name || ''} {r.suffix || ''}
                          </p>
                          {alreadyAdded && (
                            <span className="text-[9px] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-bold px-1.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 flex-shrink-0">
                              ✓ Naidagdag na
                            </span>
                          )}
                          {isHead && !alreadyAdded && (
                            <span className="text-[9px] bg-gov-blue-100 dark:bg-gov-blue-900/40 text-gov-blue-700 dark:text-gov-blue-300 font-bold px-1.5 py-0.5 rounded-full border border-gov-blue-200 dark:border-gov-blue-800 flex-shrink-0">
                              Household Head
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            {r.gender} · {r.age ? `${r.age} taon` : ''} · {r.civil_status}
                          </span>
                          {r.qr_id && (
                            <span className="text-[10px] font-mono text-gov-blue-500 dark:text-gov-blue-400 bg-gov-blue-50 dark:bg-gov-blue-950/40 px-1.5 py-0.5 rounded">
                              {r.qr_id}
                            </span>
                          )}
                        </div>
                        {r.address && (
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5 flex items-center gap-1">
                            <MapPin size={9} />
                            {r.address}
                          </p>
                        )}
                      </div>

                      {/* Action icon */}
                      {!disabled && (
                        <div className="flex-shrink-0 w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <Plus size={14} />
                        </div>
                      )}
                    </button>
                  );
                });
              })()}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/30 flex-shrink-0 flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{residents.length}</span> rehistradong residente ·{' '}
                <span className="font-bold text-gov-blue-600 dark:text-gov-blue-400">{form.family_members_list.length}</span> miyembro naidagdag na
              </p>
              <button
                type="button"
                onClick={() => setShowResidentPickerModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Tapos Na
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── View Household Details Modal ── */}
      {viewingHousehold && (
        <HouseholdDetailsModal
          household={viewingHousehold}
          onClose={() => setViewingHousehold(null)}
          onEdit={(h) => {
            setViewingHousehold(null);
            handleOpenEdit(h);
          }}
        />
      )}

      {/* Assign Member Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-3xl shadow-2xl overflow-hidden glass-panel">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <h3 className="font-black text-xs text-gov-blue-700 dark:text-gov-blue-300 uppercase tracking-widest flex items-center gap-2">
                <UserPlus size={16} className="text-gov-blue-500" />
                Assign Citizen to Family Group
              </h3>
              <button onClick={() => setShowAssignModal(false)} title="Close Modal" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"><XCircle size={18} /></button>
            </div>

            <form onSubmit={handleSaveAssign} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-200 uppercase block">Select Resident</label>
                <select 
                  required 
                  value={assignForm.resident_id} 
                  title="Select Resident"
                  onChange={(e) => setAssignForm({...assignForm, resident_id: e.target.value})}
                  className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-gov-blue-500 text-slate-800 dark:text-white"
                >
                  <option value="">-- Choose Resident --</option>
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.last_name}, {r.first_name} ({r.qr_id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200/60 dark:border-slate-800/80">
                <input 
                  type="checkbox" 
                  id="is_head" 
                  checked={assignForm.is_head} 
                  onChange={(e) => setAssignForm({...assignForm, is_head: e.target.checked})} 
                  className="rounded border-slate-300 text-gov-blue-600 focus:ring-gov-blue-500" 
                />
                <label htmlFor="is_head" className="text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  Designate as Household Head
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex justify-end gap-3">
                <button type="button" onClick={() => setShowAssignModal(false)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSaving} className="px-4 py-2 bg-gov-blue-600 hover:bg-gov-blue-700 text-white rounded-xl text-xs font-bold shadow-md disabled:opacity-50 transition-colors cursor-pointer">Assign Member</button>
              </div>
            </form>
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
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <Upload size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-wider">Import Households from CSV</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Bulk upload household profiles using the standard CSV format</p>
                </div>
              </div>
              <button onClick={() => setShowImportModal(false)} title="Close" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <XCircle size={22} />
              </button>
            </div>

            <div className="p-6 space-y-5">

              {/* Download sample reminder */}
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-gov-blue-50 dark:bg-gov-blue-950/30 border border-gov-blue-100 dark:border-gov-blue-900/50">
                <FileText size={16} className="text-gov-blue-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-gov-blue-700 dark:text-gov-blue-300">Use the correct format</p>
                  <p className="text-[11px] text-gov-blue-600 dark:text-gov-blue-400 mt-0.5">Download the sample CSV to see the required column order before importing.</p>
                </div>
                <button
                  onClick={handleDownloadSample}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-gov-blue-600 hover:bg-gov-blue-700 text-white transition-colors flex-shrink-0"
                >
                  <Download size={11} />
                  Sample
                </button>
              </div>

              {/* File Upload Area */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="relative border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600 rounded-2xl p-8 text-center cursor-pointer transition-colors group"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/30 flex items-center justify-center transition-colors">
                    <Upload size={22} className="text-slate-400 group-hover:text-emerald-500 transition-colors" />
                  </div>
                  {importFile ? (
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{importFile.name}</p>
                      <p className="text-[11px] text-slate-500">Click to change file</p>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Click to select CSV file</p>
                      <p className="text-[11px] text-slate-500">Only .csv files are accepted</p>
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

              {/* Preview Table */}
              {importPreview.length > 0 && importErrors.length === 0 && (
                <div>
                  <p className="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2">
                    Preview — First {importPreview.length} Row{importPreview.length > 1 ? 's' : ''}
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-[10px]">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                          {['household_number','head_first_name','head_last_name','address','purok','poverty_level'].map(col => (
                            <th key={col} className="px-3 py-2 text-left font-black text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.map((row, i) => (
                          <tr key={i} className="border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            {['household_number','head_first_name','head_last_name','address','purok','poverty_level'].map(col => (
                              <td key={col} className="px-3 py-2 text-slate-700 dark:text-slate-300 font-medium whitespace-nowrap max-w-[120px] truncate">{row[col] || '—'}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Success message */}
              {importSuccess > 0 && (
                <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
                  <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Successfully imported {importSuccess} household{importSuccess > 1 ? 's' : ''}!
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  {importSuccess > 0 ? 'Close' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleImportSubmit}
                  disabled={!importFile || importErrors.length > 0 || isImporting || importSuccess > 0}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  {isImporting ? (
                    <><Loader2 size={13} className="animate-spin" /> Importing...</>
                  ) : (
                    <><Upload size={13} /> Import Now</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    
      {/* ── Resident Picker Modal for Household Members ── */}
      {showResidentPickerModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <UserCheck size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-wider">Pumili ng Rehistradong Residente</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Idagdag ang residente bilang miyembro ng pamilya / kasambahay</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowResidentPickerModal(false)} 
                title="Isara" 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <XCircle size={22} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Relation Selector & Search */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 block">
                    Relasyon sa Household Head *
                  </label>
                  <select
                    value={selectedRelationForMember}
                    onChange={(e) => setSelectedRelationForMember(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Asawa (Spouse)">Asawa (Spouse)</option>
                    <option value="Anak (Son / Daughter)">Anak (Son / Daughter)</option>
                    <option value="Magulang (Parent)">Magulang (Parent)</option>
                    <option value="Kapatid (Sibling)">Kapatid (Sibling)</option>
                    <option value="Apo (Grandchild)">Apo (Grandchild)</option>
                    <option value="Kamag-anak (Relative)">Kamag-anak (Relative)</option>
                    <option value="Kasambahay / Helper">Kasambahay / Helper</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 block">
                    Maghanap ng Residente
                  </label>
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Pangalan, address, QR..."
                      value={residentPickerSearch}
                      onChange={(e) => setResidentPickerSearch(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs font-medium text-slate-800 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Residents List */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <span>Rehistradong Residente</span>
                  <span>Aksyon</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
                  {residents
                    .filter(r => {
                      if (!residentPickerSearch.trim()) return true;
                      const q = residentPickerSearch.toLowerCase();
                      const name = `${r.first_name} ${r.middle_name || ''} ${r.last_name}`.toLowerCase();
                      const addr = (r.address || '').toLowerCase();
                      const qr = (r.qr_id || '').toLowerCase();
                      return name.includes(q) || addr.includes(q) || qr.includes(q);
                    })
                    .map((r) => {
                      const isAlreadyInFamily = form.family_members_list.some(m => m.id === r.id);
                      return (
                        <div key={r.id} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between gap-3 transition-colors">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center text-[10px] font-black flex-shrink-0">
                              {r.first_name[0]}{r.last_name[0]}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                                {r.last_name}, {r.first_name} {r.middle_name || ''} {r.suffix || ''}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {r.gender} • {r.civil_status} {r.age ? `• ${r.age} yo` : ''} • {r.address}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddResidentToFamily(r)}
                            disabled={isAlreadyInFamily}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white transition-all shadow-sm flex-shrink-0 cursor-pointer"
                          >
                            <Plus size={12} />
                            <span>{isAlreadyInFamily ? 'Kasama na' : 'Idagdag'}</span>
                          </button>
                        </div>
                      );
                    })}
                  {residents.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-400">
                      Walang nakitang rehistradong residente.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex justify-end">
              <button
                type="button"
                onClick={() => setShowResidentPickerModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Isara
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
export default Households;
