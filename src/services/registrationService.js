/**
 * Registration + secure address-proof service.
 *
 * Registration enquiries are stored locally for the admin enquiry list and,
 * when the API is configured, sent to the backend in `server/`. Address proofs
 * are never kept in localStorage: they are uploaded to the backend, written to
 * private storage outside the public web root, and can only be retrieved by an
 * authorised administrator.
 *
 * Production requires `VITE_API_BASE_URL` to point at the API service. In local
 * development the Vite proxy forwards `/api` to `http://localhost:8080`.
 */

import { KSHIPRA_COURSE } from '../pages/Workshops/kshipraGanapatiCourseData.js';

export const REGISTRATIONS_STORAGE_KEY = 'smtp_registrations_v1';
export const REGISTRATIONS_UPDATED_EVENT = 'smtp:registrations-updated';

export const ADDRESS_PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const ADDRESS_PROOF_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
export const ADDRESS_PROOF_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
export const ADDRESS_PROOF_ACCEPT =
  '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;

export class AddressProofUploadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AddressProofUploadError';
    this.code = 'ADDRESS_PROOF';
  }
}

export class RegistrationSubmitError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RegistrationSubmitError';
    this.code = 'REGISTRATION';
  }
}

function safeParse(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function safeJson(response) {
  return response.json().catch(() => null);
}

/**
 * Absolute API base URL, or `''` when production has not configured one.
 * The development fallback uses the Vite proxy (`/api` → localhost:8080).
 */
export function getApiBase() {
  const configured = String(import.meta.env?.VITE_API_BASE_URL || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (import.meta.env?.DEV) return '/api';
  return '';
}

export function isAddressProofStorageConfigured() {
  return Boolean(getApiBase());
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

function findDuplicate(details) {
  const now = Date.now();
  const phone = normalisePhone(details.phone);
  const name = String(details.fullName || '').trim().toLowerCase();

  return getRegistrations().find((record) => {
    const samePerson =
      record.courseId === (details.courseId || KSHIPRA_COURSE.id) &&
      normalisePhone(record.phone) === phone &&
      String(record.fullName || '').trim().toLowerCase() === name;
    if (!samePerson) return false;
    const submitted = new Date(record.submittedAt).getTime();
    return Number.isFinite(submitted) && now - submitted < DUPLICATE_WINDOW_MS;
  });
}

function fileExtension(name = '') {
  const parts = String(name).toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

/**
 * Frontend validation for the selected address proof.
 * Returns an error message, or `null` when the file is acceptable.
 */
export function validateAddressProofFile(file) {
  if (!file) return 'Please upload a valid address proof document.';

  const extension = fileExtension(file.name);
  if (!ADDRESS_PROOF_EXTENSIONS.includes(extension)) {
    return 'Address proof must be a PDF, JPG, JPEG or PNG file.';
  }

  if (file.type && !ADDRESS_PROOF_MIME_TYPES.includes(String(file.type).toLowerCase())) {
    return 'Address proof must be a PDF, JPG, JPEG or PNG file.';
  }

  if (!file.size) return 'The selected address proof file is empty.';

  if (file.size > ADDRESS_PROOF_MAX_BYTES) {
    return 'Address proof must be 5 MB or smaller.';
  }

  return null;
}

export function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new AddressProofUploadError(
      'The selected file could not be read. Please choose it again.'
    ));
    reader.readAsDataURL(file);
  });
}

function fetchWithTimeout(url, options, timeoutMs = 60000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => {
    window.clearTimeout(timer);
  });
}

/**
 * Upload one address proof to private backend storage.
 * Resolves with `{ documentId, originalName, mimeType, size, uploadedAt, deleteToken }`.
 */
export async function uploadAddressProof(file) {
  const validationError = validateAddressProofFile(file);
  if (validationError) throw new AddressProofUploadError(validationError);

  const base = getApiBase();
  if (!base) {
    throw new AddressProofUploadError(
      'Secure address-proof storage is not configured. Registration cannot be completed until the Peetham enables the secure document service.'
    );
  }

  let data;
  try {
    data = await readFileAsBase64(file);
  } catch (error) {
    throw error instanceof AddressProofUploadError
      ? error
      : new AddressProofUploadError('The selected file could not be read. Please choose it again.');
  }

  let response;
  try {
    response = await fetchWithTimeout(`${base}/registrations/address-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        data,
      }),
    });
  } catch {
    throw new AddressProofUploadError(
      'Could not reach the secure document service. Please check your connection and try again.'
    );
  }

  const payload = await safeJson(response);
  if (!response.ok) {
    throw new AddressProofUploadError(
      payload?.error || 'The address proof could not be uploaded securely. Please try again.'
    );
  }

  if (!payload?.documentId) {
    throw new AddressProofUploadError(
      'The secure document service did not confirm the upload. Please try again.'
    );
  }

  return {
    documentId: payload.documentId,
    originalName: payload.originalName || file.name,
    mimeType: payload.mimeType || file.type,
    size: payload.size ?? file.size,
    uploadedAt: payload.uploadedAt || new Date().toISOString(),
    deleteToken: payload.deleteToken,
  };
}

async function discardAddressProof(proof) {
  const base = getApiBase();
  if (!base || !proof?.documentId || !proof?.deleteToken) return;
  try {
    await fetch(`${base}/registrations/address-proof/${encodeURIComponent(proof.documentId)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deleteToken: proof.deleteToken }),
      keepalive: true,
    });
  } catch {
    // Best-effort cleanup only. The document remains private either way.
  }
}

/**
 * Save one registration after its address proof has been uploaded.
 * The backend must accept the record when an API is configured; a failed
 * registration never opens WhatsApp and never creates a local record.
 */
export async function submitRegistration(details, proof) {
  if (!proof?.documentId) {
    throw new AddressProofUploadError(
      'Address proof is required for registration verification.'
    );
  }

  const duplicate = findDuplicate(details);
  if (duplicate) {
    await discardAddressProof(proof);
    return { record: duplicate, duplicate: true };
  }

  const base = getApiBase();
  if (!base) {
    throw new AddressProofUploadError(
      'Secure address-proof storage is not configured. Registration cannot be completed until the Peetham enables the secure document service.'
    );
  }

  const now = new Date();
  const phone = normalisePhone(details.phone);
  const record = {
    id: `REG-${now.getTime()}-${randomBlock()}`,
    reference: details.reference || generateRegistrationReference(now),
    fullName: String(details.fullName || '').trim(),
    phone,
    phoneDisplay: details.phone,
    email: String(details.email || '').trim(),
    city: String(details.city || '').trim(),
    courseId: details.courseId || KSHIPRA_COURSE.id,
    courseName: details.courseName || KSHIPRA_COURSE.displayTitle,
    courseSubtitle: details.courseSubtitle || KSHIPRA_COURSE.subtitle,
    courseDuration: details.courseDuration || KSHIPRA_COURSE.duration,
    courseFee: details.courseFee ?? KSHIPRA_COURSE.fee,
    courseFeeDisplay: details.courseFeeDisplay || KSHIPRA_COURSE.feeDisplay,
    courseStartDate: details.courseStartDate || KSHIPRA_COURSE.startDate,
    addressProof: {
      documentId: proof.documentId,
      originalName: proof.originalName,
      mimeType: proof.mimeType,
      size: proof.size,
      uploadedAt: proof.uploadedAt,
      submitted: true,
    },
    termsAccepted: true,
    status: 'Pending',
    submittedAt: now.toISOString(),
    source: 'website',
  };

  let response;
  try {
    response = await fetchWithTimeout(`${base}/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
  } catch {
    await discardAddressProof(proof);
    throw new RegistrationSubmitError(
      'The registration could not be submitted because the secure service could not be reached. Please try again.'
    );
  }

  const payload = await safeJson(response);
  if (!response.ok) {
    await discardAddressProof(proof);
    throw new RegistrationSubmitError(
      payload?.error || 'The registration could not be saved. Please try again.'
    );
  }

  if (payload?.reference) record.reference = payload.reference;

  persistRegistrations([record, ...getRegistrations()]);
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

export function getAdminAddressProofUrl(reference) {
  const base = getApiBase();
  if (!base || !reference) return '';
  return `${base}/admin/registrations/${encodeURIComponent(reference)}/address-proof`;
}
