import { NextRequest } from 'next/server';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { getUserAssignedCpIds } from '@/lib/scope';
import { parseLeadFilters, buildLeadWhereFragments } from '@/lib/leads-query';
import { FIELD_LIMITS, validateMaxLengths } from '@/lib/limits';

// GET /api/leads?search=&status_id=&loan_type_id=&cp_id=&date_from=&date_to=&scope=&scheduled=&page=1&per_page=20
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const filters = parseLeadFilters(searchParams);
  const page    = Math.max(1, Number(searchParams.get('page') ?? 1));
  const perPage = Math.min(100, Math.max(1, Number(searchParams.get('per_page') ?? 20)));
  const offset  = (page - 1) * perPage;

  try {
    const w = await buildLeadWhereFragments(session, filters);
    const orderClause = filters.scheduled
      ? sql`l.scheduled_at ASC, l.created_at DESC`
      : sql`l.created_at DESC`;

    const [rows, countRows] = await Promise.all([
      sql`
        SELECT l.id, l.full_name, l.phone, l.dob, l.loan_number, l.created_at, l.updated_at,
               l.status_id, l.loan_type_id, l.cp_id, l.created_by, l.loan_amount, l.bank_name,
               l.remark, l.login_date, l.sanction_date, l.disbursal_date, l.transaction_date,
               l.scheduled_at, l.company, l.occupation, l.salary, l.turnover, l.location,
               ls.lead_status, lt.loan_type,
               u.name AS cp_name,
               creator.name AS created_by_name
        FROM leads l
        JOIN lead_statuses ls ON ls.id = l.status_id
        JOIN loan_types    lt ON lt.id = l.loan_type_id
        LEFT JOIN users     u ON u.id  = l.cp_id
        JOIN users    creator ON creator.id = l.created_by
        WHERE ${w.scopeCondition}
          AND ${w.searchCondition}
          AND ${w.statusCondition}
          AND ${w.loanCondition}
          AND ${w.cpCondition}
          AND ${w.dateFromCondition}
          AND ${w.dateToCondition}
          AND ${w.mineCondition}
          AND ${w.scheduledCondition}
        ORDER BY ${orderClause}
        LIMIT ${perPage} OFFSET ${offset}
      `,
      sql`
        SELECT COUNT(*) AS total
        FROM leads l
        WHERE ${w.scopeCondition}
          AND ${w.searchCondition}
          AND ${w.statusCondition}
          AND ${w.loanCondition}
          AND ${w.cpCondition}
          AND ${w.dateFromCondition}
          AND ${w.dateToCondition}
          AND ${w.mineCondition}
          AND ${w.scheduledCondition}
      `,
    ]);

    const total = Number(countRows[0].total);

    return Response.json({
      leads: rows,
      pagination: {
        total,
        page,
        per_page: perPage,
        total_pages: Math.ceil(total / perPage),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('API Error /api/leads GET:', err);
    return Response.json({ error: message }, { status: 500 });
  }
}

// POST /api/leads
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const {
    full_name, phone, dob, status_id, loan_number, loan_type_id, cp_id,
    loan_amount, bank_name, remark, login_date, sanction_date, disbursal_date, transaction_date,
    scheduled_at, company, occupation, salary, turnover, location,
  } = body;

  const missingFields: string[] = [];
  if (!full_name)    missingFields.push('full_name');
  if (!phone)        missingFields.push('phone');
  if (!status_id)    missingFields.push('status_id');
  if (!loan_type_id) missingFields.push('loan_type_id');
  if (!loan_amount)  missingFields.push('loan_amount');
  if (!bank_name)    missingFields.push('bank_name');

  if (missingFields.length) {
    return Response.json(
      { error: `${missingFields.join(', ')} ${missingFields.length === 1 ? 'is' : 'are'} required.` },
      { status: 400 }
    );
  }

  const lenError = validateMaxLengths([
    { label: 'Full name', value: full_name, max: FIELD_LIMITS.fullName },
    { label: 'Phone', value: phone, max: FIELD_LIMITS.phone },
    { label: 'Loan number', value: loan_number, max: FIELD_LIMITS.loanNumber },
    { label: 'Bank name', value: bank_name, max: FIELD_LIMITS.bankName },
    { label: 'Remark', value: remark, max: FIELD_LIMITS.remark },
    { label: 'Company', value: company, max: FIELD_LIMITS.company },
    { label: 'Location', value: location, max: FIELD_LIMITS.location },
  ]);
  if (lenError) {
    return Response.json({ error: lenError }, { status: 400 });
  }

  let effectiveCpId: string | null = null;
  if (session.role === 'channel_partner') {
    effectiveCpId = session.userId;
  } else if (session.role === 'user' || session.role === 'sub_dsa') {
    const requestedCpId = cp_id ? String(cp_id).trim() : '';
    if (requestedCpId && requestedCpId !== 'self') {
      const assignedCpIds = await getUserAssignedCpIds(session.userId);
      if (!assignedCpIds.includes(requestedCpId)) {
        return Response.json(
          { error: 'You can only assign leads to your assigned channel partners or Self.' },
          { status: 403 }
        );
      }
      effectiveCpId = requestedCpId;
    } else {
      effectiveCpId = null;
    }
  } else {
    const requestedCpId = cp_id ? String(cp_id).trim() : '';
    effectiveCpId = requestedCpId && requestedCpId !== 'self' ? requestedCpId : null;
  }

  try {
    const rows = await sql`
      INSERT INTO leads (
        full_name, phone, dob, status_id, loan_number, loan_type_id, cp_id, created_by,
        loan_amount, bank_name, remark, login_date, sanction_date, disbursal_date, transaction_date,
        scheduled_at, company, occupation, salary, turnover, location
      )
      VALUES (
        ${full_name}, ${phone}, ${dob ?? null}, ${status_id}, ${loan_number ?? null},
        ${loan_type_id}, ${effectiveCpId}, ${session.userId},
        ${loan_amount ?? null}, ${bank_name ?? null}, ${remark ?? null}, ${login_date ?? null},
        ${sanction_date ?? null}, ${disbursal_date ?? null}, ${transaction_date ?? null},
        ${scheduled_at ?? null}, ${company ?? null}, ${occupation ?? null}, ${salary ?? null},
        ${turnover ?? null}, ${location ?? null}
      )
      RETURNING *
    `;

    return Response.json(rows[0], { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string; message?: string };
    if (pgErr?.code === '23505' || String(pgErr?.message).includes('leads_phone_key')) {
      return Response.json({ error: 'A lead with this phone number already exists.' }, { status: 409 });
    }
    return Response.json({ error: pgErr?.message ?? 'Failed to create lead.' }, { status: 500 });
  }
}
