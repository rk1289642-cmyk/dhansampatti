import sql from '@/lib/db';

export async function getUserProfile(userId: string) {
  const rows = await sql`
    SELECT id, name, email, address, gender, cp_email, pan_card,
           mobile_no, bank_name, ifsc_code, office_address, pin_code,
           avatar_updated_at, created_at
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;
  const u = rows[0];
  if (!u) return null;
  return {
    id: String(u.id),
    name: String(u.name),
    email: String(u.email),
    address: u.address ? String(u.address) : null,
    gender: u.gender ? String(u.gender) : null,
    cp_email: u.cp_email ? String(u.cp_email) : null,
    pan_card: u.pan_card ? String(u.pan_card) : null,
    mobile_no: u.mobile_no ? String(u.mobile_no) : null,
    bank_name: u.bank_name ? String(u.bank_name) : null,
    ifsc_code: u.ifsc_code ? String(u.ifsc_code) : null,
    office_address: u.office_address ? String(u.office_address) : null,
    pin_code: u.pin_code ? String(u.pin_code) : null,
    avatar_v: u.avatar_updated_at ? new Date(String(u.avatar_updated_at)).getTime() : null,
    created_at: new Date(String(u.created_at)).toISOString(),
  };
}
