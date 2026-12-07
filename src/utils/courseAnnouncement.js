import { KSHIPRA_COURSE } from '../pages/Workshops/kshipraGanapatiCourseData.js';

/**
 * Local (not UTC) calendar date as `YYYY-MM-DD`.
 *
 * Using the visitor's local date prevents the announcement from disappearing
 * early for visitors east of UTC, or lingering after the start date for
 * visitors west of UTC.
 */
export function toLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * The announcement is visible through 22 December 2026 and stops appearing on
 * the course commencement date, 23 December 2026 (local time).
 */
export function isCourseAnnouncementExpired(
  now = new Date(),
  commencementDate = KSHIPRA_COURSE.startDateISO
) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(commencementDate))) return false;
  return toLocalDateKey(now) >= commencementDate;
}
