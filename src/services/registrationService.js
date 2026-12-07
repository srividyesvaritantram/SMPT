/**
 * Registration tracking service.
 *
 * The public site is a Vite front-end and the repository does not contain a
 * registration database. Registration enquiries are therefore persisted
 * locally in the browser (the available persistence layer) and, when a
 * backend is configured through VITE_API_BASE_URL, the same record is also
 * sent to `POST {VITE_API_BASE_URL}/registrations`.
 *
 * The local record is the immediate source of truth for the admin enquiry
 * list. A backend response must never be assumed: the WhatsApp message is
 * prepared first, and the visitor is always asked to press Send in WhatsApp.
 */

import { KSHIPRA_COURSE } from '../pages/Workshops/kshipraGanapatiCourseData.js';

export const REGISTRATIONS_STORAGE_KEY = 'smtp_registrations_v1';
export const REGISTRATIONS_UPDATED_EVENT = 'smtp:registrations-updated';

const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;

function safeParse(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function normalisePhone(value = '') {
  return String(value).replace(/\D/g, '');
}

function randomBlock() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function generateRegistrationReference(date = new Date()) {
  const stamp = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('');
  return `SMTP-KG1-${stamp}-${randomBlock()}`;
}

export function getRegistrations() {
  if (typeof window === 'undefined') return [];
  const raw = window.localStorage.getItem(REGISTRATIONS_STORAGE_KEY);
  const parsed = safeParse(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

function persistRegistrations(records) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(REGISTRATIONS_STORAGE_KEY, JSON.stringify(records));
  window.dispatchEvent(new CustomEvent(REGISTRATIONS_UPDATED_EVENT));
}

function notifyBackend(record) {
  const base = import.meta.env?.VITE_API_BASE_URL;
  if (!base) return;

  const endpoint = `${String(base).replace(/\/+$/, '')}/registrations`;
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
    keepalive: true,
  }).catch(() => {
    // The local registration record remains available. The visitor is not
    // shown an error because WhatsApp is the required delivery channel.
  });
}

/**
 * Save one registration and return it. Repeated clicks within a short window
 * for the same visitor + course return the existing reference instead of
 * creating a duplicate record.
 */
export function saveRegistration(details) {
  const now = new Date();
  const records = getRegistrations();
  const phone = normalisePhone(details.phone);
  const name = String(details.fullName || '').trim();
  const courseId = details.courseId || KSHIPRA_COURSE.id;

  const duplicate = records.find((record) => {
    const samePerson =
      record.courseId === courseId &&
      normalisePhone(record.phone) === phone &&
      String(record.fullName || '').trim().toLowerCase() === name.toLowerCase();
    if (!samePerson) return false;
    const submitted = new Date(record.submittedAt).getTime();
    return Number.isFinite(submitted) && now.getTime() - submitted < DUPLICATE_WINDOW_MS;
  });

  if (duplicate) {
    return { record: duplicate, duplicate: true };
  }

  const record = {
    id: `REG-${now.getTime()}-${randomBlock()}`,
    reference: generateRegistrationReference(now),
    fullName: name,
    phone,
    phoneDisplay: details.phone,
    email: String(details.email || '').trim(),
    city: String(details.city || '').trim(),
    courseId,
    courseName: details.courseName || KSHIPRA_COURSE.displayTitle,
    courseSubtitle: details.courseSubtitle || KSHIPRA_COURSE.subtitle,
    courseDuration: details.courseDuration || KSHIPRA_COURSE.duration,
    courseFee: details.courseFee ?? KSHIPRA_COURSE.fee,
    courseFeeDisplay: details.courseFeeDisplay || KSHIPRA_COURSE.feeDisplay,
    courseStartDate: details.courseStartDate || KSHIPRA_COURSE.startDate,
    status: 'Pending',
    submittedAt: now.toISOString(),
    source: 'website',
  };

  persistRegistrations([record, ...records]);
  notifyBackend(record);
  return { record, duplicate: false };
}

export function updateRegistrationStatus(reference, status) {
  const records = getRegistrations();
  const next = records.map((record) =>
    record.reference === reference ? { ...record, status, updatedAt: new Date().toISOString() } : record
  );
  persistRegistrations(next);
  return next;
}

export function clearRegistrations() {
  persistRegistrations([]);
}
