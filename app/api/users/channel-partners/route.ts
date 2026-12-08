import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';
import { getUserAssignedCpIds } from '@/lib/scope';

// GET /api/users/channel-partners?role=user|channel_partner
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || (session.role !== 'admin' && session.role !== 'user')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const roleFilter = searchParams.get('role');

  if (session.role === 'user') {
    const assignedCpIds = await getUserAssignedCpIds(session.userId);
    const rows = await sql`
      SELECT u.id, u.name, u.email, u.address, u.gender, u.cp_email, u.pan_card,
             u.mobile_no, u.dob, u.aadhar_no, u.bank_name, u.account_no,
             u.ifsc_code, u.office_address, u.pin_code, u.assigned_cp_ids, u.created_at,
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
        : ['channel_partner', 'user'];

  const rows = await sql`
    SELECT u.id, u.name, u.email, u.address, u.gender, u.cp_email, u.pan_card,
           u.mobile_no, u.dob, u.aadhar_no, u.bank_name, u.account_no,
           u.ifsc_code, u.office_address, u.pin_code, u.assigned_cp_ids, u.created_at,
           r.role_name,
           COUNT(l.id)::text AS lead_count
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN leads l ON l.cp_id = u.id
    WHERE r.role_name = ANY(${roleNames}::text[])
    GROUP BY u.id, r.role_name
    ORDER BY u.created_at DESC
  `;

  return Response.json(rows);
}

// POST /api/users/channel-partners
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || (session.role !== 'admin' && session.role !== 'user')) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const {
    name, email, password, address, gender, cp_email, pan_card,
    mobile_no, dob, aadhar_no, bank_name, account_no,
    ifsc_code, office_address, pin_code, role_name, assigned_cp_ids,
  } = await request.json();

  if (!name || !email || !password) {
    return Response.json({ error: 'Name, email and password are required.' }, { status: 400 });
  }

  const targetRole =
    session.role === 'admin' && role_name === 'user' ? 'user' : 'channel_partner';

  const cpRoleRow = await sql`SELECT id FROM roles WHERE role_name = ${targetRole} LIMIT 1`;
  const roleId = cpRoleRow[0]?.id;
  if (!roleId) {
    return Response.json({ error: `Role '${targetRole}' is missing in database.` }, { status: 500 });
  }

  const assignedIds: string[] =
    targetRole === 'user' && Array.isArray(assigned_cp_ids)
      ? assigned_cp_ids.map(String).filter(Boolean)
      : [];

  const hash = await bcrypt.hash(password, 12);

  try {
    const rows = await sql`
      INSERT INTO users (
        name, email, password_hash, address, gender, cp_email, pan_card, role_id,
        mobile_no, dob, aadhar_no, bank_name, account_no, ifsc_code, office_address, pin_code,
        assigned_cp_ids
      )
      VALUES (
        ${name}, ${email.toLowerCase().trim()}, ${hash},
        ${address ?? null}, ${gender ?? null}, ${cp_email ?? null}, ${pan_card ?? null}, ${roleId},
        ${mobile_no ?? null}, ${dob ?? null}, ${aadhar_no ?? null}, ${bank_name ?? null},
        ${account_no ?? null}, ${ifsc_code ?? null}, ${office_address ?? null}, ${pin_code ?? null},
        ${assignedIds}::uuid[]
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
