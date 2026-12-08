'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Modal from '@/components/Modal';
import { toast } from '@/components/ToastContainer';
import StatusBadge from '@/components/StatusBadge';
import BackButton from '@/components/BackButton';
import LeadForm from '@/components/LeadForm';
import UserAvatar from '@/components/UserAvatar';
import { FIELD_LIMITS } from '@/lib/limits';
import { Bank, ChannelPartner, Lead, LeadCommentItem, LeadStatus, LoanType, UserRole } from '@/components/lead-types';

interface LeadDetailsProps {
  role: UserRole;
  leadId: string;
}

export default function LeadDetails({ role, leadId }: LeadDetailsProps) {
  const router = useRouter();
  const base =
    role === 'admin'
      ? '/dashboard/admin'
      : role === 'user'
        ? '/dashboard/user'
        : role === 'sub_dsa'
          ? '/dashboard/sub-dsa'
          : '/dashboard/cp';
  const backLink = `${base}/leads`;
  const canAssign = role === 'admin' || role === 'user' || role === 'sub_dsa';

  const [lead, setLead] = useState<Lead | null>(null);
  const [comments, setComments] = useState<LeadCommentItem[]>([]);
  const [loanTypes, setLoanTypes] = useState<LoanType[]>([]);
  const [statuses, setStatuses] = useState<LeadStatus[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [channelPartners, setChannelPartners] = useState<ChannelPartner[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [commentText, setCommentText] = useState('');
  const [timelineStatusId, setTimelineStatusId] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [metaRes, leadRes, commentsRes, cpRes] = await Promise.all([
          fetch('/api/meta').then((r) => r.json()),
          fetch(`/api/leads/${leadId}`).then((r) => r.json()),
          fetch(`/api/leads/${leadId}/comments`).then((r) => r.json()),
          canAssign ? fetch('/api/users/channel-partners?role=channel_partner').then((r) => r.json()) : Promise.resolve([]),
        ]);

        if (leadRes.error) {
          setError(leadRes.error);
        } else {
          setLead(leadRes);
          setTimelineStatusId(String(leadRes.status_id));
        }

        if (commentsRes.comments) {
          setComments(commentsRes.comments);
        }

        setLoanTypes(metaRes.loanTypes ?? []);
        setStatuses(metaRes.leadStatuses ?? []);
        setBanks(metaRes.banks ?? []);
        setChannelPartners(Array.isArray(cpRes) ? cpRes : []);
      } catch {
        setError('Failed to load lead details.');
      }
      setLoading(false);
    }
    loadData();
  }, [leadId, canAssign]);

  async function handlePostComment(e: FormEvent) {
    e.preventDefault();
    if (!commentText.trim() && String(lead?.status_id) === timelineStatusId) {
      toast('Enter a comment or change the status.', 'error');
      return;
    }

    setPostingComment(true);
    const res = await fetch(`/api/leads/${leadId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        comment_text: commentText,
        status_id: timelineStatusId,
      }),
    });
    setPostingComment(false);

    if (!res.ok) {
      const d = await res.json().catch(() => ({ error: 'Error' }));
      toast(d.error ?? 'Failed to post update.', 'error');
      return;
    }

    const newComment = await res.json();
    setComments([newComment, ...comments]);
    setCommentText('');
    toast('Update posted.', 'success');

    if (String(lead?.status_id) !== timelineStatusId) {
      const newStatusObj = statuses.find((s) => s.id === Number(timelineStatusId));
      if (newStatusObj && lead) {
        setLead({ ...lead, status_id: newStatusObj.id, lead_status: newStatusObj.lead_status });
      }
    }
  }

  async function handleDelete() {
    setDeleting(true);
    const res = await fetch(`/api/leads/${leadId}`, { method: 'DELETE' });
    setDeleting(false);

    if (!res.ok) {
      const d = await res.json().catch(() => ({ error: 'Failed to delete lead.' }));
      toast(d.error ?? 'Failed to delete lead.', 'error');
      return;
    }

    toast('Lead deleted.', 'success');
    router.push(backLink);
  }

  async function handleAssignToMe() {
    if (!lead) return;
    const res = await fetch(`/api/leads/${leadId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...lead, assign_to_me: true }),
    });

    if (!res.ok) {
      toast('Failed to assign lead.', 'error');
      return;
    }
    const leadRes = await fetch(`/api/leads/${leadId}`).then((r) => r.json());
    setLead(leadRes);
    toast('Assigned as Self lead.', 'success');
  }

  if (loading) {
    return (
      <div className="card" style={{ padding: 20 }}>
        <div className="skeleton-cell" style={{ width: '30%', height: 18, marginBottom: 14 }} />
        <div className="skeleton-cell" style={{ width: '70%', marginBottom: 10 }} />
        <div className="skeleton-cell" style={{ width: '50%' }} />
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="card empty-state">
        <p>{error || 'Lead not found.'}</p>
        <Link href={backLink} className="btn btn-primary btn-sm">Back to Leads</Link>
      </div>
    );
  }

  const selectedLoanTypeName = loanTypes.find((l) => l.id === Number(lead.loan_type_id))?.loan_type ?? '';
  const PROPERTY_ONLY = new Set(['Legal & Technical', 'Transaction', 'PDD Clearance']);
  const PROPERTY_LOANS = new Set(['Home Loan', 'Loan Against Property (LAP)']);

  const visibleStatuses = statuses.filter((s) =>
    PROPERTY_ONLY.has(s.lead_status) ? PROPERTY_LOANS.has(selectedLoanTypeName) : true
  );

  const fmtDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-top" style={{ marginBottom: 0 }}>
        <BackButton href={backLink} label="Back to Leads" />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a href={`tel:${lead.phone}`} className="btn btn-ghost btn-sm">Call</a>
          <a href={`https://wa.me/91${lead.phone}`} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">WhatsApp</a>
          {canAssign && (
            <button type="button" onClick={handleAssignToMe} className="btn btn-ghost btn-sm">Assign to Me</button>
          )}
          <button type="button" onClick={() => setEditOpen(true)} className="btn btn-ghost btn-sm">Edit</button>
          <button type="button" onClick={() => setDeleteOpen(true)} className="btn btn-danger-soft btn-sm">Delete</button>
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingBottom: 14, marginBottom: 16, borderBottom: '1px solid var(--border)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h1 className="page-title">{lead.full_name}</h1>
              <StatusBadge status={lead.lead_status} />
            </div>
            <div className="page-sub">
              {lead.phone} · {lead.location || 'Location not set'}
            </div>
          </div>
          {lead.loan_number && (
            <span className="badge badge-gray">Loan #{lead.loan_number}</span>
          )}
        </div>

        <div className="details-grid">
          <div>
            <div className="detail-item-label">Loan Type & Amount</div>
            <div className="detail-item-value">
              {lead.loan_type} {lead.loan_amount ? `(₹${Number(lead.loan_amount).toLocaleString('en-IN')})` : ''}
            </div>
          </div>
          <div>
            <div className="detail-item-label">Bank</div>
            <div className="detail-item-value">{lead.bank_name || '—'}</div>
          </div>
          <div>
            <div className="detail-item-label">Channel Partner</div>
            <div className="detail-item-value">{lead.cp_name || 'Self (Direct Lead)'}</div>
          </div>
          <div>
            <div className="detail-item-label">Created By</div>
            <div className="detail-item-value">{lead.created_by_name || 'System'}</div>
          </div>
          <div>
            <div className="detail-item-label">Company / Occupation</div>
            <div className="detail-item-value">
              {lead.company || '—'} {lead.occupation ? `(${lead.occupation === 'salaried' ? 'Salaried' : 'Self Employed'})` : ''}
            </div>
          </div>
          <div>
            <div className="detail-item-label">Income</div>
            <div className="detail-item-value">
              {lead.salary ? `₹${lead.salary} / mo` : lead.turnover ? `₹${lead.turnover} / yr` : '—'}
            </div>
          </div>
          <div>
            <div className="detail-item-label">Login / Sanction Date</div>
            <div className="detail-item-value">{fmtDate(lead.login_date)} · {fmtDate(lead.sanction_date)}</div>
          </div>
          <div>
            <div className="detail-item-label">Disbursal / Transaction Date</div>
            <div className="detail-item-value">{fmtDate(lead.disbursal_date)} · {fmtDate(lead.transaction_date)}</div>
          </div>
          <div>
            <div className="detail-item-label">Scheduled Follow-up</div>
            <div className="detail-item-value">
              {lead.scheduled_at ? new Date(lead.scheduled_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
            </div>
          </div>
        </div>

        {lead.remark && (
          <div className="lead-note-box">
            <strong style={{ color: 'var(--text-primary)' }}>Note:</strong> {lead.remark}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          <span>Created: {new Date(lead.created_at).toLocaleString('en-IN')}</span>
          <span>Last Edited: {new Date(lead.updated_at || lead.created_at).toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Comments & Timeline */}
      <div className="card" style={{ padding: 20 }}>
        <h2 className="page-title" style={{ fontSize: '0.9375rem', marginBottom: 12 }}>Comments & Timeline</h2>

        <form onSubmit={handlePostComment} className="form-stack" style={{ marginBottom: 16 }}>
          <div className="field">
            <textarea
              placeholder="Write a comment or follow-up update..."
              maxLength={FIELD_LIMITS.comment}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <span className="char-counter">{commentText.length} / {FIELD_LIMITS.comment}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="filter-select"
              value={timelineStatusId}
              onChange={(e) => setTimelineStatusId(e.target.value)}
              aria-label="Update lead status"
            >
              {visibleStatuses.map((s) => (
                <option key={s.id} value={s.id}>{s.lead_status}</option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary btn-sm" disabled={postingComment}>
              {postingComment ? 'Posting...' : 'Post Update'}
            </button>
          </div>
        </form>

        <div className="comment-list">
          {comments.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 0' }}>
              <p>No activity yet.</p>
            </div>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="comment-item">
                <div className="comment-avatar">
                  <UserAvatar
                    userId={c.user_id}
                    name={c.user_name}
                    avatarVersion={c.user_avatar_v}
                    size={32}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="comment-header">
                    <span className="comment-author">{c.user_name}</span>
                    {c.new_status_name && (
                      <span className="badge badge-blue">Status: {c.new_status_name}</span>
                    )}
                  </div>
                  {c.comment_text && <div className="comment-body">{c.comment_text}</div>}
                  <div className="comment-timestamp">
                    {new Date(c.created_at).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Lead">
        <LeadForm
          initial={lead}
          role={role}
          loanTypes={loanTypes}
          statuses={statuses}
          banks={banks}
          channelPartners={channelPartners}
          onSuccess={async () => {
            const updated = await fetch(`/api/leads/${leadId}`).then((r) => r.json());
            setLead(updated);
            setTimelineStatusId(String(updated.status_id));
          }}
          onClose={() => setEditOpen(false)}
        />
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Lead" width={400}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.84375rem' }}>
          Delete lead for <strong>{lead.full_name}</strong>? This action cannot be undone.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteOpen(false)}>Cancel</button>
          <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
