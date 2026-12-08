import sql from '@/lib/db';
import type { SessionPayload } from '@/lib/auth';

/** Fetch the current assigned_cp_ids array for a user (or single parent_cp_id for sub_dsa). */
export async function getUserAssignedCpIds(userId: string): Promise<string[]> {
  const rows = await sql`
    SELECT u.assigned_cp_ids, u.parent_cp_id, r.role_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE u.id = ${userId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return [];
  if (row.role_name === 'sub_dsa') {
    return row.parent_cp_id ? [String(row.parent_cp_id)] : [];
  }
  const ids = row.assigned_cp_ids;
  return Array.isArray(ids) ? ids.map(String) : [];
}

/** Build the SQL fragment restricting leads visibility for the current session. */
export async function buildLeadScopeCondition(session: SessionPayload) {
  if (session.role === 'admin') {
    return { condition: sql`TRUE`, assignedCpIds: [] as string[] };
  }
  if (session.role === 'user' || session.role === 'sub_dsa') {
    const assignedCpIds = await getUserAssignedCpIds(session.userId);
    const condition = sql`(
      (l.cp_id IS NOT NULL AND l.cp_id = ANY(${assignedCpIds}::uuid[]))
      OR
      (l.cp_id IS NULL AND l.created_by = ${session.userId})
    )`;
    return { condition, assignedCpIds };
  }
  return {
    condition: sql`l.cp_id = ${session.userId}`,
    assignedCpIds: [] as string[],
  };
}
