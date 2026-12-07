/**
 * Sri Mahavidyesvari — registration + address-proof API
 *
 * Dependency-free Node.js service (Node 20+). It exists because address
 * proofs must never be stored in the browser, in localStorage, in the public
 * `dist/` folder, or in the WhatsApp message.
 *
 * Security model
 *  • Address proofs are written to `server/.data/address-proofs/`, outside the
 *    public web root, with random opaque names and mode 0o600.
 *  • File type is verified from magic bytes as well as the filename/MIME type.
 *  • The 5 MB limit is enforced against the decoded bytes on the server.
 *  • Documents can only be downloaded from the admin endpoint with
 *    `Authorization: Bearer <ADMIN_API_TOKEN>`.
 *  • Uploaded documents are never returned by the public API and never appear
 *    in registration records or WhatsApp messages.
 *
 * Environment
 *  PORT                 default 8080
 *  ADMIN_API_TOKEN      required to use the admin endpoints
 *  ALLOWED_ORIGINS      comma-separated CORS origins
 *  DATA_DIR             default ./server/.data
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT) || 8080;
const ADMIN_TOKEN = String(process.env.ADMIN_API_TOKEN || '').trim();
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '.data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'address-proofs');
const DOCUMENTS_FILE = path.join(DATA_DIR, 'documents.json');
const REGISTRATIONS_FILE = path.join(DATA_DIR, 'registrations.json');

const MAX_FILE_BYTES = 5 * 1024 * 1024;
// Base64 inflates a 5 MB file to ~6.7 MB and JSON adds a little overhead. The
// body limit leaves room to decode an over-sized upload so the API can return
// the precise "5 MB or smaller" message instead of a generic 413.
const MAX_BODY_BYTES = 12 * 1024 * 1024;
const HARD_BODY_LIMIT = 20 * 1024 * 1024;
const COURSE_ID = 'kshipra-ganapati-level-1';
const REFERENCE_PATTERN = /^SMTP-KG1-\d{8}-[A-Z0-9]{4}$/;

const ALLOWED_ORIGINS = String(
  process.env.ALLOWED_ORIGINS ||
    'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const KINDS = {
  pdf: {
    extension: 'pdf',
    mimeTypes: ['application/pdf'],
  },
  jpeg: {
    extension: 'jpg',
    mimeTypes: ['image/jpeg', 'image/jpg'],
  },
  png: {
    extension: 'png',
    mimeTypes: ['image/png'],
  },
};

const EXTENSION_KIND = {
  pdf: 'pdf',
  jpg: 'jpeg',
  jpeg: 'jpeg',
  png: 'png',
};

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function httpError(status, message) {
  return new HttpError(status, message);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function sendEmpty(res, status) {
  res.writeHead(status, {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end();
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  if (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Delete-Token'
    );
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket.remoteAddress || 'unknown';
}

const rateBuckets = new Map();
function checkRateLimit(key, limit = 40, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.startedAt > windowMs) {
    rateBuckets.set(key, { startedAt: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > HARD_BODY_LIMIT) {
        req.destroy();
        reject(httpError(413, 'Request body is too large.'));
        return;
      }
      if (size > limit) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (tooLarge) {
        reject(httpError(413, 'Request body is too large.'));
        return;
      }
      resolve(Buffer.concat(chunks));
    });

    req.on('error', (error) => reject(error));
  });
}

async function readJsonBody(req) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw httpError(415, 'Content-Type must be application/json.');
  }

  const raw = await readBody(req);
  if (!raw.length) return {};

  try {
    const parsed = JSON.parse(raw.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed;
  } catch {
    throw httpError(400, 'Invalid JSON body.');
  }
}

function cleanDisplayName(name) {
  return String(name || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/]/g, '-')
    .trim()
    .slice(0, 200) || 'address-proof';
}

function fileExtension(name = '') {
  const parts = String(name).toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

function detectKind(buffer) {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'pdf';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'png';
  }
  return null;
}

function verifyFile({ filename, mimeType, buffer }) {
  const extension = fileExtension(filename);
  const kindByExtension = EXTENSION_KIND[extension];
  if (!kindByExtension) {
    throw httpError(400, 'Address proof must be a PDF, JPG, JPEG or PNG file.');
  }

  const kindByMagic = detectKind(buffer);
  if (!kindByMagic || kindByMagic !== kindByExtension) {
    throw httpError(
      400,
      'The uploaded file contents do not match a valid PDF, JPG, JPEG or PNG document.'
    );
  }

  if (mimeType) {
    const allowed = KINDS[kindByMagic].mimeTypes;
    if (!allowed.includes(String(mimeType).toLowerCase())) {
      throw httpError(400, 'Address proof must be a PDF, JPG, JPEG or PNG file.');
    }
  }

  return KINDS[kindByMagic].extension;
}

async function ensureStorage() {
  await fs.mkdir(UPLOAD_DIR, { recursive: true, mode: 0o700 });
}

async function readJsonFile(file, fallback) {
  try {
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJsonFile(file, value) {
  const temp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
  await fs.rename(temp, file);
}

/* Serialise mutations so concurrent uploads/registrations cannot overwrite
   each other's metadata. */
let storeChain = Promise.resolve();
function withStore(task) {
  const run = storeChain.then(task, task);
  storeChain = run.catch(() => {});
  return run;
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function isAuthorisedAdmin(req) {
  if (!ADMIN_TOKEN) return false;
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return token ? safeEqual(token, ADMIN_TOKEN) : false;
}

function requireAdmin(req) {
  if (!ADMIN_TOKEN) {
    throw httpError(
      503,
      'Admin document access is not configured. Set ADMIN_API_TOKEN on the API service.'
    );
  }
  if (!isAuthorisedAdmin(req)) {
    throw httpError(401, 'Authorised administrator access is required.');
  }
}

async function handleHealth(req, res) {
  sendJson(res, 200, {
    ok: true,
    service: 'smtp-registration-api',
    storage: 'private',
    adminAccessConfigured: Boolean(ADMIN_TOKEN),
  });
}

async function handleUpload(req, res) {
  if (!checkRateLimit(`upload:${clientIp(req)}`)) {
    throw httpError(429, 'Too many upload attempts. Please try again later.');
  }

  const body = await readJsonBody(req);
  const filename = cleanDisplayName(body.filename);
  const mimeType = String(body.mimeType || '').toLowerCase();
  const declaredSize = Number(body.size);
  const data = typeof body.data === 'string' ? body.data : '';

  if (!data) {
    throw httpError(400, 'The uploaded document is empty.');
  }

  if (Number.isFinite(declaredSize) && declaredSize > MAX_FILE_BYTES) {
    throw httpError(400, 'Address proof must be 5 MB or smaller.');
  }

  const base64 = data.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw httpError(400, 'The uploaded document is not valid base64 data.');
  }

  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) {
    throw httpError(400, 'The uploaded document is empty.');
  }
  if (buffer.length > MAX_FILE_BYTES) {
    throw httpError(400, 'Address proof must be 5 MB or smaller.');
  }

  const extension = verifyFile({ filename, mimeType, buffer });
  const documentId = crypto.randomUUID();
  const storedName = `${documentId}.${extension}`;
  const storedPath = path.join(UPLOAD_DIR, storedName);
  const uploadedAt = new Date().toISOString();
  const deleteToken = crypto.randomBytes(32).toString('hex');

  await ensureStorage();
  await fs.writeFile(storedPath, buffer, { mode: 0o600, flag: 'wx' });

  try {
    await withStore(async () => {
      const documents = await readJsonFile(DOCUMENTS_FILE, {});
      documents[documentId] = {
        documentId,
        originalName: filename,
        storedName,
        mimeType: mimeType || KINDS[extension === 'jpg' ? 'jpeg' : extension].mimeTypes[0],
        size: buffer.length,
        sha256: sha256(buffer),
        uploadedAt,
        usedByReference: null,
        usedAt: null,
        deleteTokenHash: sha256(deleteToken),
      };
      await writeJsonFile(DOCUMENTS_FILE, documents);
    });
  } catch (error) {
    await fs.rm(storedPath, { force: true });
    throw error;
  }

  sendJson(res, 201, {
    documentId,
    originalName: filename,
    mimeType: mimeType || KINDS[extension === 'jpg' ? 'jpeg' : extension].mimeTypes[0],
    size: buffer.length,
    uploadedAt,
    deleteToken,
  });
}

async function handleDeleteProof(req, res, documentId) {
  if (!checkRateLimit(`delete-proof:${clientIp(req)}`, 60)) {
    throw httpError(429, 'Too many requests. Please try again later.');
  }

  const body = await readJsonBody(req);
  const deleteToken = String(body.deleteToken || req.headers['x-delete-token'] || '');

  if (!deleteToken) {
    throw httpError(400, 'A delete token is required.');
  }

  await withStore(async () => {
    const documents = await readJsonFile(DOCUMENTS_FILE, {});
    const document = documents[documentId];
    if (!document) throw httpError(404, 'Document not found.');
    if (!safeEqual(sha256(deleteToken), document.deleteTokenHash)) {
      throw httpError(403, 'The delete token is invalid.');
    }
    if (document.usedByReference) {
      throw httpError(409, 'A submitted address proof cannot be removed.');
    }

    await fs.rm(path.join(UPLOAD_DIR, document.storedName), { force: true });
    delete documents[documentId];
    await writeJsonFile(DOCUMENTS_FILE, documents);
  });

  sendEmpty(res, 204);
}

function validateRegistration(body) {
  const fullName = String(body.fullName || '').trim();
  const phone = String(body.phone || '').replace(/\D/g, '');
  const email = String(body.email || '').trim();
  const city = String(body.city || '').trim();
  const reference = String(body.reference || '').trim();
  const documentId = String(body.addressProof?.documentId || '').trim();

  if (fullName.length < 2 || fullName.length > 120) {
    throw httpError(400, 'Please provide a valid full name.');
  }
  if (phone.length < 10 || phone.length > 15) {
    throw httpError(400, 'Please provide a valid WhatsApp number with 10 to 15 digits.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw httpError(400, 'Please provide a valid email address or leave it blank.');
  }
  if (city.length < 2 || city.length > 120) {
    throw httpError(400, 'Please provide a valid city or location.');
  }
  if (body.courseId !== COURSE_ID) {
    throw httpError(400, 'Unknown course.');
  }
  if (!REFERENCE_PATTERN.test(reference)) {
    throw httpError(400, 'Invalid registration reference.');
  }
  if (body.termsAccepted !== true) {
    throw httpError(400, 'The terms and conditions must be accepted.');
  }
  if (!documentId) {
    throw httpError(400, 'Address proof is required for registration verification.');
  }

  return { fullName, phone, email, city, reference, documentId };
}

async function handleRegistration(req, res) {
  if (!checkRateLimit(`registration:${clientIp(req)}`)) {
    throw httpError(429, 'Too many registration attempts. Please try again later.');
  }

  const body = await readJsonBody(req);
  const fields = validateRegistration(body);

  const saved = await withStore(async () => {
    const documents = await readJsonFile(DOCUMENTS_FILE, {});
    const registrations = await readJsonFile(REGISTRATIONS_FILE, []);

    const document = documents[fields.documentId];
    if (!document) {
      throw httpError(
        400,
        'The address proof upload could not be verified. Please upload the document again.'
      );
    }
    if (document.usedByReference) {
      throw httpError(
        409,
        'This address proof has already been used for another registration. Please upload it again.'
      );
    }
    if (registrations.some((entry) => entry.reference === fields.reference)) {
      throw httpError(409, 'This registration reference already exists.');
    }

    const record = {
      id: `REG-SRV-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      reference: fields.reference,
      fullName: fields.fullName,
      phone: fields.phone,
      phoneDisplay: String(body.phone || '').trim(),
      email: fields.email,
      city: fields.city,
      courseId: COURSE_ID,
      courseName: 'Kshipra Ganapati – Level 1',
      courseSubtitle: 'Japa Sadhana Vidhi & Stotra Parayana',
      courseDuration: '48 Days',
      courseFee: 5116,
      courseFeeDisplay: '₹5,116',
      courseStartDate: '23 December 2026',
      addressProof: {
        documentId: document.documentId,
        originalName: document.originalName,
        mimeType: document.mimeType,
        size: document.size,
        uploadedAt: document.uploadedAt,
        submitted: true,
      },
      termsAccepted: true,
      status: 'Pending',
      submittedAt: new Date().toISOString(),
      source: 'website',
    };

    document.usedByReference = fields.reference;
    document.usedAt = record.submittedAt;
    registrations.unshift(record);

    await writeJsonFile(DOCUMENTS_FILE, documents);
    await writeJsonFile(REGISTRATIONS_FILE, registrations);

    return record;
  });

  sendJson(res, 201, {
    reference: saved.reference,
    status: saved.status,
    submittedAt: saved.submittedAt,
  });
}

async function handleAdminList(req, res) {
  requireAdmin(req);
  const registrations = await readJsonFile(REGISTRATIONS_FILE, []);
  const safe = registrations.map((registration) => ({
    ...registration,
    addressProof: registration.addressProof
      ? {
          documentId: registration.addressProof.documentId,
          originalName: registration.addressProof.originalName,
          mimeType: registration.addressProof.mimeType,
          size: registration.addressProof.size,
          uploadedAt: registration.addressProof.uploadedAt,
          submitted: true,
        }
      : null,
  }));
  sendJson(res, 200, { registrations: safe });
}

async function handleAdminProofDownload(req, res, reference) {
  requireAdmin(req);

  const registrations = await readJsonFile(REGISTRATIONS_FILE, []);
  const registration = registrations.find((entry) => entry.reference === reference);
  if (!registration?.addressProof?.documentId) {
    throw httpError(404, 'No address proof is stored for this registration.');
  }

  const documents = await readJsonFile(DOCUMENTS_FILE, {});
  const document = documents[registration.addressProof.documentId];
  if (!document) {
    throw httpError(404, 'The stored address proof could not be found.');
  }

  let buffer;
  try {
    buffer = await fs.readFile(path.join(UPLOAD_DIR, document.storedName));
  } catch {
    throw httpError(404, 'The stored address proof could not be read.');
  }

  const extension = fileExtension(document.storedName) || 'bin';
  res.writeHead(200, {
    'Content-Type': document.mimeType,
    'Content-Length': buffer.length,
    'Content-Disposition': `attachment; filename="address-proof-${reference}.${extension}"`,
    'Cache-Control': 'no-store, private',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "sandbox; default-src 'none'",
  });
  res.end(buffer);
}

async function router(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  if (req.method === 'OPTIONS') {
    sendEmpty(res, 204);
    return;
  }

  if (pathname === '/api/health' && req.method === 'GET') {
    await handleHealth(req, res);
    return;
  }

  if (pathname === '/api/registrations/address-proof' && req.method === 'POST') {
    await handleUpload(req, res);
    return;
  }

  const deleteMatch = pathname.match(/^\/api\/registrations\/address-proof\/([^/]+)$/);
  if (deleteMatch && req.method === 'DELETE') {
    await handleDeleteProof(req, res, decodeURIComponent(deleteMatch[1]));
    return;
  }

  if (pathname === '/api/registrations' && req.method === 'POST') {
    await handleRegistration(req, res);
    return;
  }

  if (pathname === '/api/admin/registrations' && req.method === 'GET') {
    await handleAdminList(req, res);
    return;
  }

  const downloadMatch = pathname.match(
    /^\/api\/admin\/registrations\/([^/]+)\/address-proof$/
  );
  if (downloadMatch && req.method === 'GET') {
    await handleAdminProofDownload(req, res, decodeURIComponent(downloadMatch[1]));
    return;
  }

  throw httpError(404, 'Not found.');
}

const server = http.createServer(async (req, res) => {
  applyCors(req, res);

  try {
    await router(req, res);
  } catch (error) {
    if (res.headersSent) {
      res.end();
      return;
    }

    if (error instanceof HttpError) {
      sendJson(res, error.status, { error: error.message });
      return;
    }

    console.error('[smtp-api] Unhandled error:', error);
    sendJson(res, 500, { error: 'The server could not complete the request.' });
  }
});

await ensureStorage();

server.listen(PORT, () => {
  console.log(`[smtp-api] Listening on http://localhost:${PORT}`);
  console.log(`[smtp-api] Private storage: ${UPLOAD_DIR}`);
  console.log(
    `[smtp-api] Admin document access: ${ADMIN_TOKEN ? 'enabled' : 'DISABLED (set ADMIN_API_TOKEN)'}`
  );
});

function shutdown(signal) {
  console.log(`[smtp-api] ${signal} received, closing server.`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
