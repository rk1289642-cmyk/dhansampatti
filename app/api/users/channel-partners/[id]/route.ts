import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { getUserAssignedCpIds } from '@/lib/scope';

// PATCH /api/users/channel-partners/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || (session.role !== 'admin' && session.role !== 'user')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;

  if (session.role === 'user') {
    const assignedCpIds = await getUserAssignedCpIds(session.userId);
    if (!assignedCpIds.includes(id)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const {
    name, email, password, address, gender, cp_email, pan_card,
    mobile_no, dob, aadhar_no, bank_name, account_no,
    ifsc_code, office_address, pin_code, assigned_cp_ids,
  } = await request.json();

  if (!name || !email) {
    return Response.json({ error: 'Name and email are required.' }, { status: 400 });
  }

  const existingRows = await sql`
    SELECT u.id, r.role_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE u.id = ${id}
    LIMIT 1
  `;

  if (!existingRows.length) {
    return Response.json({ error: 'User not found.' }, { status: 404 });
  }

  const targetRole = existingRows[0].role_name;
  const updatedAssignedIds: string[] =
    session.role === 'admin' && targetRole === 'user' && Array.isArray(assigned_cp_ids)
      ? assigned_cp_ids.map(String).filter(Boolean)
      : [];

  const updateAssignedClause =
    session.role === 'admin' && targetRole === 'user' && Array.isArray(assigned_cp_ids)
      ? sql`, assigned_cp_ids = ${updatedAssignedIds}::uuid[]`
      : targetRole === 'channel_partner'
        ? sql`, assigned_cp_ids = '{}'::uuid[]`
        : sql``;

  const commonFields = sql`
    name           = ${name},
    email          = ${email.toLowerCase().trim()},
    address        = ${address ?? null},
    gender         = ${gender ?? null},
    cp_email       = ${cp_email ?? null},
    pan_card       = ${pan_card ?? null},
    mobile_no      = ${mobile_no ?? null},
    dob            = ${dob ?? null},
    aadhar_no      = ${aadhar_no ?? null},
    bank_name      = ${bank_name ?? null},
    account_no     = ${account_no ?? null},
    ifsc_code      = ${ifsc_code ?? null},
    office_address = ${office_address ?? null},
    pin_code       = ${pin_code ?? null}
    ${updateAssignedClause}
  `;

  try {
    const rows = password
      ? await sql`
          UPDATE users
          SET ${commonFields},
              password_hash = ${await bcrypt.hash(password, 12)}
          WHERE id = ${id}
          RETURNING id, name, email
        `
      : await sql`
          UPDATE users
          SET ${commonFields}
          WHERE id = ${id}
          RETURNING id, name, email
        `;

    return Response.json(rows[0]);
  } catch (err: unknown) {
    const pgErr = err as { code?: string; message?: string };
    if (pgErr?.code === '23505') {
      return Response.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }
    return Response.json({ error: pgErr?.message ?? 'Failed to update user.' }, { status: 500 });
  }
}

// DELETE /api/users/channel-partners/[id]
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || (session.role !== 'admin' && session.role !== 'user')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;

  if (session.role === 'user') {
    const assignedCpIds = await getUserAssignedCpIds(session.userId);
    if (!assignedCpIds.includes(id)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const [cpLeads, createdLeads] = await Promise.all([
    sql`SELECT COUNT(*) AS count FROM leads WHERE cp_id = ${id}`,
    sql`SELECT COUNT(*) AS count FROM leads WHERE created_by = ${id}`,
  ]);

  if (Number(cpLeads[0].count) > 0 || Number(createdLeads[0].count) > 0) {
    return Response.json(
      { error: 'Cannot delete: this user has active or created leads. Reassign or delete leads first.' },
      { status: 409 }
    );
  }

  const rows = await sql`DELETE FROM users WHERE id = ${id} RETURNING id`;
  if (!rows.length) {
    return Response.json({ error: 'User not found.' }, { status: 404 });
  }

  // Clean up any dangling references in assigned_cp_ids arrays
  await sql`
    UPDATE users
    SET assigned_cp_ids = array_remove(assigned_cp_ids, ${id}::uuid)
    WHERE ${id}::uuid = ANY(assigned_cp_ids)
  `;

  return Response.json({ success: true });
}
