'use client';

import { useState, useEffect, useCallback } from 'react';
import Modal from '@/components/Modal';
import { toast } from '@/components/ToastContainer';
import UserForm from './UserForm';
import { Bank, ChannelPartner, ManagedUser } from './lead-types';

interface ChannelPartnersManagerProps {
  actorRole: 'admin' | 'user' | 'channel_partner';
  roleFilter?: 'user' | 'channel_partner' | 'sub_dsa';
}

export default function ChannelPartnersManager({
  actorRole,
  roleFilter,
}: ChannelPartnersManagerProps) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [allCps, setAllCps] = useState<ChannelPartner[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [fetching, setFetching] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);

  const triggerRefresh = useCallback(() => {
    setFetching(true);
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const listUrl = roleFilter
      ? `/api/users/channel-partners?role=${roleFilter}`
      : '/api/users/channel-partners';

    Promise.all([
      fetch(listUrl).then((r) => r.json()),
      fetch('/api/meta').then((r) => r.json()),
      actorRole === 'admin'
        ? fetch('/api/users/channel-partners?role=channel_partner').then((r) => r.json())
        : Promise.resolve([]),
    ])
      .then(([listData, metaData, cpsData]) => {
        if (cancelled) return;
        setUsers(Array.isArray(listData) ? listData : []);
        setBanks(metaData.banks ?? []);
        setAllCps(Array.isArray(cpsData) ? cpsData : []);
        setFetching(false);
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [actorRole, roleFilter, refreshKey]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await fetch(`/api/users/channel-partners/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({ error: 'Failed to delete.' }));
      toast(d.error ?? 'Failed to delete.', 'error');
      return;
    }
    toast('Account deleted.', 'success');
    setDeleteTarget(null);
    triggerRefresh();
  }

  const isUserView = roleFilter === 'user';
  const isSubDsaView = roleFilter === 'sub_dsa';
  const entityLabel =
    actorRole === 'channel_partner'
      ? 'User'
      : isUserView
        ? 'User'
        : isSubDsaView
          ? 'Sub-DSA'
          : 'Channel Partner';
  const addLabel = `+ Add ${entityLabel}`;

  return (
    <>
      <div className="table-toolbar">
        <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
          {users.length} {users.length === 1 ? 'record' : 'records'}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
          {addLabel}
        </button>
      </div>

      {/* Desktop Table */}
      <div className="table-wrapper desktop-only">
        {fetching ? (
          <div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton-row">
                <div className="skeleton-cell" style={{ width: '18%' }} />
                <div className="skeleton-cell" style={{ width: '22%' }} />
                <div className="skeleton-cell" style={{ width: '14%' }} />
                <div className="skeleton-cell" style={{ width: '14%' }} />
                <div className="skeleton-cell" style={{ width: '12%' }} />
              </div>
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="empty-state">
            <p>No {entityLabel.toLowerCase()}s found.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
              {addLabel}
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>PAN Card</th>
                {actorRole === 'admin' && isSubDsaView && <th>Parent Partner</th>}
                {isUserView ? <th>Assigned Partners</th> : <th>Leads</th>}
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="cell-primary">{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.mobile_no ?? '—'}</td>
                  <td><span className="badge badge-gray">{u.pan_card ?? '—'}</span></td>
                  {actorRole === 'admin' && isSubDsaView && (
                    <td>{u.parent_cp_name ?? '—'}</td>
                  )}
                  {isUserView ? (
                    <td>
                      <span className="badge badge-blue">
                        {u.assigned_cp_ids?.length ?? 0} assigned
                      </span>
                    </td>
                  ) : (
                    <td><span className="badge badge-blue">{u.lead_count}</span></td>
                  )}
                  <td>
                    {new Date(u.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td>
                    <div className="action-btns">
                      <button type="button" className="action-btn" title="Edit" onClick={() => setEditTarget(u)}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button type="button" className="action-btn danger" title="Delete" onClick={() => setDeleteTarget(u)}>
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
            <div className="skeleton-cell" style={{ width: '55%', marginBottom: 8 }} />
            <div className="skeleton-cell" style={{ width: '40%' }} />
          </div>
        ) : users.length === 0 ? (
          <div className="empty-state">
            <p>No records found.</p>
          </div>
        ) : (
          <div className="mobile-card-list">
            {users.map((u) => (
              <div key={u.id} className="mobile-card">
                <div className="mobile-card-top">
                  <div>
                    <div className="cell-primary">{u.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.mobile_no ?? u.email}</div>
                  </div>
                  <span className="badge badge-blue">
                    {isUserView ? `${u.assigned_cp_ids?.length ?? 0} CPs` : `${u.lead_count} leads`}
                  </span>
                </div>
                <div className="mobile-card-tags">
                  {actorRole === 'admin' && u.parent_cp_name && (
                    <span className="badge badge-purple">{u.parent_cp_name}</span>
                  )}
                  {u.pan_card && <span className="badge badge-gray">{u.pan_card}</span>}
                  {u.bank_name && <span className="badge badge-gray">{u.bank_name}</span>}
                </div>
                <div className="mobile-card-footer">
                  <span>{new Date(u.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                  <div className="action-btns">
                    <button type="button" className="action-btn" onClick={() => setEditTarget(u)}>Edit</button>
                    <button type="button" className="action-btn danger" onClick={() => setDeleteTarget(u)}>Del</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={`Add ${entityLabel}`} width={640}>
        <UserForm
          actorRole={actorRole}
          fixedRole={roleFilter ?? (actorRole === 'channel_partner' ? 'sub_dsa' : 'channel_partner')}
          banks={banks}
          allChannelPartners={allCps}
          onSuccess={triggerRefresh}
          onClose={() => setAddOpen(false)}
        />
      </Modal>

      <Modal open={Boolean(editTarget)} onClose={() => setEditTarget(null)} title={`Edit ${entityLabel}`} width={640}>
        {editTarget && (
          <UserForm
            initial={editTarget}
            actorRole={actorRole}
            fixedRole={
              editTarget.role_name === 'user'
                ? 'user'
                : editTarget.role_name === 'sub_dsa'
                  ? 'sub_dsa'
                  : 'channel_partner'
            }
            banks={banks}
            allChannelPartners={allCps}
            onSuccess={triggerRefresh}
            onClose={() => setEditTarget(null)}
          />
        )}
      </Modal>

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Confirm Delete" width={400}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.84375rem' }}>
          Delete <strong>{deleteTarget?.name}</strong>? Deletion fails if they have active or created leads.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteTarget(null)}>Cancel</button>
          <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </>
  );
}
