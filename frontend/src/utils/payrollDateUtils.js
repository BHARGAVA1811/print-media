/**
 * Local-Calendar Date Utilities for Payroll, Attendance, Leave & Holiday Calendars.
 * Strictly avoids UTC ISO slicing shifts (`toISOString().slice(0,10)`) that move calendar dates across timezones.
 */

export function getPayrollTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatPayrollISODate(date) {
  if (!date || Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parsePayrollISODate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function getDaysInMonth(year, month1Based) {
  const y = Number(year);
  const m = Number(month1Based);
  if (!y || m < 1 || m > 12) return 30;
  return new Date(y, m, 0).getDate();
}

export function buildMonthDateList(year, month1Based) {
  const totalDays = getDaysInMonth(year, month1Based);
  const yStr = String(year);
  const mStr = String(month1Based).padStart(2, '0');
  const days = [];
  for (let day = 1; day <= totalDays; day += 1) {
    const dStr = String(day).padStart(2, '0');
    const iso = `${yStr}-${mStr}-${dStr}`;
    const dt = new Date(Number(year), Number(month1Based) - 1, day);
    days.push({
      day,
      iso,
      dayOfWeek: dt.getDay(), // 0 = Sun, 6 = Sat
      weekdayShort: dt.toLocaleString('en-IN', { weekday: 'short' }),
    });
  }
  return days;
}

export function enumerateDateRangeISO(fromISO, toISO) {
  const start = parsePayrollISODate(fromISO);
  const end = parsePayrollISODate(toISO);
  if (!start || !end || start > end) return [];
  const dates = [];
  const cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 370) {
    dates.push(formatPayrollISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export function datesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return false;
  return startA <= endB && startB <= endA;
}

export function getDayOfWeek(iso) {
  const dt = parsePayrollISODate(iso);
  return dt ? dt.getDay() : null;
}

export function isWeeklyOffDate(iso, weeklyOffDays = [0]) {
  const dow = getDayOfWeek(iso);
  if (dow === null) return false;
  return (weeklyOffDays || [0]).includes(dow);
}

/**
 * Checks whether an employee was employed and active on `dateISO`.
 * Evaluates joiningDate, employmentEndDate, and status.
 */
export function isEmployeeActiveOnDate(emp, dateISO) {
  if (!emp) return false;
  const endDate = emp.employmentEndDate || emp.exitDate || '';
  if (emp.status === 'Inactive' && !endDate) return false;
  if (dateISO && emp.joiningDate && dateISO < emp.joiningDate) return false;
  if (dateISO && endDate && dateISO > endDate) return false;
  return true;
}

export function isEmployeeEligibleInMonth(emp, year, month1Based) {
  if (!emp) return false;
  const totalDays = getDaysInMonth(year, month1Based);
  const monthStart = `${year}-${String(month1Based).padStart(2, '0')}-01`;
  const monthEnd = `${year}-${String(month1Based).padStart(2, '0')}-${String(totalDays).padStart(2, '0')}`;
  const endDate = emp.employmentEndDate || emp.exitDate || '';
  if (emp.status === 'Inactive' && !endDate) return false;
  if (emp.joiningDate && emp.joiningDate > monthEnd) return false;
  if (endDate && endDate < monthStart) return false;
  return true;
}

export function getMonthPeriodBounds(year, month1Based) {
  const totalDays = getDaysInMonth(year, month1Based);
  const ym = `${year}-${String(month1Based).padStart(2, '0')}`;
  return {
    startDate: `${ym}-01`,
    endDate: `${ym}-${String(totalDays).padStart(2, '0')}`,
    totalDays,
    label: new Date(Number(year), Number(month1Based) - 1, 1).toLocaleString('en-IN', {
      month: 'long',
      year: 'numeric',
    }),
  };
}
