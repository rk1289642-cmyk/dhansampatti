'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import UserAvatar from '@/components/UserAvatar';
import { LeadCommentItem, LeadStatus, UserRole } from './lead-types';

interface CommentsFeedProps {
  role: UserRole;
  comments: LeadCommentItem[];
  showStatusFilter?: boolean;
}

export default function CommentsFeed({ role, comments, showStatusFilter = false }: CommentsFeedProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentStatus = searchParams.get('status_id') ?? '';
  const [statuses, setStatuses] = useState<LeadStatus[]>([]);

  const base =
    role === 'admin'
      ? '/dashboard/admin'
      : role === 'user'
        ? '/dashboard/user'
        : role === 'sub_dsa'
          ? '/dashboard/sub-dsa'
          : '/dashboard/cp';

  useEffect(() => {
    if (!showStatusFilter) return;
    fetch('/api/meta')
      .then((r) => r.json())
      .then((d) => setStatuses(d.leadStatuses ?? []))
      .catch(console.error);
  }, [showStatusFilter]);

  function handleStatusChange(val: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (val) params.set('status_id', val);
    else params.delete('status_id');
    router.push(`?${params.toString()}`);
  }

  return (
    <div className="card">
      {showStatusFilter && (
        <div className="table-toolbar">
          <div className="filter-group">
            <label htmlFor="comments-status-filter">Filter by Status</label>
            <select
              id="comments-status-filter"
              className="filter-select"
              value={currentStatus}
              onChange={(e) => handleStatusChange(e.target.value)}
            >
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.lead_status}</option>
              ))}
            </select>
          </div>
          <div style={{ fontSize: '0.78125rem', color: 'var(--text-muted)' }}>
            {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
          </div>
        </div>
      )}

      <div style={{ padding: '4px 18px' }}>
        {comments.length === 0 ? (
          <div className="empty-state">
            <p>No comments found.</p>
          </div>
        ) : (
          <div className="comment-list">
            {comments.map((c) => (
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
                    {c.lead_name && (
                      <span style={{ fontSize: '0.78125rem', color: 'var(--text-muted)' }}>
                        on{' '}
                        <Link href={`${base}/leads/${c.lead_id}`} className="cell-link" style={{ color: 'var(--accent)', fontWeight: 500 }}>
                          {c.lead_name}
                        </Link>
                      </span>
                    )}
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
