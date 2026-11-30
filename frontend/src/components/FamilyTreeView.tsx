import React from 'react';
import { Home, Users, Crown, Heart, MapPin, ShieldCheck, UserCheck, GitBranch } from 'lucide-react';
import type { Household, Resident } from '../types';
import { capitalizeName } from '../utils/formatName';

interface FamilyTreeViewProps {
  household?: Household | null;
  currentResidentId?: string;
  compact?: boolean;
  onSelectMember?: (member: Resident) => void;
}

interface TreePerson {
  id: string;
  fullName: string;
  relation: string;
  gender?: string;
  civilStatus?: string;
  age?: number;
  occupation?: string;
  isHead: boolean;
  isCurrent: boolean;
  resident?: Resident;
  isProfilingOnly?: boolean;
}

const calcAge = (birthdate?: string, fallbackAge?: number): number | undefined => {
  if (typeof fallbackAge === 'number' && fallbackAge > 0) return fallbackAge;
  if (!birthdate) return undefined;
  const d = new Date(birthdate);
  if (isNaN(d.getTime())) return undefined;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age >= 0 ? age : undefined;
};

const classifyRole = (relation: string, isHead: boolean): 'head' | 'spouse' | 'child' | 'elder' | 'other' => {
  if (isHead) return 'head';
  const rel = (relation || '').toLowerCase();
  if (rel.includes('punong pamilya') || rel.includes('head')) return 'head';
  if (rel.includes('asawa') || rel.includes('spouse') || rel.includes('wife') || rel.includes('husband') || rel.includes('partner') || rel.includes('live-in')) {
    return 'spouse';
  }
  if (rel.includes('anak') || rel.includes('child') || rel.includes('son') || rel.includes('daughter')) {
    return 'child';
  }
  if (
    rel.includes('magulang') || rel.includes('parent') || rel.includes('father') || rel.includes('mother') ||
    rel.includes('ama') || rel.includes('ina') || rel.includes('lolo') || rel.includes('lola') ||
    rel.includes('grandparent') || rel.includes('biyenan')
  ) {
    return 'elder';
  }
  return 'other';
};

const formatFullName = (r: Resident): string => {
  const parts = [
    capitalizeName(r.first_name),
    r.middle_name ? `${capitalizeName(r.middle_name)[0]}.` : '',
    capitalizeName(r.last_name),
    r.suffix || '',
  ].filter(Boolean);
  return parts.join(' ').trim() || 'Resident';
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'R';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const FamilyTreeView: React.FC<FamilyTreeViewProps> = ({
  household,
  currentResidentId,
  compact = false,
  onSelectMember,
}) => {
  if (!household) {
    return (
      <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-center space-y-2.5">
        <div className="w-11 h-11 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
          <Home size={20} />
        </div>
        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
          Wala pang nakakonektang Household / Family Tree
        </h4>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          Ang residenteng ito ay hindi pa naitatalaga sa isang Household Number. Maaaring pumili ng kasalukuyang household sa Profile Settings o magpatala sa Barangay Hall.
        </p>
      </div>
    );
  }

  // Merge Resident records (household.head + household.members) deduplicated by id
  const residentMap = new Map<string, Resident>();
  if (household.head && household.head.id) {
    residentMap.set(household.head.id, household.head);
  }
  if (Array.isArray(household.members)) {
    household.members.forEach((m) => {
      if (m && m.id) {
        residentMap.set(m.id, m);
      }
    });
  }

  const people: TreePerson[] = [];
  const seenNames = new Set<string>();

  residentMap.forEach((r) => {
    const fullName = formatFullName(r);
    const isHead = Boolean(r.is_household_head || (household.head_id && r.id === household.head_id));
    seenNames.add(fullName.toLowerCase());
    people.push({
      id: r.id,
      fullName,
      relation: r.relationship_to_head || (isHead ? 'Punong Pamilya (Head)' : 'Miyembro ng Pamilya'),
      gender: r.gender,
      civilStatus: r.civil_status,
      age: calcAge(r.birthdate, r.age),
      occupation: r.occupation,
      isHead,
      isCurrent: Boolean(currentResidentId && r.id === currentResidentId),
      resident: r,
    });
  });

  // Fallback: if household has head_first_name / head_last_name from profiling form and no head resident yet
  const hasHead = people.some((p) => p.isHead);
  if (!hasHead && (household.head_first_name || household.head_last_name)) {
    const headName = [household.head_first_name, household.head_middle_name ? `${household.head_middle_name[0]}.` : '', household.head_last_name]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (headName && !seenNames.has(headName.toLowerCase())) {
      seenNames.add(headName.toLowerCase());
      people.unshift({
        id: `head-profile-${household.id}`,
        fullName: headName,
        relation: 'Punong Pamilya (Head)',
        gender: household.head_gender,
        civilStatus: household.head_civil_status,
        age: calcAge(household.head_birthdate),
        occupation: household.head_occupation,
        isHead: true,
        isCurrent: false,
        isProfilingOnly: true,
      });
    }
  }

  // Also include extra members listed in household.family_members_list if not already present as Resident rows
  if (Array.isArray(household.family_members_list)) {
    household.family_members_list.forEach((fm, idx) => {
      const name = (fm.full_name || '').trim();
      if (!name || seenNames.has(name.toLowerCase())) return;
      seenNames.add(name.toLowerCase());
      const rel = fm.relation || 'Miyembro';
      const isHeadEntry = rel.toLowerCase().includes('head') || rel.toLowerCase().includes('punong pamilya');
      people.push({
        id: fm.id || `fm-${idx}-${name}`,
        fullName: name,
        relation: rel,
        gender: fm.gender,
        civilStatus: fm.civil_status,
        age: calcAge(fm.birthdate),
        occupation: fm.occupation,
        isHead: isHeadEntry && !people.some((p) => p.isHead),
        isCurrent: false,
        isProfilingOnly: true,
      });
    });
  }

  // Group into tiers
  let heads = people.filter((p) => classifyRole(p.relation, p.isHead) === 'head');
  const spouses = people.filter((p) => classifyRole(p.relation, p.isHead) === 'spouse');
  const elders = people.filter((p) => classifyRole(p.relation, p.isHead) === 'elder');
  const children = people.filter((p) => classifyRole(p.relation, p.isHead) === 'child');
  const others = people.filter((p) => classifyRole(p.relation, p.isHead) === 'other');

  // If no explicit head was found, promote first person to root so tree always has a clean root
  if (heads.length === 0 && people.length > 0) {
    heads = [people[0]];
    const firstId = people[0].id;
    const removeFirst = (arr: TreePerson[]) => {
      const i = arr.findIndex((x) => x.id === firstId);
      if (i !== -1) arr.splice(i, 1);
    };
    removeFirst(spouses);
    removeFirst(elders);
    removeFirst(children);
    removeFirst(others);
  }

  const povertyBadgeClass = (() => {
    const lvl = (household.poverty_level || '').toLowerCase();
    if (lvl.includes('indigent')) return 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
    if (lvl.includes('poor') && !lvl.includes('non')) return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
    if (lvl.includes('low')) return 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800';
    return 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
  })();

  const renderNodeCard = (person: TreePerson, accent: 'head' | 'spouse' | 'child' | 'elder' | 'other') => {
    const accentStyles: Record<typeof accent, string> = {
      head: 'border-amber-300/90 dark:border-amber-700/70 bg-gradient-to-br from-amber-50/90 to-white dark:from-amber-950/40 dark:to-slate-900',
      spouse: 'border-rose-200/90 dark:border-rose-800/70 bg-gradient-to-br from-rose-50/70 to-white dark:from-rose-950/30 dark:to-slate-900',
      child: 'border-gov-blue-200/90 dark:border-gov-blue-800/70 bg-white dark:bg-slate-900',
      elder: 'border-purple-200/90 dark:border-purple-800/70 bg-gradient-to-br from-purple-50/60 to-white dark:from-purple-950/30 dark:to-slate-900',
      other: 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900',
    };

    const avatarStyles: Record<typeof accent, string> = {
      head: 'bg-amber-500 text-white',
      spouse: 'bg-rose-500 text-white',
      child: 'bg-gov-blue-600 text-white',
      elder: 'bg-purple-600 text-white',
      other: 'bg-slate-600 text-white',
    };

    const clickable = Boolean(onSelectMember && person.resident);

    return (
      <div
        key={person.id}
        onClick={() => clickable && person.resident && onSelectMember?.(person.resident)}
        className={`relative rounded-2xl border p-3 transition-all shadow-sm ${accentStyles[accent]} ${
          person.isCurrent
            ? 'ring-2 ring-gov-blue-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-950 shadow-md'
            : ''
        } ${clickable ? 'cursor-pointer hover:shadow-md hover:-translate-y-0.5' : ''} ${
          compact ? 'min-w-[170px] max-w-[220px]' : 'min-w-[195px] max-w-[250px]'
        }`}
      >
        {person.isCurrent && (
          <span className="absolute -top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-gov-blue-600 text-white text-[9px] font-black uppercase tracking-wider shadow-sm flex items-center gap-1">
            <UserCheck size={9} />
            Current Profile
          </span>
        )}
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 shadow-sm ${avatarStyles[accent]}`}>
            {accent === 'head' ? <Crown size={15} /> : getInitials(person.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate" title={person.fullName}>
              {person.fullName}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {person.relation}
            </p>
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
          <span className="truncate">
            {[person.gender, person.age !== undefined ? `${person.age} yrs` : null, person.civilStatus].filter(Boolean).join(' • ') || 'Resident'}
          </span>
          {person.isProfilingOnly && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-semibold shrink-0">
              Census
            </span>
          )}
        </div>
      </div>
    );
  };

  const hasLowerBranches = children.length > 0 || others.length > 0;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-hidden">
      {/* Household Summary Header */}
      <div className="p-4 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gov-blue-50 dark:bg-gov-blue-950/60 border border-gov-blue-200 dark:border-gov-blue-800 flex items-center justify-center text-gov-blue-600 dark:text-gov-blue-400 shrink-0">
            <GitBranch size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wide">
                Household & Family Tree
              </h4>
              <span className="px-2 py-0.5 rounded-full bg-gov-blue-100 dark:bg-gov-blue-950 text-gov-blue-700 dark:text-gov-blue-300 text-[10px] font-black border border-gov-blue-200 dark:border-gov-blue-800">
                {household.household_number || 'HH-UNASSIGNED'}
              </span>
              {household.poverty_level && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${povertyBadgeClass}`}>
                  {household.poverty_level}
                </span>
              )}
              {household.is_4ps_member && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200 dark:border-indigo-800 flex items-center gap-1">
                  <ShieldCheck size={10} />
                  4Ps Beneficiary
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
              <MapPin size={11} className="text-gov-blue-500 shrink-0" />
              <span>{household.purok ? `${household.purok} • ` : ''}{household.address || 'Barangay Santa Cruz, Bay, Laguna'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1.5">
            <Users size={13} className="text-gov-blue-600 dark:text-gov-blue-400" />
            <span>{people.length} {people.length === 1 ? 'Miyembro' : 'Mga Miyembro'}</span>
          </div>
        </div>
      </div>

      {/* Visual Hierarchical Family Tree Canvas */}
      <div className={`${compact ? 'p-4' : 'p-5 sm:p-6'} overflow-x-auto`}>
        {people.length === 0 ? (
          <p className="text-xs text-center text-slate-500 dark:text-slate-400 py-4">
            Wala pang naka-link na miyembro sa household na ito.
          </p>
        ) : (
          <div className="flex flex-col items-center min-w-[280px]">
            {/* Optional Elders / Parents Generation Above Head */}
            {elders.length > 0 && (
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-2">
                  Mga Magulang / Nakatatanda (Parents & Elders)
                </span>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {elders.map((elder) => renderNodeCard(elder, 'elder'))}
                </div>
                <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-700 my-1" />
              </div>
            )}

            {/* Root Tier: Punong Pamilya + Asawa */}
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
                Punong Pamilya {spouses.length > 0 ? '& Asawa (Head & Spouse)' : '(Head of Household)'}
              </span>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {heads.map((h) => renderNodeCard(h, 'head'))}
                {spouses.length > 0 && (
                  <>
                    <div className="hidden sm:flex items-center">
                      <div className="w-5 h-0.5 bg-rose-300 dark:bg-rose-700" />
                      <div className="w-6 h-6 rounded-full bg-rose-100 dark:bg-rose-950 border border-rose-300 dark:border-rose-700 flex items-center justify-center text-rose-500">
                        <Heart size={11} className="fill-rose-500" />
                      </div>
                      <div className="w-5 h-0.5 bg-rose-300 dark:bg-rose-700" />
                    </div>
                    {spouses.map((s) => renderNodeCard(s, 'spouse'))}
                  </>
                )}
              </div>
            </div>

            {/* Branching Connector Line Downward */}
            {hasLowerBranches && (
              <div className="flex flex-col items-center w-full mt-1">
                <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-700" />
                <div className="w-3/4 max-w-2xl h-0.5 bg-slate-300 dark:bg-slate-700 rounded-full" />
              </div>
            )}

            {/* Children Tier */}
            {children.length > 0 && (
              <div className="flex flex-col items-center mt-3 w-full">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gov-blue-600 dark:text-gov-blue-400 mb-2.5">
                  Mga Anak (Children • {children.length})
                </span>
                <div className="flex flex-wrap items-stretch justify-center gap-3">
                  {children.map((c) => renderNodeCard(c, 'child'))}
                </div>
              </div>
            )}

            {/* Other Household Members / Siblings / Grandchildren Tier */}
            {others.length > 0 && (
              <div className="flex flex-col items-center mt-4 w-full">
                {children.length > 0 && <div className="w-0.5 h-4 bg-slate-200 dark:bg-slate-800 mb-2" />}
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Iba Pang Kasama sa Bahay (Siblings, Apo & Relatives • {others.length})
                </span>
                <div className="flex flex-wrap items-stretch justify-center gap-3">
                  {others.map((o) => renderNodeCard(o, 'other'))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default FamilyTreeView;
