export const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 5.5 * 3600_000;

export function parseDateInput(input: string | number | Date | null | undefined): Date | null {
  if (input === null || input === undefined || input === '') return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (typeof input === 'number') {
    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const trimmed = String(input).trim();
  if (!trimmed) return null;
  // Date-only string YYYY-MM-DD represents an IST calendar day
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00+05:30`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

interface IstParts {
  year: string;
  month: string;
  day: string;
  hour12: string;
  minute: string;
  second: string;
  dayPeriod: 'AM' | 'PM';
}

function extractIstParts(date: Date): IstParts {
  // Shifting UTC time by +05:30 and reading UTC fields guarantees consistent IST parts across all runtimes.
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = String(shifted.getUTCFullYear());
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hour24 = shifted.getUTCHours();
  const dayPeriod: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const hourNum = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const hour12 = String(hourNum).padStart(2, '0');
  const minute = String(shifted.getUTCMinutes()).padStart(2, '0');
  const second = String(shifted.getUTCSeconds()).padStart(2, '0');
  return { year, month, day, hour12, minute, second, dayPeriod };
}

/** Formats as DD-MM-YYYY in IST (Asia/Kolkata). */
export function formatIstDate(input: string | number | Date | null | undefined, fallback = '—'): string {
  const d = parseDateInput(input);
  if (!d) return fallback;
  const p = extractIstParts(d);
  return `${p.day}-${p.month}-${p.year}`;
}

/** Formats as 12-hour hh:mm AM/PM in IST. */
export function formatIstTime(
  input: string | number | Date | null | undefined,
  withSuffix = false,
  fallback = '—'
): string {
  const d = parseDateInput(input);
  if (!d) return fallback;
  const p = extractIstParts(d);
  return `${p.hour12}:${p.minute} ${p.dayPeriod}${withSuffix ? ' IST' : ''}`;
}

/** Formats as DD-MM-YYYY, hh:mm AM/PM in IST (with optional ' IST' suffix). */
export function formatIstDateTime(
  input: string | number | Date | null | undefined,
  withSuffix = false,
  fallback = '—'
): string {
  const d = parseDateInput(input);
  if (!d) return fallback;
  const p = extractIstParts(d);
  return `${p.day}-${p.month}-${p.year}, ${p.hour12}:${p.minute} ${p.dayPeriod}${withSuffix ? ' IST' : ''}`;
}

/** Formats as DD-MM-YYYY, hh:mm:ss AM/PM in IST (with optional ' IST' suffix). */
export function formatIstDateTimeWithSeconds(
  input: string | number | Date | null | undefined,
  withSuffix = true,
  fallback = '—'
): string {
  const d = parseDateInput(input);
  if (!d) return fallback;
  const p = extractIstParts(d);
  return `${p.day}-${p.month}-${p.year}, ${p.hour12}:${p.minute}:${p.second} ${p.dayPeriod}${withSuffix ? ' IST' : ''}`;
}

/** Returns YYYY-MM-DD key in IST (used for HTML date inputs, calendar matching, and day grouping). */
export function getIstDateKey(input: string | number | Date = Date.now()): string {
  const d = parseDateInput(input);
  if (!d) return '';
  const p = extractIstParts(d);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Returns UTC epoch milliseconds corresponding to 00:00:00.000+05:30 on the IST day of input. */
export function getIstDayStartMs(input: string | number | Date = Date.now()): number {
  const d = parseDateInput(input) ?? new Date();
  const shifted = new Date(d.getTime() + IST_OFFSET_MS);
  const utcDayAtShifted = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
  return utcDayAtShifted - IST_OFFSET_MS;
}

/** Converts IST YYYY-MM-DD filter bounds into UTC ISO strings covering 00:00:00..23:59:59.999 IST. */
export function istDateRangeToIsoBounds(fromDateKey?: string | null, toDateKey?: string | null): {
  fromIso?: string;
  toIso?: string;
} {
  const res: { fromIso?: string; toIso?: string } = {};
  if (fromDateKey && /^\d{4}-\d{2}-\d{2}$/.test(fromDateKey.trim())) {
    const start = new Date(`${fromDateKey.trim()}T00:00:00.000+05:30`);
    if (!Number.isNaN(start.getTime())) {
      res.fromIso = start.toISOString();
    }
  }
  if (toDateKey && /^\d{4}-\d{2}-\d{2}$/.test(toDateKey.trim())) {
    const end = new Date(`${toDateKey.trim()}T23:59:59.999+05:30`);
    if (!Number.isNaN(end.getTime())) {
      res.toIso = end.toISOString();
    }
  }
  return res;
}

export function isTodayIst(input: string | number | Date | null | undefined, nowMs: number = Date.now()): boolean {
  if (!input) return false;
  const key = getIstDateKey(input);
  return Boolean(key && key === getIstDateKey(nowMs));
}

export function getIstYearMonth(nowMs: number = Date.now()): { year: number; month: number } {
  const shifted = new Date(nowMs + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
  };
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getIstMonthLabel(year: number, monthIndex: number): string {
  const name = MONTH_NAMES[((monthIndex % 12) + 12) % 12] || 'January';
  return `${name} ${year}`;
}

export function getIstDayOfMonth(input: string | number | Date): number {
  const d = parseDateInput(input);
  if (!d) return 1;
  const shifted = new Date(d.getTime() + IST_OFFSET_MS);
  return shifted.getUTCDate();
}

export function addDaysToIstDateKey(daysOffset: number, baseMs: number = Date.now()): string {
  return getIstDateKey(baseMs + daysOffset * 86_400_000);
}
