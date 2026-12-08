-- ============================================================
--  Dhansampatti Finance — Consolidated Neon DB Schema
--  Summarizes all SQL from docs_sql in chronological order:
--    1. docs_sql/docs.sql (Core schema, triggers, indexes, RLS)
--    2. docs_sql/migration_2026_06_29.sql (User KYC/bank/address, Lead profile)
--    3. docs_sql/migration_2026_08_14_comments.sql (lead_comments timeline)
--    4. docs_sql/migration_add_platform_admin.sql (superseded by 'user' role)
--    5. docs_sql/migration_2026_12_08_user_role_banks.sql ('user' role, assigned_cp_ids, nullable cp_id, scheduled_at, banks)
--    6. docs_sql/migration_2026_12_09_subdsa_avatar.sql ('sub_dsa' role, parent_cp_id, avatar_data BLOB)
--  Idempotent: safe to run on fresh or existing databases.
-- ============================================================

-- ── 1. Roles ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roles (
  id         SERIAL PRIMARY KEY,
  role_name  VARCHAR(50) NOT NULL UNIQUE   -- 'admin' | 'user' | 'sub_dsa' | 'channel_partner'
);

INSERT INTO roles (role_name) VALUES ('admin'), ('user'), ('sub_dsa'), ('channel_partner')
  ON CONFLICT DO NOTHING;

-- ── 2. Users ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(150)        NOT NULL,
  email           VARCHAR(255)        NOT NULL UNIQUE,
  password_hash   TEXT                NOT NULL,
  address         TEXT,
  gender          VARCHAR(10),                         -- 'male' | 'female' | 'other'
  cp_email        VARCHAR(255),                        -- Office / CP email (optional)
  pan_card        VARCHAR(10),                         -- 10-char PAN
  role_id         INT                 NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  mobile_no       VARCHAR(15),                         -- 10-digit Indian mobile number
  dob             DATE,                                -- Date of birth (18+)
  aadhar_no       VARCHAR(12),                         -- 12-digit Aadhaar number
  bank_name       VARCHAR(255),                        -- Bank name from banks table
  account_no      VARCHAR(30),                         -- Bank account number
  ifsc_code       VARCHAR(11),                         -- 11-char IFSC code
  office_address  TEXT,                                -- Full office address
  pin_code        VARCHAR(6),                          -- 6-digit PIN code
  assigned_cp_ids UUID[]              NOT NULL DEFAULT '{}', -- Assigned Channel Partner IDs (only populated for 'user' role)
  parent_cp_id    UUID                REFERENCES users(id) ON DELETE RESTRICT, -- Parent Channel Partner (for 'sub_dsa' role)
  avatar_data     BYTEA,                                   -- 128x128 JPEG profile picture (<= 30 KB)
  avatar_updated_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);

-- Ensure additive columns exist on upgrades
ALTER TABLE users ADD COLUMN IF NOT EXISTS mobile_no       VARCHAR(15);
ALTER TABLE users ADD COLUMN IF NOT EXISTS dob             DATE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS aadhar_no       VARCHAR(12);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_name       VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_no      VARCHAR(30);
ALTER TABLE users ADD COLUMN IF NOT EXISTS ifsc_code       VARCHAR(11);
ALTER TABLE users ADD COLUMN IF NOT EXISTS office_address  TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_code        VARCHAR(6);
ALTER TABLE users ADD COLUMN IF NOT EXISTS assigned_cp_ids UUID[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_cp_id    UUID REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_data     BYTEA;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_updated_at TIMESTAMPTZ;

-- Migrate any legacy platform_admin rows to 'user'
UPDATE users
SET role_id = (SELECT id FROM roles WHERE role_name = 'user' LIMIT 1)
WHERE role_id = (SELECT id FROM roles WHERE role_name = 'platform_admin' LIMIT 1);
DELETE FROM roles WHERE role_name = 'platform_admin';

-- ── 3. Loan Types ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS loan_types (
  id         SERIAL PRIMARY KEY,
  loan_type  VARCHAR(100) NOT NULL UNIQUE
);

INSERT INTO loan_types (loan_type) VALUES
  ('Personal Loan'),
  ('Home Loan'),
  ('Loan Against Property (LAP)'),
  ('Business Loan'),
  ('Car Loan')
ON CONFLICT DO NOTHING;

-- ── 4. Lead Statuses ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lead_statuses (
  id           SERIAL PRIMARY KEY,
  lead_status  VARCHAR(100) NOT NULL UNIQUE,
  stage_order  INT          NOT NULL DEFAULT 0,      -- for pipeline ordering
  is_terminal  BOOLEAN      NOT NULL DEFAULT FALSE   -- no further progression
);

INSERT INTO lead_statuses (lead_status, stage_order, is_terminal) VALUES
  ('Lead Created',      1, FALSE),
  ('Login',             2, FALSE),
  ('Sanction',          3, FALSE),
  ('Disbursal',         4, FALSE),
  ('Rejected',          99, TRUE),
  ('Legal & Technical', 5, FALSE),    -- Home Loan / LAP only
  ('Transaction',       6, FALSE),    -- Home Loan / LAP only
  ('PDD Clearance',     7, FALSE)     -- Home Loan / LAP only
ON CONFLICT (lead_status) DO UPDATE
  SET stage_order = EXCLUDED.stage_order,
      is_terminal = EXCLUDED.is_terminal;

-- ── 5. Banks (from ALL BANK LIST.xlsx) ───────────────────────
CREATE TABLE IF NOT EXISTS banks (
  id        SERIAL PRIMARY KEY,
  bank_name VARCHAR(255) NOT NULL UNIQUE
);

INSERT INTO banks (bank_name) VALUES
  ('(HomeVille Group) Creditworld Pvt Ltd'),
  ('Aadhar Housing Finance'),
  ('Aavas Financiers Limited'),
  ('ABFL DIGITAL'),
  ('ABFL OD'),
  ('ABFL OD EMERGING'),
  ('ABFL PL'),
  ('ABFL PL EMERGING'),
  ('Abhi Loan (KNAB Finance Advisors Pvt Ltd)'),
  ('Adani Housing Finance Pvt Ltd'),
  ('Aditya Birla Capital Ltd'),
  ('Aditya Birla Housing Finance'),
  ('Aeon Credit Service India Pvt Ltd'),
  ('Agrim Housing Finance Pvt Ltd'),
  ('Ambit Finvest Pvt Ltd/Volition Credit & Holdings Pvt Ltd'),
  ('Anand Rathi'),
  ('ARKA Fincap Ltd'),
  ('Art Housing Finance India Limited'),
  ('AU Small Finance Bank'),
  ('Auxilo Finserv Pvt Ltd'),
  ('Avanse Financial Services Ltd'),
  ('Axis Bank'),
  ('Axis Bank - ASHA'),
  ('Axis Bank - SBB Product'),
  ('Axis Bank (Bharat Banking)'),
  ('Axis Bank (Connector)'),
  ('AXIS BANK Bang/Hyd/Guj'),
  ('Axis Bank Digital'),
  ('AXIS BANK LEAD BASE'),
  ('AXIS BANK OTHER'),
  ('Axis Finance'),
  ('AXIS FINANCE Cat - C (PL/OD)'),
  ('AXIS FINANCE OD'),
  ('AXIS FINANCE PL'),
  ('Bajaj Finance Ltd (Secured Product)'),
  ('Bajaj Finserv'),
  ('BAJAJ GROWTH'),
  ('Bajaj Housing Finance Ltd'),
  ('BAJAJ MTS'),
  ('BAJAJ ONLINE -PPL AND PS 1'),
  ('BAJAJ PRIME'),
  ('BAJAJ RDI'),
  ('BAJAJ RURAL'),
  ('BANDHAN'),
  ('Bandhan Bank Ltd'),
  ('Bank of Baroda'),
  ('Bank of India'),
  ('Bank of Maharashtra'),
  ('Bhanix Finance & Investment Limited (Cashe)'),
  ('Bluebear Technology Pvt Ltd (Propelld)'),
  ('Canara Bank'),
  ('Capital India Finance Limited'),
  ('Capri Global Capital Limited'),
  ('Capri Global Housing Finance Limited'),
  ('Car Dekho (Ruppy) finance'),
  ('Catholic Syrian Bank'),
  ('Cent Bank Home Finance Ltd'),
  ('Central Bank of India'),
  ('Centrum Housing Finance Ltd'),
  ('Chola Mandalam Bank'),
  ('CHOLA OD PL'),
  ('Clix Capital'),
  ('CREDIT SAISON'),
  ('Credit Saison India'),
  ('CSL Finance'),
  ('DBS'),
  ('DCB'),
  ('Deutsche Bank'),
  ('DMI Housing Finance Pvt Ltd'),
  ('Easy Home Finance Ltd'),
  ('Edelweiss (Nido)'),
  ('Equitas Finance'),
  ('Fasttrack Housing Finance Pvt Ltd'),
  ('Fedbank/Fedfina Financial Services Ltd'),
  ('Federal Bank'),
  ('FI (Epifi Technologies)'),
  ('Finnable'),
  ('Finsol Code'),
  ('FINZY'),
  ('Flexi Loans'),
  ('FT Cash'),
  ('Fullerton'),
  ('Fullerton India Home Finance (Grihashakti)'),
  ('FULLERTON TIER 1 & 2'),
  ('FULLERTON TIER 3 & 4'),
  ('Fusion Finance Ltd (Fittr)'),
  ('GIC'),
  ('Godrej Housing Finance'),
  ('Grihum Housing Finance Limited'),
  ('Growth Source Financial Technologies (Protium Finance Ltd)'),
  ('HDB Financial Services'),
  ('HDFC Bank'),
  ('HDFC Bank (Emerging)'),
  ('HDFC BANK Bang/Hyd/Guj'),
  ('HDFC BANK OTHER'),
  ('HDFC Consulting'),
  ('HDFC Credila'),
  ('HDFC Govt Bang/Hyd/Guj'),
  ('HDFC PRIME'),
  ('HDFC PRIME GOVT'),
  ('Hero Fincorp'),
  ('Hero Housing Finance'),
  ('Hinduja Housing Finance Limited'),
  ('Hinduja Leyland Finance Limited'),
  ('Home Credit India Finance Pvt Ltd'),
  ('Home First Finance Company'),
  ('Homeshree Housing Finance Ltd'),
  ('HSBC'),
  ('ICICI ARMED FORCES'),
  ('ICICI AWS'),
  ('ICICI Bank'),
  ('ICICI BANK  <12 MONTHS TENURE'),
  ('ICICI Bank - Digital'),
  ('ICICI Bank (Connector Code)'),
  ('ICICI Bank (DST) - Ghaziabad Only'),
  ('ICICI Bank (DST) - Pune Only'),
  ('ICICI Home Finance'),
  ('IDBI Bank'),
  ('IDFC'),
  ('IDFC First Bank'),
  ('IIFL'),
  ('IIFL-DST'),
  ('Incred'),
  ('IndiaBulls'),
  ('IndiaBulls (DSA)'),
  ('Indian Bank'),
  ('Indian Overseas Bank'),
  ('INDIFI'),
  ('Indostar'),
  ('INDUSIND'),
  ('IndusInd Bank'),
  ('INDUSIND CAT C1000/CAT C'),
  ('INDUSIND GOVT'),
  ('J & K Bank (Delhi)'),
  ('Jana Small Finance Bank Ltd'),
  ('Jio Finance'),
  ('JM Financials Products Ltd'),
  ('Karur Vysya Bank'),
  ('KIFS Housing Finance Limited'),
  ('Kogta Financial (India) Ltd'),
  ('Kotak (Commercial) RBG verticle'),
  ('Kotak Agri'),
  ('Kotak Bank'),
  ('KOTAK OD'),
  ('KOTAK PL'),
  ('Kotak Prime'),
  ('Kotak Wholesale Business Banking (SME)'),
  ('Krazybee Services Private Limited'),
  ('L&T'),
  ('L&T Consulting'),
  ('L&T Finance'),
  ('L&T Finance (Connector)'),
  ('Lending Kart'),
  ('LIC Housing Finance Ltd'),
  ('M Capital (Ditya Finance Pvt Ltd)'),
  ('Mahindra Financial Services Ltd'),
  ('Mahindra Rural Home Finance Ltd'),
  ('Manappuram Finance Ltd'),
  ('Mangal Credit & Fincorp Ltd'),
  ('MAS Financial Services Ltd'),
  ('MAS Rural Housing'),
  ('Moneywide (My Loancare Ventures Pvt Ltd)'),
  ('Motilal Oswal Home Finance Ltd (MOHFL)'),
  ('MUTHOOT'),
  ('Muthoot Finance Ltd'),
  ('Muthoot Fincorp Ltd'),
  ('Muthoot HomeFin (INDIA) Ltd'),
  ('Muthoot Housing Finance Ltd'),
  ('Navi Fintech Pvt Ltd'),
  ('Neo Growth'),
  ('Nivara Home Finance Ltd'),
  ('Niyogin Fintech Ltd'),
  ('Northern Arc Capital'),
  ('Open Financial Technologies Pvt Ltd'),
  ('PAYSENSE'),
  ('PIRAMAL'),
  ('Piramal Housing Finance'),
  ('Piramal Housing Finance (DST)'),
  ('PNB Cards & Services'),
  ('PNB Home Finance Ltd (PNBHFL)'),
  ('PNB Home Finance Ltd (PNBHFL) - DST'),
  ('POONAWALLA'),
  ('Poonawalla Finance'),
  ('Profectus Capital'),
  ('Punjab & Sindh Bank'),
  ('Punjab National Bank'),
  ('Ratnaafin Capital Pvt Ltd'),
  ('Rattanindia Finance Pvt Ltd'),
  ('RBL Bank'),
  ('REPCO Home Finance'),
  ('Roha Housing Finance'),
  ('Rupeek (GL)'),
  ('Sammaan Capital (Square Yards Consulting)'),
  ('Saraswat Bank'),
  ('Saraswat Bank (CCBG)'),
  ('Satin Housing Finance'),
  ('SBM'),
  ('SBM Bank (State Bank of Mauritius)'),
  ('Shinhan Bank'),
  ('SHRIRAM FINANCE'),
  ('Shriram Finance Limited'),
  ('Shriram Housing Finance Ltd'),
  ('Shubh Loan'),
  ('Shubham Finance'),
  ('SMC Finance/Moneywise Financial Service Pvt Ltd'),
  ('SME Corner (Digikredit)'),
  ('South Indian Bank Ltd'),
  ('SRG Housing Finance Limited'),
  ('SSA Finserv Private Limited'),
  ('Standard Chartered Bank (SCB)'),
  ('State Bank of India (SBI)'),
  ('State Bank of India (SBI) - Lucknow'),
  ('State Bank of India Capital (SBI Caps) - DST'),
  ('Sundaram Home Finance Ltd'),
  ('Suryoday Small Finance Bank Ltd'),
  ('Svatantra Micro Housing Finance'),
  ('TATA CAPITAL >12 MONTHS TENURE'),
  ('Tata Capital Financial Services Ltd'),
  ('Tata Capital Financial Services Ltd (Digital)'),
  ('TATA CAPITAL OD'),
  ('TATA CAPITAL PL'),
  ('Tata Housing Finance Ltd (DSA)'),
  ('Tata Housing Finance Ltd (DST)'),
  ('Tezzract Fintech Pvt Ltd'),
  ('UGRO Capital'),
  ('Ujjivan Small Finance Bank'),
  ('UMEED Housing Finance Co. Ltd'),
  ('Union Bank of India (Delhi)'),
  ('Union Bank of India (Mumbai)'),
  ('United Capital (United Commerce)'),
  ('Unity Small Finance Bank/Centrum Direct Ltd'),
  ('UPF Ltd'),
  ('UPWARDS'),
  ('Upwards Fintech Services Pvt Ltd'),
  ('UTKARSH'),
  ('Utkarsh Bank'),
  ('Varthana Finance'),
  ('Vastu Housing Finance Corporation Ltd'),
  ('Veritas Finance Limited'),
  ('Whizdm Innovations Pvt Ltd (Moneyview)'),
  ('Yes Bank (DSA)'),
  ('Yes Bank (DST)'),
  ('YES BANK OWN'),
  ('YES BANK SILVER'),
  ('Zip Loan')
ON CONFLICT (bank_name) DO NOTHING;

-- ── 6. Leads ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS leads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name        VARCHAR(200)  NOT NULL,
  phone            VARCHAR(15)   NOT NULL UNIQUE,
  dob              DATE,
  status_id        INT           NOT NULL REFERENCES lead_statuses(id) ON DELETE RESTRICT,
  loan_number      VARCHAR(100),
  loan_type_id     INT           NOT NULL REFERENCES loan_types(id) ON DELETE RESTRICT,
  cp_id            UUID          REFERENCES users(id) ON DELETE RESTRICT,           -- NULL indicates Self lead
  created_by       UUID          NOT NULL REFERENCES users(id) ON DELETE RESTRICT,  -- who added the lead
  loan_amount      NUMERIC(15,2),
  bank_name        VARCHAR(255),
  remark           TEXT,
  login_date       DATE,
  sanction_date    DATE,
  disbursal_date   DATE,
  transaction_date DATE,
  scheduled_at     TIMESTAMPTZ,                                                     -- optional follow-up schedule
  company          VARCHAR(255),
  occupation       VARCHAR(20),                                                     -- 'salaried' | 'self_employed'
  salary           NUMERIC(15,2),
  turnover         NUMERIC(15,2),
  location         VARCHAR(255),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Ensure additive/nullable lead columns on upgrades
ALTER TABLE leads ALTER COLUMN cp_id DROP NOT NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS remark       TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS company      VARCHAR(255);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS occupation   VARCHAR(20);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS salary       NUMERIC(15,2);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS turnover     NUMERIC(15,2);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS location     VARCHAR(255);

-- Auto-update updated_at on row change
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_updated_at ON leads;
CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── 7. Lead Comments ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lead_comments (
  id              SERIAL PRIMARY KEY,
  lead_id         UUID         NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  user_id         UUID         NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  comment_text    TEXT         NOT NULL,
  new_status_id   INT          REFERENCES lead_statuses(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── 8. Indexes ───────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_leads_cp_id              ON leads (cp_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_by         ON leads (created_by);
CREATE INDEX IF NOT EXISTS idx_leads_status_id          ON leads (status_id);
CREATE INDEX IF NOT EXISTS idx_leads_loan_type_id       ON leads (loan_type_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_at         ON leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_phone              ON leads (phone);
CREATE INDEX IF NOT EXISTS idx_leads_occupation         ON leads (occupation);
CREATE INDEX IF NOT EXISTS idx_leads_location           ON leads (location);
CREATE INDEX IF NOT EXISTS idx_leads_scheduled_at       ON leads (scheduled_at) WHERE scheduled_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leads_full_name          ON leads USING gin(to_tsvector('simple', full_name));
CREATE INDEX IF NOT EXISTS idx_users_role_id            ON users (role_id);
CREATE INDEX IF NOT EXISTS idx_users_email              ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_assigned_cp_ids    ON users USING gin (assigned_cp_ids);
CREATE INDEX IF NOT EXISTS idx_users_parent_cp_id       ON users (parent_cp_id) WHERE parent_cp_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_lead_comments_lead_id    ON lead_comments (lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_comments_created_at ON lead_comments (created_at DESC);

-- ── 9. Row Level Security (RLS) ──────────────────────────────
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS leads_admin_all ON leads;
CREATE POLICY leads_admin_all ON leads
  AS PERMISSIVE FOR ALL
  USING (current_setting('app.current_role', TRUE) = 'admin');

DROP POLICY IF EXISTS leads_cp_own ON leads;
CREATE POLICY leads_cp_own ON leads
  AS PERMISSIVE FOR ALL
  USING (
    current_setting('app.current_role', TRUE) = 'channel_partner'
    AND cp_id = current_setting('app.current_user_id', TRUE)::uuid
  );

DROP POLICY IF EXISTS users_admin_all ON users;
CREATE POLICY users_admin_all ON users
  AS PERMISSIVE FOR ALL
  USING (current_setting('app.current_role', TRUE) = 'admin');

DROP POLICY IF EXISTS users_cp_self ON users;
CREATE POLICY users_cp_self ON users
  AS PERMISSIVE FOR SELECT
  USING (
    current_setting('app.current_role', TRUE) = 'channel_partner'
    AND id = current_setting('app.current_user_id', TRUE)::uuid
  );

-- ── 10. Seed Data — Admin, User, Channel Partner ─────────────
-- Default passwords (CHANGE IMMEDIATELY AFTER FIRST LOGIN):
--   Admin           : admin@dhansampatti.com / Admin@123
--   Channel Partner : cp@dhansampatti.com    / Partner@123
--   User            : user@dhansampatti.com  / User@123
INSERT INTO users (name, email, password_hash, role_id)
VALUES (
  'Super Admin',
  'admin@dhansampatti.com',
  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5oQpAP4mWyPfu',
  (SELECT id FROM roles WHERE role_name = 'admin')
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (name, email, password_hash, role_id, mobile_no)
VALUES (
  'Default Channel Partner',
  'cp@dhansampatti.com',
  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5oQpAP4mWyPfu',
  (SELECT id FROM roles WHERE role_name = 'channel_partner'),
  '9876543210'
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (name, email, password_hash, role_id, mobile_no, assigned_cp_ids)
VALUES (
  'Default User',
  'user@dhansampatti.com',
  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5oQpAP4mWyPfu',
  (SELECT id FROM roles WHERE role_name = 'user'),
  '9876543211',
  ARRAY[(SELECT id FROM users WHERE email = 'cp@dhansampatti.com')]::uuid[]
)
ON CONFLICT (email) DO NOTHING;
