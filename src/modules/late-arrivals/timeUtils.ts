export const COLOMBO_TIMEZONE = 'Asia/Colombo';

export function getColomboTodayDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: COLOMBO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getColomboCurrentYearMonth(): string {
  return getColomboTodayDate().slice(0, 7);
}

export function getColomboTimestampLabel(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(new Date());
}

export function formatFirestoreTimestampColombo(
  ts: { toDate?: () => Date } | null | undefined
): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(ts.toDate());
}

export function getPreviousYearMonth(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  let year = Number(match[1]);
  let month = Number(match[2]) - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatYearMonthLabel(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const dt = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatDateDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatTime12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const hours24 = Math.floor(mins / 60);
  const minutes = mins % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function calculateLateMinutes(
  scheduledStartTime: string,
  actualStartTime: string
): number {
  const scheduled = parseTimeToMinutes(scheduledStartTime);
  const actual = parseTimeToMinutes(actualStartTime);
  if (scheduled === null || actual === null) return 0;
  const diff = actual - scheduled;
  return diff > 0 ? diff : 0;
}

export function validateScheduleTimes(
  date: string,
  scheduledStartTime: string,
  scheduledEndTime: string,
  actualStartTime: string
): { valid: boolean; error?: string; lateMinutes: number } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { valid: false, error: 'Please enter a valid date (YYYY-MM-DD).', lateMinutes: 0 };
  }

  const startMins = parseTimeToMinutes(scheduledStartTime);
  const endMins = parseTimeToMinutes(scheduledEndTime);
  const actualMins = parseTimeToMinutes(actualStartTime);

  if (startMins === null) {
    return { valid: false, error: 'Scheduled start time is invalid.', lateMinutes: 0 };
  }
  if (endMins === null) {
    return { valid: false, error: 'Scheduled end time is invalid.', lateMinutes: 0 };
  }
  if (actualMins === null) {
    return { valid: false, error: 'Actual started time is invalid.', lateMinutes: 0 };
  }
  if (endMins <= startMins) {
    return {
      valid: false,
      error: 'Scheduled end time must be later than scheduled start time.',
      lateMinutes: 0,
    };
  }

  const lateMinutes = actualMins > startMins ? actualMins - startMins : 0;
  if (lateMinutes > 720) {
    return {
      valid: false,
      error: 'Calculated late minutes exceed 12 hours. Please verify the entered times.',
      lateMinutes: 0,
    };
  }

  return { valid: true, lateMinutes };
}

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
