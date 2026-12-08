import { NextRequest } from 'next/server';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { buildLeadScopeCondition } from '@/lib/scope';
import { FIELD_LIMITS, validateMaxLengths } from '@/lib/limits';

// GET /api/leads/[id]/comments
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  try {
    const { condition: scopeCondition } = await buildLeadScopeCondition(session);

    const ownershipCheck = await sql`
      SELECT l.id
      FROM leads l
      WHERE l.id = ${id} AND ${scopeCondition}
    `;

    if (!ownershipCheck.length) {
      return Response.json({ error: 'Lead not found or access denied.' }, { status: 404 });
    }

    const rows = await sql`
      SELECT c.id, c.lead_id, c.user_id, c.comment_text, c.new_status_id, c.created_at,
             u.name AS user_name,
             CASE WHEN u.avatar_updated_at IS NOT NULL
               THEN FLOOR(EXTRACT(EPOCH FROM u.avatar_updated_at) * 1000)::bigint
               ELSE NULL
             END AS user_avatar_v,
             ns.lead_status AS new_status_name
      FROM lead_comments c
      JOIN users u ON u.id = c.user_id
      LEFT JOIN lead_statuses ns ON ns.id = c.new_status_id
      WHERE c.lead_id = ${id}
      ORDER BY c.created_at DESC
    `;

    return Response.json({
      comments: rows.map((r) => ({
        ...r,
        user_avatar_v: r.user_avatar_v ? Number(r.user_avatar_v) : null,
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('API Error /api/leads/[id]/comments GET:', err);
    return Response.json({ error: message }, { status: 500 });
  }
}

// POST /api/leads/[id]/comments
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  try {
    const { comment_text, status_id } = await request.json();

    if (!comment_text && !status_id) {
      return Response.json({ error: 'Comment text or status ID is required.' }, { status: 400 });
    }

    const lenError = validateMaxLengths([
      { label: 'Comment', value: comment_text, max: FIELD_LIMITS.comment },
    ]);
    if (lenError) {
      return Response.json({ error: lenError }, { status: 400 });
    }

    const { condition: scopeCondition } = await buildLeadScopeCondition(session);
    const leadRows = await sql`
      SELECT l.id, l.status_id
      FROM leads l
      WHERE l.id = ${id} AND ${scopeCondition}
    `;

    if (!leadRows.length) {
      return Response.json({ error: 'Lead not found or access denied.' }, { status: 404 });
    }

    const oldStatusId = leadRows[0].status_id;
    const newStatusId = status_id ? Number(status_id) : oldStatusId;
    const statusChanged = oldStatusId !== newStatusId;

    if (!String(comment_text || '').trim() && !statusChanged) {
      return Response.json({ error: 'Nothing to update.' }, { status: 400 });
    }

    const commentRows = await sql`
      INSERT INTO lead_comments (lead_id, user_id, comment_text, new_status_id)
      VALUES (${id}, ${session.userId}, ${String(comment_text || '').trim()}, ${statusChanged ? newStatusId : null})
      RETURNING *
    `;

    if (statusChanged) {
      await sql`
        UPDATE leads
        SET status_id = ${newStatusId}
        WHERE id = ${id}
      `;
    }

    const newCommentId = commentRows[0].id;
    const fullComment = await sql`
      SELECT c.id, c.lead_id, c.user_id, c.comment_text, c.new_status_id, c.created_at,
             u.name AS user_name,
             CASE WHEN u.avatar_updated_at IS NOT NULL
               THEN FLOOR(EXTRACT(EPOCH FROM u.avatar_updated_at) * 1000)::bigint
               ELSE NULL
             END AS user_avatar_v,
             ns.lead_status AS new_status_name
      FROM lead_comments c
      JOIN users u ON u.id = c.user_id
      LEFT JOIN lead_statuses ns ON ns.id = c.new_status_id
      WHERE c.id = ${newCommentId}
    `;

    const row = fullComment[0];
    return Response.json(
      { ...row, user_avatar_v: row?.user_avatar_v ? Number(row.user_avatar_v) : null },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('API Error /api/leads/[id]/comments POST:', err);
    return Response.json({ error: message }, { status: 500 });
  }
}
