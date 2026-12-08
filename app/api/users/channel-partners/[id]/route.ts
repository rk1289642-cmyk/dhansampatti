import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { getUserAssignedCpIds } from '@/lib/scope';
import { FIELD_LIMITS, validateMaxLengths } from '@/lib/limits';

// PATCH /api/users/channel-partners/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || (session.role !== 'admin' && session.role !== 'user' && session.role !== 'channel_partner')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;

  const existingRows = await sql`
    SELECT u.id, u.parent_cp_id, r.role_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE u.id = ${id}
    LIMIT 1
  `;

  if (!existingRows.length) {
    return Response.json({ error: 'User not found.' }, { status: 404 });
  }

  const targetRole = existingRows[0].role_name;

  if (session.role === 'user') {
    const assignedCpIds = await getUserAssignedCpIds(session.userId);
    if (targetRole !== 'channel_partner' || !assignedCpIds.includes(id)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  } else if (session.role === 'channel_partner') {
    if (targetRole !== 'sub_dsa' || String(existingRows[0].parent_cp_id ?? '') !== session.userId) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const {
    name, email, password, address, gender, cp_email, pan_card,
    mobile_no, dob, aadhar_no, bank_name, account_no,
    ifsc_code, office_address, pin_code, assigned_cp_ids, parent_cp_id,
  } = await request.json();

  if (!name || !email) {
    return Response.json({ error: 'Name and email are required.' }, { status: 400 });
  }

  const lenError = validateMaxLengths([
    { label: 'Full name', value: name, max: FIELD_LIMITS.fullName },
    { label: 'Email', value: email, max: FIELD_LIMITS.email },
    { label: 'Password', value: password, max: FIELD_LIMITS.passwordMax },
    { label: 'Address', value: address, max: FIELD_LIMITS.address },
    { label: 'Office email', value: cp_email, max: FIELD_LIMITS.email },
    { label: 'PAN card', value: pan_card, max: FIELD_LIMITS.panCard },
    { label: 'Mobile no.', value: mobile_no, max: FIELD_LIMITS.phone },
    { label: 'Aadhaar no.', value: aadhar_no, max: FIELD_LIMITS.aadharNo },
    { label: 'Bank name', value: bank_name, max: FIELD_LIMITS.bankName },
    { label: 'Account no.', value: account_no, max: FIELD_LIMITS.accountNo },
    { label: 'IFSC code', value: ifsc_code, max: FIELD_LIMITS.ifscCode },
    { label: 'Office address', value: office_address, max: FIELD_LIMITS.officeAddress },
    { label: 'PIN code', value: pin_code, max: FIELD_LIMITS.pinCode },
  ]);
  if (lenError) {
    return Response.json({ error: lenError }, { status: 400 });
  }

  let updateParentAndAssigned = sql``;

  if (targetRole === 'sub_dsa') {
    const effectiveParent =
      session.role === 'channel_partner'
        ? session.userId
        : parent_cp_id
          ? String(parent_cp_id).trim()
          : String(existingRows[0].parent_cp_id ?? '');

    if (!effectiveParent) {
      return Response.json({ error: 'Parent Channel Partner is required for Sub-DSA.' }, { status: 400 });
    }
    const cpCheck = await sql`
      SELECT u.id
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.id = ${effectiveParent} AND r.role_name = 'channel_partner'
      LIMIT 1
    `;
    if (!cpCheck.length) {
      return Response.json({ error: 'Selected parent must be a valid Channel Partner.' }, { status: 400 });
    }
    updateParentAndAssigned = sql`, parent_cp_id = ${effectiveParent}, assigned_cp_ids = ${[effectiveParent]}::uuid[]`;
  } else if (session.role === 'admin' && targetRole === 'user' && Array.isArray(assigned_cp_ids)) {
    const updatedAssignedIds = assigned_cp_ids.map(String).filter(Boolean);
    updateParentAndAssigned = sql`, assigned_cp_ids = ${updatedAssignedIds}::uuid[]`;
  } else if (targetRole === 'channel_partner') {
    updateParentAndAssigned = sql`, assigned_cp_ids = '{}'::uuid[]`;
  }

  const commonFields = sql`
    name           = ${String(name).trim()},
    email          = ${String(email).toLowerCase().trim()},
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
    ${updateParentAndAssigned}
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
  if (!session || (session.role !== 'admin' && session.role !== 'user' && session.role !== 'channel_partner')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;

  const existingRows = await sql`
    SELECT u.id, u.parent_cp_id, r.role_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE u.id = ${id}
    LIMIT 1
  `;

  if (!existingRows.length) {
    return Response.json({ error: 'User not found.' }, { status: 404 });
  }

  const targetRole = existingRows[0].role_name;

  if (session.role === 'user') {
    const assignedCpIds = await getUserAssignedCpIds(session.userId);
    if (targetRole !== 'channel_partner' || !assignedCpIds.includes(id)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  } else if (session.role === 'channel_partner') {
    if (targetRole !== 'sub_dsa' || String(existingRows[0].parent_cp_id ?? '') !== session.userId) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const [cpLeads, createdLeads, childSubDsas] = await Promise.all([
    sql`SELECT COUNT(*) AS count FROM leads WHERE cp_id = ${id}`,
    sql`SELECT COUNT(*) AS count FROM leads WHERE created_by = ${id}`,
    sql`SELECT COUNT(*) AS count FROM users WHERE parent_cp_id = ${id}`,
  ]);

  if (Number(cpLeads[0].count) > 0 || Number(createdLeads[0].count) > 0) {
    return Response.json(
      { error: 'Cannot delete: this user has active or created leads. Reassign or delete leads first.' },
      { status: 409 }
    );
  }
  if (Number(childSubDsas[0].count) > 0) {
    return Response.json(
      { error: 'Cannot delete: this channel partner has Sub-DSAs assigned. Reassign or delete them first.' },
      { status: 409 }
    );
  }

  await sql`DELETE FROM users WHERE id = ${id}`;

  // Clean up any dangling references in assigned_cp_ids arrays
  await sql`
    UPDATE users
    SET assigned_cp_ids = array_remove(assigned_cp_ids, ${id}::uuid)
    WHERE ${id}::uuid = ANY(assigned_cp_ids)
  `;

  return Response.json({ success: true });
}
