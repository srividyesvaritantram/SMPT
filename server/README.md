# Registration & Address-Proof API

Dependency-free Node.js service for the Kshipra Ganapati Level 1 registration
form. It stores address proofs **outside the public website folder** and only
serves them to an authorised administrator.

> The public Vite site must know where this service lives. Set
> `VITE_API_BASE_URL` to its `/api` base (for example
> `https://api.example.com/api`) when building the frontend.

## Run locally

```bash
# terminal 1 — API on http://localhost:8080
set ADMIN_API_TOKEN=change-this-in-production
npm run server

# terminal 2 — frontend on http://localhost:5173
npm run dev
```

In development the frontend automatically calls `/api`, and Vite proxies that
to `http://localhost:8080`. No `.env.local` is required for local testing.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | Listen port |
| `ADMIN_API_TOKEN` | _(empty)_ | Bearer token required by admin endpoints. If unset, admin document access is disabled. |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:4173,...` | Comma-separated CORS allowlist for the frontend origin |
| `DATA_DIR` | `server/.data` | Private storage directory. It must not be inside `dist/`, `public/`, or the web root. |

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | – | Service status |
| `POST` | `/api/registrations/address-proof` | – | Upload one address proof (`application/json`, base64 payload) |
| `DELETE` | `/api/registrations/address-proof/:documentId` | delete token | Remove an unsubmitted upload |
| `POST` | `/api/registrations` | – | Save a registration that references an uploaded document |
| `GET` | `/api/admin/registrations` | Bearer token | List registrations and address-proof metadata |
| `GET` | `/api/admin/registrations/:reference/address-proof` | Bearer token | Download the private address proof |

### Upload contract

The frontend sends JSON so no multipart dependency is needed:

```json
{
  "filename": "address-proof.pdf",
  "mimeType": "application/pdf",
  "size": 42311,
  "data": "<base64 without the data: prefix>"
}
```

The response contains `documentId`, `originalName`, `mimeType`, `size`,
`uploadedAt`, and a one-time `deleteToken`. The `documentId` is the only
reference stored in the registration record; the document bytes never go to
the browser again through the public API.

The backend validates:

- allowed extension and MIME type (PDF, JPG, JPEG, PNG),
- the real file signature (`%PDF-`, JPEG or PNG magic bytes),
- a maximum of **5 MB** against the decoded bytes,
- base64 syntax and non-empty contents,
- rate limits per client IP.

### Private storage layout

```text
server/.data/
  address-proofs/<uuid>.<ext>   # mode 0o600, never under public_html/dist
  documents.json                # metadata + SHA-256 + delete-token hash
  registrations.json            # registrations, including document IDs
```

`server/.data/` is gitignored. Back it up and keep it outside any directory
served by Nginx/Apache. On shared hosting, point `DATA_DIR` at a private path
above `public_html` and restrict filesystem permissions.

### Admin download

```bash
curl -H "Authorization: Bearer $ADMIN_API_TOKEN" \
  https://api.example.com/api/admin/registrations/SMTP-KG1-20261207-ABCD/address-proof \
  --output address-proof.pdf
```

Requests without the bearer token receive `401`; if `ADMIN_API_TOKEN` is not
configured, admin endpoints return `503` rather than exposing documents.

## Behaviour when storage is not configured

If the frontend is built without `VITE_API_BASE_URL`, or the API is unreachable,
the registration form blocks submission and shows a clear error. It does not
save a local record, does not open WhatsApp, and does not claim the address
proof was uploaded.
