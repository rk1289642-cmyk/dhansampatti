import sql from '@/lib/db';
import type { SessionPayload } from '@/lib/auth';

/** Fetch the current assigned_cp_ids array for a user from the database. */
export async function getUserAssignedCpIds(userId: string): Promise<string[]> {
  const rows = await sql`
    SELECT assigned_cp_ids
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;
  const ids = rows[0]?.assigned_cp_ids;
  return Array.isArray(ids) ? ids.map(String) : [];
}

/** Build the SQL fragment restricting leads visibility for the current session. */
export async function buildLeadScopeCondition(session: SessionPayload) {
  if (session.role === 'admin') {
    return { condition: sql`TRUE`, assignedCpIds: [] as string[] };
  }
  if (session.role === 'user') {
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
