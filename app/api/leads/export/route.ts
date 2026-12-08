import { NextRequest } from 'next/server';
import * as XLSX from 'xlsx';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { parseLeadFilters, buildLeadWhereFragments } from '@/lib/leads-query';

// GET /api/leads/export — download all matching leads + comments as .xlsx
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const filters = parseLeadFilters(searchParams);

  try {
    const w = await buildLeadWhereFragments(session, filters);
    const orderClause = filters.scheduled
      ? sql`l.scheduled_at ASC, l.created_at DESC`
      : sql`l.created_at DESC`;

    const leads = await sql`
      SELECT l.id, l.full_name, l.phone, l.dob, l.loan_number, l.created_at, l.updated_at,
             l.loan_amount, l.bank_name, l.remark, l.login_date, l.sanction_date,
             l.disbursal_date, l.transaction_date, l.scheduled_at,
             l.company, l.occupation, l.salary, l.turnover, l.location,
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
    `;

    const leadIds = leads.map((l) => String(l.id));
    const commentsByLead = new Map<string, Array<{
      user_name: string;
      comment_text: string;
      new_status_name: string | null;
      created_at: string;
    }>>();

    const commentSheetRows: Array<Record<string, string>> = [];

    if (leadIds.length > 0) {
      const comments = await sql`
        SELECT c.lead_id, c.comment_text, c.created_at,
               u.name AS user_name,
               ns.lead_status AS new_status_name,
               l.full_name AS lead_name,
               l.phone AS lead_phone
        FROM lead_comments c
        JOIN users u ON u.id = c.user_id
        JOIN leads l ON l.id = c.lead_id
        LEFT JOIN lead_statuses ns ON ns.id = c.new_status_id
        WHERE c.lead_id = ANY(${leadIds}::uuid[])
        ORDER BY c.created_at DESC
      `;

      for (const c of comments) {
        const lid = String(c.lead_id);
        const list = commentsByLead.get(lid) ?? [];
        const formattedDate = new Date(c.created_at).toLocaleString('en-IN', {
          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
        });
        list.push({
          user_name: String(c.user_name),
          comment_text: String(c.comment_text ?? ''),
          new_status_name: c.new_status_name ? String(c.new_status_name) : null,
          created_at: formattedDate,
        });
        commentsByLead.set(lid, list);

        commentSheetRows.push({
          'Lead Name': String(c.lead_name),
          'Lead Phone': String(c.lead_phone),
          'Commenter': String(c.user_name),
          'Status Updated To': c.new_status_name ? String(c.new_status_name) : '',
          'Comment': String(c.comment_text ?? ''),
          'Created At': formattedDate,
        });
      }
    }

    const fmtDate = (d: unknown) =>
      d ? new Date(String(d)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

    const fmtDateTime = (d: unknown) =>
      d ? new Date(String(d)).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

    const leadSheetRows = leads.map((l) => {
      const leadComments = commentsByLead.get(String(l.id)) ?? [];
      const commentsText = leadComments
        .map((c) => {
          const statusPart = c.new_status_name ? ` [Status -> ${c.new_status_name}]` : '';
          const bodyPart = c.comment_text ? `: ${c.comment_text}` : '';
          return `${c.user_name}${statusPart}${bodyPart} (${c.created_at})`;
        })
        .join('\n');

      return {
        'Full Name': String(l.full_name ?? ''),
        'Phone': String(l.phone ?? ''),
        'DOB': fmtDate(l.dob),
        'Loan Type': String(l.loan_type ?? ''),
        'Status': String(l.lead_status ?? ''),
        'Loan Number': String(l.loan_number ?? ''),
        'Loan Amount': l.loan_amount ? Number(l.loan_amount) : '',
        'Bank Name': String(l.bank_name ?? ''),
        'Channel Partner': l.cp_name ? String(l.cp_name) : 'Self',
        'Created By': String(l.created_by_name ?? ''),
        'Company': String(l.company ?? ''),
        'Occupation': String(l.occupation ?? ''),
        'Monthly Salary': l.salary ? Number(l.salary) : '',
        'Annual Turnover': l.turnover ? Number(l.turnover) : '',
        'Location': String(l.location ?? ''),
        'Login Date': fmtDate(l.login_date),
        'Sanction Date': fmtDate(l.sanction_date),
        'Disbursal Date': fmtDate(l.disbursal_date),
        'Transaction Date': fmtDate(l.transaction_date),
        'Scheduled Follow-up': fmtDateTime(l.scheduled_at),
        'Created At': fmtDateTime(l.created_at),
        'Comments Count': leadComments.length,
        'Comments': commentsText,
      };
    });

    const wb = XLSX.utils.book_new();
    const wsLeads = XLSX.utils.json_to_sheet(leadSheetRows.length ? leadSheetRows : [{ Notice: 'No leads matched filters' }]);
    XLSX.utils.book_append_sheet(wb, wsLeads, 'Leads');

    const wsComments = XLSX.utils.json_to_sheet(commentSheetRows.length ? commentSheetRows : [{ Notice: 'No comments for matched leads' }]);
    XLSX.utils.book_append_sheet(wb, wsComments, 'Comments');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const today = new Date().toISOString().split('T')[0];

    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="dhansampatti-leads-${today}.xlsx"`,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Export failed';
    console.error('API Error /api/leads/export GET:', err);
    return Response.json({ error: message }, { status: 500 });
  }
}
