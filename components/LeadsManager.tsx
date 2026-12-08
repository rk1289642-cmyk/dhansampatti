'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Modal from '@/components/Modal';
import { toast } from '@/components/ToastContainer';
import StatusBadge from './StatusBadge';
import LeadForm from './LeadForm';
import { Bank, ChannelPartner, Lead, LeadStatus, LoanType, UserRole } from './lead-types';

interface LeadsManagerProps {
  role: UserRole;
  scope?: 'all' | 'mine';
  scheduledOnly?: boolean;
}

export default function LeadsManager({
  role,
  scope = 'all',
  scheduledOnly = false,
}: LeadsManagerProps) {
  const router = useRouter();
  const base =
    role === 'admin'
      ? '/dashboard/admin'
      : role === 'user'
        ? '/dashboard/user'
        : role === 'sub_dsa'
          ? '/dashboard/sub-dsa'
          : '/dashboard/cp';
  const showCpFilter = role === 'admin' || role === 'user' || role === 'sub_dsa';

  const [loanTypes, setLoanTypes] = useState<LoanType[]>([]);
  const [statuses, setStatuses] = useState<LeadStatus[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [channelPartners, setChannelPartners] = useState<ChannelPartner[]>([]);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [pagination, setPagination] = useState<{ total: number; page: number; per_page: number; total_pages: number } | null>(null);
  const [fetching, setFetching] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilt, setStatusFilt] = useState('');
  const [loanFilt, setLoanFilt] = useState('');
  const [cpFilt, setCpFilt] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [editLead, setEditLead] = useState<Lead | null>(null);
  const [deleteLead, setDeleteLead] = useState<Lead | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/meta').then((r) => r.json()),
      showCpFilter
        ? fetch('/api/users/channel-partners?role=channel_partner').then((r) => r.json())
        : Promise.resolve([]),
    ]).then(([meta, cps]) => {
      setLoanTypes(meta.loanTypes ?? []);
      setStatuses(meta.leadStatuses ?? []);
      setBanks(meta.banks ?? []);
      setChannelPartners(Array.isArray(cps) ? cps : []);
    }).catch(console.error);
  }, [showCpFilter]);

  const [refreshKey, setRefreshKey] = useState(0);

  const buildQueryParams = useCallback(
    (includePagination: boolean, pg = page) => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilt) params.set('status_id', statusFilt);
      if (loanFilt) params.set('loan_type_id', loanFilt);
      if (showCpFilter && cpFilt) params.set('cp_id', cpFilt);
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);
      if (scope === 'mine') params.set('scope', 'mine');
      if (scheduledOnly) params.set('scheduled', 'true');
      if (includePagination) {
        params.set('page', String(pg));
        params.set('per_page', '20');
      }
      return params;
    },
    [search, statusFilt, loanFilt, cpFilt, dateFrom, dateTo, scope, scheduledOnly, showCpFilter, page]
  );

  const reloadLeads = useCallback((targetPage?: number) => {
    setFetching(true);
    if (typeof targetPage === 'number') setPage(targetPage);
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = buildQueryParams(true, page);
    fetch(`/api/leads?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setLeads(data.leads ?? []);
        setPagination(data.pagination ?? null);
        setFetching(false);
      })
      .catch(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [buildQueryParams, page, refreshKey]);

  async function handleExportExcel() {
    setExporting(true);
    try {
      const params = buildQueryParams(false);
      const res = await fetch(`/api/leads/export?${params}`);
      if (!res.ok) {
        toast('Failed to export leads.', 'error');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dhansampatti-leads-${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('Excel downloaded.', 'success');
    } catch {
      toast('Failed to export leads.', 'error');
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    if (!deleteLead) return;
    setDeleting(true);
    const res = await fetch(`/api/leads/${deleteLead.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({ error: 'Failed to delete lead.' }));
      toast(d.error ?? 'Failed to delete lead.', 'error');
      return;
    }
    toast('Lead deleted.', 'success');
    setDeleteLead(null);
    reloadLeads();
  }

  const hasFilters = Boolean(search || statusFilt || loanFilt || cpFilt || dateFrom || dateTo);

  function clearFilters() {
    setFetching(true);
    setSearch('');
    setStatusFilt('');
    setLoanFilt('');
    setCpFilt('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  return (
    <>
      <div className="table-toolbar table-toolbar-stacked">
        <div className="toolbar-row">
          <div className="toolbar-controls">
            <div className="filter-group">
              <label htmlFor="leads-search">Search</label>
              <div className="toolbar-search">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  id="leads-search"
                  type="text"
                  className="filter-input"
                  placeholder="Name or phone..."
                  maxLength={100}
                  value={search}
                  onChange={(e) => { setFetching(true); setPage(1); setSearch(e.target.value); }}
                />
              </div>
            </div>

            <div className="filter-group">
              <label htmlFor="filt-status">Status</label>
              <select id="filt-status" className="filter-select" value={statusFilt} onChange={(e) => { setFetching(true); setPage(1); setStatusFilt(e.target.value); }}>
                <option value="">All Statuses</option>
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>{s.lead_status}</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label htmlFor="filt-loan">Loan Type</label>
              <select id="filt-loan" className="filter-select" value={loanFilt} onChange={(e) => { setFetching(true); setPage(1); setLoanFilt(e.target.value); }}>
                <option value="">All Types</option>
                {loanTypes.map((lt) => (
                  <option key={lt.id} value={lt.id}>{lt.loan_type}</option>
                ))}
              </select>
            </div>

            {showCpFilter && (
              <div className="filter-group">
                <label htmlFor="filt-cp">Partner</label>
                <select id="filt-cp" className="filter-select" value={cpFilt} onChange={(e) => { setFetching(true); setPage(1); setCpFilt(e.target.value); }}>
                  <option value="">All Partners</option>
                  <option value="self">Self (Direct)</option>
                  {channelPartners.map((cp) => (
                    <option key={cp.id} value={cp.id}>{cp.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="toolbar-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleExportExcel}
              disabled={exporting}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              {exporting ? 'Exporting...' : 'Download Excel'}
            </button>

            <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
              + Add Lead
            </button>
          </div>
        </div>

        <div className="toolbar-row-secondary">
          <div className="filter-group">
            <label htmlFor="filt-from">Created From</label>
            <input id="filt-from" type="date" className="filter-input" value={dateFrom} onChange={(e) => { setFetching(true); setPage(1); setDateFrom(e.target.value); }} />
          </div>

          <div className="filter-group">
            <label htmlFor="filt-to">Created To</label>
            <input id="filt-to" type="date" className="filter-input" value={dateTo} onChange={(e) => { setFetching(true); setPage(1); setDateTo(e.target.value); }} />
          </div>

          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Desktop Table */}
      <div className="table-wrapper desktop-only">
        {fetching ? (
          <div>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton-row">
                <div className="skeleton-cell" style={{ width: '20%' }} />
                <div className="skeleton-cell" style={{ width: '15%' }} />
                <div className="skeleton-cell" style={{ width: '15%' }} />
                <div className="skeleton-cell" style={{ width: '15%' }} />
                <div className="skeleton-cell" style={{ width: '15%' }} />
              </div>
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="empty-state">
            <p>No leads matched your filters.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
              Add Lead
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Loan Type</th>
                <th>Loan No.</th>
                {showCpFilter && <th>Channel Partner</th>}
                {scheduledOnly && <th>Scheduled</th>}
                <th>Created</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr
                  key={l.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => router.push(`${base}/leads/${l.id}`)}
                >
                  <td className="cell-primary">
                    <Link href={`${base}/leads/${l.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
                      {l.full_name}
                    </Link>
                  </td>
                  <td>{l.phone}</td>
                  <td>{l.loan_type}</td>
                  <td>{l.loan_number ?? '—'}</td>
                  {showCpFilter && (
                    <td>
                      {l.cp_name ? (
                        l.cp_name
                      ) : (
                        <span className="badge badge-gray">Self</span>
                      )}
                    </td>
                  )}
                  {scheduledOnly && (
                    <td>
                      {l.scheduled_at
                        ? new Date(l.scheduled_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
                        : '—'}
                    </td>
                  )}
                  <td>
                    {new Date(l.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td>
                    <StatusBadge status={l.lead_status} />
                  </td>
                  <td>
                    <div className="action-btns">
                      <button
                        type="button"
                        className="action-btn"
                        title="Edit lead"
                        onClick={(e) => { e.stopPropagation(); setEditLead(l); }}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="action-btn danger"
                        title="Delete lead"
                        onClick={(e) => { e.stopPropagation(); setDeleteLead(l); }}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Mobile Cards */}
      <div className="mobile-only">
        {fetching ? (
          <div style={{ padding: 14 }}>
            <div className="skeleton-cell" style={{ width: '60%', marginBottom: 8 }} />
            <div className="skeleton-cell" style={{ width: '40%' }} />
          </div>
        ) : leads.length === 0 ? (
          <div className="empty-state">
            <p>No leads matched your filters.</p>
          </div>
        ) : (
          <div className="mobile-card-list">
            {leads.map((l) => (
              <div
                key={l.id}
                className="mobile-card"
                onClick={() => router.push(`${base}/leads/${l.id}`)}
              >
                <div className="mobile-card-top">
                  <div>
                    <div className="cell-primary">{l.full_name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{l.phone}</div>
                  </div>
                  <StatusBadge status={l.lead_status} />
                </div>
                <div className="mobile-card-tags">
                  <span className="badge badge-blue">{l.loan_type}</span>
                  {l.loan_number && <span className="badge badge-gray">#{l.loan_number}</span>}
                  {showCpFilter && <span className="badge badge-gray">{l.cp_name ?? 'Self'}</span>}
                </div>
                <div className="mobile-card-footer">
                  <span>
                    {new Date(l.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                  <div className="action-btns">
                    <button type="button" className="action-btn" onClick={(e) => { e.stopPropagation(); setEditLead(l); }}>Edit</button>
                    <button type="button" className="action-btn danger" onClick={(e) => { e.stopPropagation(); setDeleteLead(l); }}>Del</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {pagination && pagination.total_pages > 1 && (
        <div className="pagination">
          <span>
            Showing {(pagination.page - 1) * pagination.per_page + 1}–{Math.min(pagination.page * pagination.per_page, pagination.total)} of {pagination.total}
          </span>
          <div className="pagination-btns">
            <button type="button" className="btn btn-ghost btn-sm" disabled={pagination.page <= 1} onClick={() => { setFetching(true); setPage((p) => p - 1); }}>
              Prev
            </button>
            <span>{pagination.page} / {pagination.total_pages}</span>
            <button type="button" className="btn btn-ghost btn-sm" disabled={pagination.page >= pagination.total_pages} onClick={() => { setFetching(true); setPage((p) => p + 1); }}>
              Next
            </button>
          </div>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Lead">
        <LeadForm
          role={role}
          loanTypes={loanTypes}
          statuses={statuses}
          banks={banks}
          channelPartners={channelPartners}
          onSuccess={() => reloadLeads(1)}
          onClose={() => setAddOpen(false)}
        />
      </Modal>

      <Modal open={Boolean(editLead)} onClose={() => setEditLead(null)} title="Edit Lead">
        {editLead && (
          <LeadForm
            initial={editLead}
            role={role}
            loanTypes={loanTypes}
            statuses={statuses}
            banks={banks}
            channelPartners={channelPartners}
            onSuccess={() => reloadLeads()}
            onClose={() => setEditLead(null)}
          />
        )}
      </Modal>

      <Modal open={Boolean(deleteLead)} onClose={() => setDeleteLead(null)} title="Delete Lead" width={400}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.84375rem' }}>
          Delete lead for <strong>{deleteLead?.full_name}</strong>? This action cannot be undone.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteLead(null)}>Cancel</button>
          <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </>
  );
}
