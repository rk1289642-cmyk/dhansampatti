import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import XLSX from "xlsx";
import path from "path";

// Seed script — creates roles, loan types, statuses, banks from ALL BANK LIST.xlsx,
// and 1 admin, 1 channel partner, and 1 user (with the channel partner assigned).

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL env variable is not set.");
}

const sql = neon(DATABASE_URL);

const ACCOUNTS = {
  admin: {
    name: "Super Admin",
    email: "admin@dhansampatti.in",
    password: "Admin@1234",
  },
  channelPartner: {
    name: "Priya Sharma",
    email: "cp@dhansampatti.in",
    password: "Partner@1234",
    mobile_no: "9876543210",
    gender: "female",
    pan_card: "ABCDE1234F",
    location: "Bengaluru",
  },
  user: {
    name: "Rahul Verma",
    email: "user@dhansampatti.in",
    password: "User@1234",
    mobile_no: "9876543211",
    gender: "male",
  },
};

async function seed() {
  // 1. Ensure roles
  for (const roleName of ["admin", "user", "channel_partner"]) {
    await sql`INSERT INTO roles (role_name) VALUES (${roleName}) ON CONFLICT DO NOTHING`;
  }

  // 2. Ensure loan types
  for (const lt of [
    "Personal Loan",
    "Home Loan",
    "Loan Against Property (LAP)",
    "Business Loan",
    "Car Loan",
  ]) {
    await sql`INSERT INTO loan_types (loan_type) VALUES (${lt}) ON CONFLICT DO NOTHING`;
  }

  // 3. Ensure lead statuses
  const statuses = [
    ["Lead Created", 1, false],
    ["Login", 2, false],
    ["Sanction", 3, false],
    ["Disbursal", 4, false],
    ["Legal & Technical", 5, false],
    ["Transaction", 6, false],
    ["PDD Clearance", 7, false],
    ["Rejected", 99, true],
  ];
  for (const [name, order, terminal] of statuses) {
    await sql`
      INSERT INTO lead_statuses (lead_status, stage_order, is_terminal)
      VALUES (${name}, ${order}, ${terminal})
      ON CONFLICT (lead_status) DO UPDATE
      SET stage_order = EXCLUDED.stage_order, is_terminal = EXCLUDED.is_terminal
    `;
  }

  // 4. Import banks from ALL BANK LIST.xlsx
  const excelPath = path.join(process.cwd(), "ALL BANK LIST.xlsx");
  const wb = XLSX.readFile(excelPath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
  const bankNames = [
    ...new Set(
      rows
        .slice(1)
        .map((r) => String(r[0] || "").trim())
        .filter(Boolean)
    ),
  ];

  for (const bankName of bankNames) {
    await sql`INSERT INTO banks (bank_name) VALUES (${bankName}) ON CONFLICT (bank_name) DO NOTHING`;
  }
  console.log(`✅ Seeded ${bankNames.length} banks from ALL BANK LIST.xlsx`);

  // 5. Fetch role IDs
  const roleRows = await sql`SELECT id, role_name FROM roles`;
  const roleMap = Object.fromEntries(roleRows.map((r) => [r.role_name, r.id]));

  if (!roleMap.admin || !roleMap.user || !roleMap.channel_partner) {
    throw new Error("Required roles missing — run docs.sql first");
  }

  // 6. Seed 1 Admin
  const adminHash = await bcrypt.hash(ACCOUNTS.admin.password, 12);
  await sql`
    INSERT INTO users (name, email, password_hash, role_id)
    VALUES (${ACCOUNTS.admin.name}, ${ACCOUNTS.admin.email}, ${adminHash}, ${roleMap.admin})
    ON CONFLICT (email) DO NOTHING
  `;

  // 7. Seed 1 Channel Partner
  const cpHash = await bcrypt.hash(ACCOUNTS.channelPartner.password, 12);
  await sql`
    INSERT INTO users (name, email, password_hash, role_id, mobile_no, gender, pan_card, address)
    VALUES (
      ${ACCOUNTS.channelPartner.name},
      ${ACCOUNTS.channelPartner.email},
      ${cpHash},
      ${roleMap.channel_partner},
      ${ACCOUNTS.channelPartner.mobile_no},
      ${ACCOUNTS.channelPartner.gender},
      ${ACCOUNTS.channelPartner.pan_card},
      ${ACCOUNTS.channelPartner.location}
    )
    ON CONFLICT (email) DO NOTHING
  `;

  const cpRows = await sql`SELECT id FROM users WHERE email = ${ACCOUNTS.channelPartner.email} LIMIT 1`;
  const cpId = cpRows[0]?.id;

  // 8. Seed 1 User (with the seeded Channel Partner assigned)
  const userHash = await bcrypt.hash(ACCOUNTS.user.password, 12);
  const assignedIds = cpId ? [cpId] : [];
  await sql`
    INSERT INTO users (name, email, password_hash, role_id, mobile_no, gender, assigned_cp_ids)
    VALUES (
      ${ACCOUNTS.user.name},
      ${ACCOUNTS.user.email},
      ${userHash},
      ${roleMap.user},
      ${ACCOUNTS.user.mobile_no},
      ${ACCOUNTS.user.gender},
      ${assignedIds}::uuid[]
    )
    ON CONFLICT (email) DO NOTHING
  `;

  console.log(`✅ Admin seeded: ${ACCOUNTS.admin.email} / ${ACCOUNTS.admin.password}`);
  console.log(`✅ User seeded: ${ACCOUNTS.user.email} / ${ACCOUNTS.user.password}`);
  console.log(`✅ Channel Partner seeded: ${ACCOUNTS.channelPartner.email} / ${ACCOUNTS.channelPartner.password}`);
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
