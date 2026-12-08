import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import sql from '@/lib/db';
import { getSession, signToken, setSessionCookie } from '@/lib/auth';
import { FIELD_LIMITS, validateMaxLengths } from '@/lib/limits';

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

  const cleanName = String(name).trim();
  const cleanEmail = String(email).toLowerCase().trim();

  try {
    if (password) {
      const hash = await bcrypt.hash(password, 12);
      await sql`
        UPDATE users
        SET name           = ${cleanName},
            email          = ${cleanEmail},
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
        SET name           = ${cleanName},
            email          = ${cleanEmail},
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

    if (cleanName !== session.name) {
      const token = await signToken({
        userId: session.userId,
        role: session.role,
        name: cleanName,
        avatarVersion: session.avatarVersion ?? null,
      });
      await setSessionCookie(token);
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
