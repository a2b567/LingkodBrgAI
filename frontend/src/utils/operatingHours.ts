export interface PortalConfig {
  address: string;
  hotline: string;
  email: string;
  business_hours: string;
  open_days: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  open_time: string;   // 24h "08:00"
  close_time: string;  // 24h "17:00"
  lunch_start: string; // 24h "12:00" or ""
  lunch_end: string;   // 24h "13:00" or ""
}

export const DEFAULT_PORTAL_CONFIG: PortalConfig = {
  address: 'F.T. San Luis Ave., Barangay Santa Cruz, Bay, Laguna 4033',
  hotline: '(049) 501-2749',
  email: 'info@santacruzbay.gov.ph',
  business_hours: 'Mon-Fri: 8:00 AM - 5:00 PM',
  open_days: [1, 2, 3, 4, 5],
  open_time: '08:00',
  close_time: '17:00',
  lunch_start: '12:00',
  lunch_end: '13:00',
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function parseTimeToMinutes(time24: string): number {
  const [hStr, mStr] = (time24 || '08:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (isNaN(h) || isNaN(m)) return 8 * 60;
  return h * 60 + m;
}

export function formatMinutesTo12h(totalMins: number): string {
  const hrs24 = Math.floor(totalMins / 60) % 24;
  const mins = totalMins % 60;
  const period = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${hrs12.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')} ${period}`;
}

export function formatTime24To12hShort(time24: string): string {
  const mins = parseTimeToMinutes(time24);
  const hrs24 = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const period = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${hrs12}:${m.toString().padStart(2, '0')} ${period}`;
}

export function formatBusinessHoursSummary(openDays: number[], openTime: string, closeTime: string): string {
  const sorted = [...new Set(openDays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  let daysStr = 'Mon-Fri';
  if (sorted.length === 7) {
    daysStr = 'Mon-Sun';
  } else if (sorted.length === 5 && sorted.join(',') === '1,2,3,4,5') {
    daysStr = 'Mon-Fri';
  } else if (sorted.length === 6 && sorted.join(',') === '1,2,3,4,5,6') {
    daysStr = 'Mon-Sat';
  } else if (sorted.length > 0) {
    daysStr = sorted.map((d) => DAY_LABELS[d]).join(', ');
  }
  return `${daysStr}: ${formatTime24To12hShort(openTime)} - ${formatTime24To12hShort(closeTime)}`;
}

/**
 * Generates hourly pickup & queue time slots strictly inside [open_time, close_time),
 * skipping the optional lunch break [lunch_start, lunch_end).
 */
export function generateOperatingTimeSlots(config: Pick<PortalConfig, 'open_time' | 'close_time' | 'lunch_start' | 'lunch_end'>): string[] {
  const start = parseTimeToMinutes(config.open_time || '08:00');
  const end = parseTimeToMinutes(config.close_time || '17:00');
  const hasLunch = Boolean(config.lunch_start && config.lunch_end);
  const lunchStart = hasLunch ? parseTimeToMinutes(config.lunch_start) : -1;
  const lunchEnd = hasLunch ? parseTimeToMinutes(config.lunch_end) : -1;

  if (end <= start) {
    return ['08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM'];
  }

  const slots: string[] = [];
  for (let t = start; t < end; t += 60) {
    if (hasLunch && t >= lunchStart && t < lunchEnd) {
      continue;
    }
    slots.push(formatMinutesTo12h(t));
  }

  return slots.length > 0 ? slots : ['08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM'];
}

export function isDateOpenForPickup(dateStr: string, openDays: number[]): boolean {
  if (!dateStr) return true;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return true;
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const allowed = openDays && openDays.length > 0 ? openDays : [1, 2, 3, 4, 5];
  return allowed.includes(day);
}

export function readLocalPortalConfig(): PortalConfig {
  try {
    const raw = localStorage.getItem('lingkod_portal_config');
    if (raw) {
      return { ...DEFAULT_PORTAL_CONFIG, ...JSON.parse(raw) };
    }
  } catch {}
  return {
    ...DEFAULT_PORTAL_CONFIG,
    address: localStorage.getItem('brgy_address') || DEFAULT_PORTAL_CONFIG.address,
    hotline: localStorage.getItem('brgy_hotline') || DEFAULT_PORTAL_CONFIG.hotline,
    email: localStorage.getItem('brgy_email') || DEFAULT_PORTAL_CONFIG.email,
    business_hours: localStorage.getItem('brgy_hours') || DEFAULT_PORTAL_CONFIG.business_hours,
  };
}

export function saveLocalPortalConfig(cfg: PortalConfig) {
  try {
    localStorage.setItem('lingkod_portal_config', JSON.stringify(cfg));
    localStorage.setItem('brgy_address', cfg.address);
    localStorage.setItem('brgy_hotline', cfg.hotline);
    localStorage.setItem('brgy_email', cfg.email);
    localStorage.setItem('brgy_hours', cfg.business_hours);
    window.dispatchEvent(new CustomEvent('portal-config-updated', { detail: cfg }));
  } catch {}
}
