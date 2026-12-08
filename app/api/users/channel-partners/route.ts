import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { getUserAssignedCpIds } from '@/lib/scope';
import { FIELD_LIMITS, validateMaxLengths } from '@/lib/limits';

// GET /api/users/channel-partners?role=user|channel_partner|sub_dsa
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const roleFilter = searchParams.get('role');

  if (session.role === 'sub_dsa') {
    if (roleFilter !== 'channel_partner') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
    const parentIds = await getUserAssignedCpIds(session.userId);
    if (!parentIds.length) return Response.json([]);
    const rows = await sql`
      SELECT u.id, u.name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE r.role_name = 'channel_partner'
        AND u.id = ANY(${parentIds}::uuid[])
    `;
    return Response.json(rows);
  }

  if (session.role === 'channel_partner') {
    const rows = await sql`
      SELECT u.id, u.name, u.email, u.address, u.gender, u.cp_email, u.pan_card,
             u.mobile_no, u.dob, u.aadhar_no, u.bank_name, u.account_no,
             u.ifsc_code, u.office_address, u.pin_code, u.assigned_cp_ids,
             u.parent_cp_id, u.created_at,
             r.role_name,
             COUNT(l.id)::text AS lead_count
      FROM users u
      JOIN roles r ON r.id = u.role_id
      LEFT JOIN leads l ON l.created_by = u.id
      WHERE r.role_name = 'sub_dsa'
        AND u.parent_cp_id = ${session.userId}
      GROUP BY u.id, r.role_name
      ORDER BY u.created_at DESC
    `;
    return Response.json(rows);
  }

  if (session.role === 'user') {
    const assignedCpIds = await getUserAssignedCpIds(session.userId);
    const rows = await sql`
      SELECT u.id, u.name, u.email, u.address, u.gender, u.cp_email, u.pan_card,
             u.mobile_no, u.dob, u.aadhar_no, u.bank_name, u.account_no,
             u.ifsc_code, u.office_address, u.pin_code, u.assigned_cp_ids,
             u.parent_cp_id, u.created_at,
             r.role_name,
             COUNT(l.id)::text AS lead_count
      FROM users u
      JOIN roles r ON r.id = u.role_id
      LEFT JOIN leads l ON l.cp_id = u.id
      WHERE r.role_name = 'channel_partner'
        AND u.id = ANY(${assignedCpIds}::uuid[])
      GROUP BY u.id, r.role_name
      ORDER BY u.created_at DESC
    `;
    return Response.json(rows);
  }

  const roleNames =
    roleFilter === 'user'
      ? ['user']
      : roleFilter === 'channel_partner'
        ? ['channel_partner']
        : roleFilter === 'sub_dsa'
          ? ['sub_dsa']
          : ['channel_partner', 'user'];

  const rows = await sql`
    SELECT u.id, u.name, u.email, u.address, u.gender, u.cp_email, u.pan_card,
           u.mobile_no, u.dob, u.aadhar_no, u.bank_name, u.account_no,
           u.ifsc_code, u.office_address, u.pin_code, u.assigned_cp_ids,
           u.parent_cp_id, pcp.name AS parent_cp_name, u.created_at,
           r.role_name,
           COUNT(l.id)::text AS lead_count
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN users pcp ON pcp.id = u.parent_cp_id
    LEFT JOIN leads l ON (
      CASE WHEN r.role_name = 'sub_dsa' THEN l.created_by = u.id ELSE l.cp_id = u.id END
    )
    WHERE r.role_name = ANY(${roleNames}::text[])
    GROUP BY u.id, r.role_name, pcp.name
    ORDER BY u.created_at DESC
  `;

  return Response.json(rows);
}

// POST /api/users/channel-partners
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || (session.role !== 'admin' && session.role !== 'user' && session.role !== 'channel_partner')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const {
    name, email, password, address, gender, cp_email, pan_card,
    mobile_no, dob, aadhar_no, bank_name, account_no,
    ifsc_code, office_address, pin_code, role_name, assigned_cp_ids, parent_cp_id,
  } = await request.json();

  if (!name || !email || !password) {
    return Response.json({ error: 'Name, email and password are required.' }, { status: 400 });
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

  let targetRole: 'user' | 'channel_partner' | 'sub_dsa';
  if (session.role === 'channel_partner') {
    targetRole = 'sub_dsa';
  } else if (session.role === 'user') {
    targetRole = 'channel_partner';
  } else {
    targetRole =
      role_name === 'user'
        ? 'user'
        : role_name === 'sub_dsa'
          ? 'sub_dsa'
          : 'channel_partner';
  }

  let effectiveParentCpId: string | null = null;
  let assignedIds: string[] = [];

  if (targetRole === 'sub_dsa') {
    effectiveParentCpId =
      session.role === 'channel_partner'
        ? session.userId
        : parent_cp_id
          ? String(parent_cp_id).trim()
          : '';

    if (!effectiveParentCpId) {
      return Response.json({ error: 'Parent Channel Partner is required for Sub-DSA.' }, { status: 400 });
    }

    const cpCheck = await sql`
      SELECT u.id
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.id = ${effectiveParentCpId} AND r.role_name = 'channel_partner'
      LIMIT 1
    `;
    if (!cpCheck.length) {
      return Response.json({ error: 'Selected parent must be a valid Channel Partner.' }, { status: 400 });
    }
    assignedIds = [effectiveParentCpId];
  } else if (targetRole === 'user' && Array.isArray(assigned_cp_ids)) {
    assignedIds = assigned_cp_ids.map(String).filter(Boolean);
  }

  const cpRoleRow = await sql`SELECT id FROM roles WHERE role_name = ${targetRole} LIMIT 1`;
  const roleId = cpRoleRow[0]?.id;
  if (!roleId) {
    return Response.json({ error: `Role '${targetRole}' is missing in database.` }, { status: 500 });
  }

  const hash = await bcrypt.hash(password, 12);

  try {
    const rows = await sql`
      INSERT INTO users (
        name, email, password_hash, address, gender, cp_email, pan_card, role_id,
        mobile_no, dob, aadhar_no, bank_name, account_no, ifsc_code, office_address, pin_code,
        assigned_cp_ids, parent_cp_id
      )
      VALUES (
        ${String(name).trim()}, ${String(email).toLowerCase().trim()}, ${hash},
        ${address ?? null}, ${gender ?? null}, ${cp_email ?? null}, ${pan_card ?? null}, ${roleId},
        ${mobile_no ?? null}, ${dob ?? null}, ${aadhar_no ?? null}, ${bank_name ?? null},
        ${account_no ?? null}, ${ifsc_code ?? null}, ${office_address ?? null}, ${pin_code ?? null},
        ${assignedIds}::uuid[], ${effectiveParentCpId}
      )
      RETURNING id, name, email
    `;

    const createdUser = rows[0];

    // When a 'user' creates a Channel Partner, auto-assign it to them
    if (session.role === 'user' && targetRole === 'channel_partner' && createdUser?.id) {
      await sql`
        UPDATE users
        SET assigned_cp_ids = array_append(assigned_cp_ids, ${createdUser.id}::uuid)
        WHERE id = ${session.userId}
          AND NOT (${createdUser.id}::uuid = ANY(assigned_cp_ids))
      `;
    }

    return Response.json(createdUser, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string; message?: string };
    if (pgErr?.code === '23505') {
      return Response.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }
    return Response.json({ error: pgErr?.message ?? 'Failed to create user.' }, { status: 500 });
  }
}
