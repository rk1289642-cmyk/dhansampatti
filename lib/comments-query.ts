import sql from '@/lib/db';
import type { SessionPayload } from '@/lib/auth';
import { buildLeadScopeCondition } from '@/lib/scope';
import type { LeadCommentItem } from '@/components/lead-types';

export async function getScopedComments(
  session: SessionPayload,
  opts: { mineOnly?: boolean; statusId?: string } = {}
): Promise<LeadCommentItem[]> {
  const { condition: scopeCondition } = await buildLeadScopeCondition(session);
  const mineCondition = opts.mineOnly ? sql`c.user_id = ${session.userId}` : sql`TRUE`;
  const statusCondition = opts.statusId ? sql`c.new_status_id = ${Number(opts.statusId)}` : sql`TRUE`;

  const rows = await sql`
    SELECT c.id, c.lead_id, c.user_id, c.comment_text, c.created_at,
           u.name AS user_name,
           u.avatar_updated_at AS user_avatar_updated_at,
           l.full_name AS lead_name,
           ns.lead_status AS new_status_name
    FROM lead_comments c
    JOIN users u ON u.id = c.user_id
    JOIN leads l ON l.id = c.lead_id
    LEFT JOIN lead_statuses ns ON ns.id = c.new_status_id
    WHERE ${scopeCondition}
      AND ${mineCondition}
      AND ${statusCondition}
    ORDER BY c.created_at DESC
    LIMIT 100
  `;

  return rows.map((r) => ({
    id: Number(r.id),
    lead_id: String(r.lead_id),
    user_id: String(r.user_id),
    user_name: String(r.user_name),
    user_avatar_v: r.user_avatar_updated_at ? new Date(String(r.user_avatar_updated_at)).getTime() : null,
    lead_name: String(r.lead_name),
    comment_text: String(r.comment_text ?? ''),
    new_status_name: r.new_status_name ? String(r.new_status_name) : null,
    created_at: new Date(String(r.created_at)).toISOString(),
  }));
}
