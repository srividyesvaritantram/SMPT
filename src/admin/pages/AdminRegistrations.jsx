import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../components/PageHeader.jsx';
import DataTable from '../components/DataTable.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import {
  REGISTRATIONS_UPDATED_EVENT,
  getAdminAddressProofUrl,
  getRegistrations,
  updateRegistrationStatus,
} from '../../services/registrationService.js';

const STATUS_FILTERS = ['All', 'Pending', 'Confirmed', 'Cancelled'];

function formatSubmitted(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function notifyUpdated(message) {
  toast(message, {
    icon: '📝',
    style: {
      background: '#3D0A1C',
      color: '#FFF0E8',
      border: '1px solid rgba(212,175,55,0.3)',
    },
  });
}

export default function AdminRegistrations() {
  const [registrations, setRegistrations] = useState(() => getRegistrations());
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');

  useEffect(() => {
    const refresh = () => setRegistrations(getRegistrations());
    window.addEventListener(REGISTRATIONS_UPDATED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(REGISTRATIONS_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const counts = useMemo(
    () => ({
      total: registrations.length,
      pending: registrations.filter((r) => r.status === 'Pending').length,
      confirmed: registrations.filter((r) => r.status === 'Confirmed').length,
    }),
    [registrations]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return registrations.filter((record) => {
      const matchesQuery =
        !needle ||
        [record.reference, record.fullName, record.phone, record.email, record.city, record.courseName]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle));
      const matchesStatus = status === 'All' || record.status === status;
      return matchesQuery && matchesStatus;
    });
  }, [registrations, query, status]);

  const setStatusFor = (record, nextStatus) => {
    updateRegistrationStatus(record.reference, nextStatus);
    setRegistrations(getRegistrations());
    notifyUpdated(`${record.fullName} marked as ${nextStatus}.`);
  };

  const downloadAddressProof = async (record) => {
    const url = getAdminAddressProofUrl(record.reference);
    if (!url) {
      toast.error('Secure document storage is not configured for this environment.');
      return;
    }

    let token = window.sessionStorage.getItem('smtp_admin_api_token') || '';
    if (!token) {
      token = window.prompt(
        'Enter the admin API token to download this private address proof. It is kept only for this browser session.'
      ) || '';
      if (!token) return;
      window.sessionStorage.setItem('smtp_admin_api_token', token);
    }

    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401 || response.status === 403) {
        window.sessionStorage.removeItem('smtp_admin_api_token');
        toast.error('The admin API token was rejected.');
        return;
      }

      if (!response.ok) {
        toast.error('The address proof could not be downloaded.');
        return;
      }

      const blob = await response.blob();
      const extension = String(record.addressProof?.originalName || '')
        .split('.')
        .pop()
        .replace(/[^a-z0-9]/gi, '')
        .toLowerCase();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `address-proof-${record.reference}${extension ? `.${extension}` : ''}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      toast.error('The address proof could not be downloaded.');
    }
  };

  const columns = [
    {
      key: 'reference',
      label: 'Reference / Name',
      render: (r) => (
        <div>
          <span className="admin-table__cell-strong">{r.fullName || 'Unnamed'}</span>
          <span className="admin-table__cell-sub">{r.reference}</span>
        </div>
      ),
    },
    {
      key: 'contact',
      label: 'Contact',
      render: (r) => (
        <div>
          <span className="admin-table__cell-strong">{r.phoneDisplay || r.phone || '—'}</span>
          <span className="admin-table__cell-sub">{r.email || 'No email provided'}</span>
        </div>
      ),
    },
    { key: 'city', label: 'City', render: (r) => r.city || '—' },
    {
      key: 'addressProof',
      label: 'Address Proof',
      render: (r) => (
        r.addressProof?.documentId ? (
          <div>
            <span className="admin-table__cell-strong">Submitted</span>
            <span className="admin-table__cell-sub">{r.addressProof.originalName}</span>
            <button
              type="button"
              className="admin-icon-btn"
              title="Download private address proof"
              onClick={() => downloadAddressProof(r)}
            >
              <Download />
            </button>
          </div>
        ) : '—'
      ),
    },
    {
      key: 'courseName',
      label: 'Course',
      render: (r) => (
        <div>
          <span className="admin-table__cell-strong">{r.courseName || '—'}</span>
          <span className="admin-table__cell-sub">{r.courseDuration || ''}</span>
        </div>
      ),
    },
    { key: 'submittedAt', label: 'Submitted', render: (r) => formatSubmitted(r.submittedAt) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: '',
      renderActions: (r) => (
        <>
          {r.status !== 'Confirmed' && (
            <button
              type="button"
              className="admin-icon-btn"
              title="Mark as confirmed"
              onClick={() => setStatusFor(r, 'Confirmed')}
            >
              <CheckCircle2 />
            </button>
          )}
          {r.status !== 'Cancelled' && (
            <button
              type="button"
              className="admin-icon-btn"
              title="Mark as cancelled"
              onClick={() => setStatusFor(r, 'Cancelled')}
            >
              <XCircle />
            </button>
          )}
          {r.phone && (
            <a
              className="admin-icon-btn"
              title="Open WhatsApp chat"
              href={`https://wa.me/${String(r.phone).replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle />
            </a>
          )}
          {r.status !== 'Pending' && (
            <button
              type="button"
              className="admin-icon-btn"
              title="Reset to pending"
              onClick={() => setStatusFor(r, 'Pending')}
            >
              <ExternalLink />
            </button>
          )}
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Enquiries"
        title="Workshop Registrations"
        subtitle="Registration enquiries submitted from the Kshipra Ganapati Level 1 course page."
        actions={
          <button
            type="button"
            className="admin-btn admin-btn--ghost"
            onClick={() => {
              setRegistrations(getRegistrations());
              notifyUpdated('Registration list refreshed.');
            }}
          >
            <RefreshCw /> Refresh
          </button>
        }
      />

      <div className="admin-grid-stats admin-grid-stats--3">
        <StatCard icon="users" label="Total Enquiries" value={counts.total} trend="All time" up tone="gold" />
        <StatCard icon="clock" label="Pending" value={counts.pending} trend="Awaiting review" up={false} tone="lotus" />
        <StatCard icon="check" label="Confirmed" value={counts.confirmed} trend="Ready to onboard" up />
      </div>

      <div className="admin-toolbar">
        <div className="admin-toolbar__search">
          <Search />
          <input
            type="text"
            placeholder="Search by name, reference, phone or email…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          className="admin-select"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          {STATUS_FILTERS.map((option) => (
            <option key={option} value={option}>
              {option === 'All' ? 'All Status' : option}
            </option>
          ))}
        </select>
        <div className="admin-toolbar__spacer" />
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {filtered.length} of {registrations.length} enquiries
        </span>
      </div>

      <div className="admin-card">
        <div className="admin-card__body" style={{ padding: 0 }}>
          <DataTable
            columns={columns}
            rows={filtered}
            emptyTitle="No registration enquiries yet"
            emptyText="Enquiries submitted through the Kshipra Ganapati Level 1 registration form will appear here."
          />
        </div>
      </div>
    </>
  );
}
