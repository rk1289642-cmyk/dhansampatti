import { NextRequest } from 'next/server';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { buildLeadScopeCondition, getUserAssignedCpIds } from '@/lib/scope';
import { FIELD_LIMITS, validateMaxLengths } from '@/lib/limits';

// GET /api/leads/[id] — fetch a single lead
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  try {
    const { condition: scopeCondition } = await buildLeadScopeCondition(session);

    const rows = await sql`
      SELECT l.*,
             ls.lead_status, lt.loan_type,
             u.name AS cp_name, u.email AS cp_email,
             creator.name AS created_by_name
      FROM leads l
      JOIN lead_statuses ls ON ls.id = l.status_id
      JOIN loan_types    lt ON lt.id = l.loan_type_id
      LEFT JOIN users     u ON u.id  = l.cp_id
      JOIN users    creator ON creator.id = l.created_by
      WHERE l.id = ${id} AND ${scopeCondition}
    `;

    if (!rows.length) {
      return Response.json({ error: 'Lead not found or access denied' }, { status: 404 });
    }

    return Response.json(rows[0]);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('API Error /api/leads/[id] GET:', err);
    return Response.json({ error: message }, { status: 500 });
  }
}

// PATCH /api/leads/[id] — update a lead
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  try {
    const body = await request.json();
    const {
      full_name, phone, dob, status_id, loan_number, loan_type_id, cp_id,
      loan_amount, bank_name, remark, login_date, sanction_date, disbursal_date, transaction_date,
      scheduled_at, company, occupation, salary, turnover, location, assign_to_me,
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

    if (Number.isNaN(Number(loan_amount)) || Number(loan_amount) <= 0) {
      return Response.json({ error: 'loan_amount must be a valid positive number.' }, { status: 400 });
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

    const statusIdNum   = Number(status_id);
    const loanTypeIdNum = Number(loan_type_id);
    if (Number.isNaN(statusIdNum) || Number.isNaN(loanTypeIdNum)) {
      return Response.json({ error: 'status_id and loan_type_id must be valid numbers.' }, { status: 400 });
    }

    const { condition: scopeCondition } = await buildLeadScopeCondition(session);
    const ownershipCheck = await sql`
      SELECT l.id, l.created_by
      FROM leads l
      WHERE l.id = ${id} AND ${scopeCondition}
    `;

    if (!ownershipCheck.length) {
      return Response.json({ error: 'Lead not found or access denied.' }, { status: 404 });
    }

    let effectiveCpId: string | null = null;
    let effectiveCreatedBy = ownershipCheck[0].created_by;

    if (session.role === 'channel_partner') {
      effectiveCpId = session.userId;
    } else if (assign_to_me) {
      effectiveCpId = null;
      effectiveCreatedBy = session.userId;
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

    const rows = await sql`
      UPDATE leads
      SET full_name        = ${full_name},
          phone            = ${phone},
          dob              = ${dob ?? null},
          status_id        = ${statusIdNum},
          loan_number      = ${loan_number ?? null},
          loan_type_id     = ${loanTypeIdNum},
          cp_id            = ${effectiveCpId},
          created_by       = ${effectiveCreatedBy},
          loan_amount      = ${loan_amount ?? null},
          bank_name        = ${bank_name ?? null},
          remark           = ${remark ?? null},
          login_date       = ${login_date ?? null},
          sanction_date    = ${sanction_date ?? null},
          disbursal_date   = ${disbursal_date ?? null},
          transaction_date = ${transaction_date ?? null},
          scheduled_at     = ${scheduled_at ?? null},
          company          = ${company ?? null},
          occupation       = ${occupation ?? null},
          salary           = ${salary ?? null},
          turnover         = ${turnover ?? null},
          location         = ${location ?? null}
      WHERE id = ${id}
      RETURNING *
    `;

    return Response.json(rows[0]);
  } catch (err: unknown) {
    console.error('API Error /api/leads/[id] PATCH:', err);
    const pgErr = err as { code?: string; message?: string };
    if (pgErr && (pgErr.code === '23505' || String(pgErr.message).includes('leads_phone_key'))) {
      return Response.json({ error: 'Phone number already exists.' }, { status: 409 });
    }
    return Response.json({ error: pgErr?.message ?? 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/leads/[id]
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const { condition: scopeCondition } = await buildLeadScopeCondition(session);

  const ownershipCheck = await sql`
    SELECT l.id
    FROM leads l
    WHERE l.id = ${id} AND ${scopeCondition}
  `;

  if (!ownershipCheck.length) {
    return Response.json({ error: 'Lead not found or access denied.' }, { status: 404 });
  }

  await sql`DELETE FROM leads WHERE id = ${id}`;
  return Response.json({ success: true });
}
