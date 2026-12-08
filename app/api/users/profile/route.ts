import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const {
    name, email, password, address, gender, cp_email, pan_card,
    mobile_no, dob, aadhar_no, bank_name, account_no, ifsc_code, office_address, pin_code,
  } = await request.json();

  if (!name || !email) {
    return Response.json({ error: 'Name and email are required.' }, { status: 400 });
  }

  try {
    if (password) {
      const hash = await bcrypt.hash(password, 12);
      await sql`
        UPDATE users
        SET name           = ${name},
            email          = ${email.toLowerCase().trim()},
            password_hash  = ${hash},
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
        WHERE id = ${session.userId}
      `;
    } else {
      await sql`
        UPDATE users
        SET name           = ${name},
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
        WHERE id = ${session.userId}
      `;
    }

    return Response.json({ success: true });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === '23505') {
      return Response.json({ error: 'Email already in use.' }, { status: 409 });
    }
    return Response.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
