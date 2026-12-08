import sql from '@/lib/db';
import type { SessionPayload } from '@/lib/auth';
import { buildLeadScopeCondition } from '@/lib/scope';

export interface LeadFilterParams {
  search?: string;
  statusId?: string;
  loanTypeId?: string;
  cpId?: string;
  dateFrom?: string;
  dateTo?: string;
  scope?: string;
  scheduled?: boolean;
}

export function parseLeadFilters(searchParams: URLSearchParams): LeadFilterParams {
  return {
    search:     searchParams.get('search')?.trim() ?? '',
    statusId:   searchParams.get('status_id')?.trim() ?? '',
    loanTypeId: searchParams.get('loan_type_id')?.trim() ?? '',
    cpId:       searchParams.get('cp_id')?.trim() ?? '',
    dateFrom:   searchParams.get('date_from')?.trim() ?? '',
    dateTo:     searchParams.get('date_to')?.trim() ?? '',
    scope:      searchParams.get('scope')?.trim() ?? '',
    scheduled:  searchParams.get('scheduled') === 'true',
  };
}

export async function buildLeadWhereFragments(session: SessionPayload, f: LeadFilterParams) {
  const { condition: scopeCondition } = await buildLeadScopeCondition(session);

  const searchCondition = f.search
    ? sql`(l.full_name ILIKE ${'%' + f.search + '%'} OR l.phone ILIKE ${'%' + f.search + '%'})`
    : sql`TRUE`;

  const statusCondition = f.statusId
    ? sql`l.status_id = ${Number(f.statusId)}`
    : sql`TRUE`;

  const loanCondition = f.loanTypeId
    ? sql`l.loan_type_id = ${Number(f.loanTypeId)}`
    : sql`TRUE`;

  let cpCondition = sql`TRUE`;
  if (session.role !== 'channel_partner' && f.cpId) {
    cpCondition = f.cpId === 'self' ? sql`l.cp_id IS NULL` : sql`l.cp_id = ${f.cpId}`;
  }

  const dateFromCondition = f.dateFrom
    ? sql`l.created_at >= ${f.dateFrom}::date`
    : sql`TRUE`;

  const dateToCondition = f.dateTo
    ? sql`l.created_at < (${f.dateTo}::date + INTERVAL '1 day')`
    : sql`TRUE`;

  const mineCondition =
    f.scope === 'mine' ? sql`l.created_by = ${session.userId}` : sql`TRUE`;

  const scheduledCondition = f.scheduled
    ? sql`l.scheduled_at IS NOT NULL`
    : sql`TRUE`;

  return {
    scopeCondition,
    searchCondition,
    statusCondition,
    loanCondition,
    cpCondition,
    dateFromCondition,
    dateToCondition,
    mineCondition,
    scheduledCondition,
  };
}
