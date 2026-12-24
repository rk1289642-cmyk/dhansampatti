DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
-- ============================================================
--  Dhansampatti Finance — Neon DB Schema & Seed
--  Run once on a fresh empty database to create an exact replica
--  with deterministic IDs for roles, loan_types, lead_statuses,
--  banks, and 4 default users (1 per role).
--
--  SECURITY NOTE:
--    Plaintext credentials are NEVER stored in this file or Git.
--    Store local credentials in .env.local (gitignored via .env*).
--    See .env.example for the credential variable template.
-- ============================================================

-- ── 1. Roles ─────────────────────────────────────────────────
CREATE TABLE roles (
  id         SERIAL PRIMARY KEY,
  role_name  VARCHAR(50) NOT NULL UNIQUE
);

INSERT INTO roles (id, role_name) VALUES
  (1, 'admin'),
  (2, 'user'),
  (3, 'channel_partner'),
  (4, 'sub_dsa');

SELECT setval(pg_get_serial_sequence('roles', 'id'), 4, TRUE);

-- ── 2. Users ─────────────────────────────────────────────────
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(150)        NOT NULL,
  email             VARCHAR(255)        NOT NULL UNIQUE,
  password_hash     TEXT                NOT NULL,
  address           TEXT,
  gender            VARCHAR(10),                         -- 'male' | 'female' | 'other'
  cp_email          VARCHAR(255),                        -- Office / CP email (optional)
  pan_card          VARCHAR(10),                         -- 10-char PAN
  role_id           INT                 NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  mobile_no         VARCHAR(15),                         -- 10-digit Indian mobile number
  dob               DATE,                                -- Date of birth (18+)
  aadhar_no         VARCHAR(12),                         -- 12-digit Aadhaar number
  bank_name         VARCHAR(255),                        -- Bank name from banks table
  account_no        VARCHAR(30),                         -- Bank account number
  ifsc_code         VARCHAR(11),                         -- 11-char IFSC code
  office_address    TEXT,                                -- Full office address
  pin_code          VARCHAR(6),                          -- 6-digit PIN code
  assigned_cp_ids   UUID[]              NOT NULL DEFAULT '{}', -- Assigned Channel Partner IDs (for 'user' / 'sub_dsa')
  parent_cp_id      UUID                REFERENCES users(id) ON DELETE RESTRICT, -- Parent Channel Partner (for 'sub_dsa')
  avatar_data       BYTEA,                               -- 128x128 JPEG profile picture (<= 30 KB)
  avatar_updated_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);

-- ── 3. Loan Types ────────────────────────────────────────────
CREATE TABLE loan_types (
  id         SERIAL PRIMARY KEY,
  loan_type  VARCHAR(100) NOT NULL UNIQUE
);

INSERT INTO loan_types (id, loan_type) VALUES
  (1, 'Personal Loan'),
  (2, 'Home Loan'),
  (3, 'Loan Against Property (LAP)'),
  (4, 'Business Loan'),
  (5, 'Car Loan');

SELECT setval(pg_get_serial_sequence('loan_types', 'id'), 5, TRUE);

-- ── 4. Lead Statuses ─────────────────────────────────────────
CREATE TABLE lead_statuses (
  id           SERIAL PRIMARY KEY,
  lead_status  VARCHAR(100) NOT NULL UNIQUE,
  stage_order  INT          NOT NULL DEFAULT 0,          -- for pipeline ordering
  is_terminal  BOOLEAN      NOT NULL DEFAULT FALSE       -- no further progression
);

INSERT INTO lead_statuses (id, lead_status, stage_order, is_terminal) VALUES
  (1, 'Lead Created',      1,  FALSE),
  (2, 'Login',             2,  FALSE),
  (3, 'Sanction',          3,  FALSE),
  (4, 'Disbursal',         4,  FALSE),
  (5, 'Rejected',          99, TRUE),
  (6, 'Legal & Technical', 5,  FALSE),                   -- Home Loan / LAP only
  (7, 'Transaction',       6,  FALSE),                   -- Home Loan / LAP only
  (8, 'PDD Clearance',     7,  FALSE);                   -- Home Loan / LAP only

SELECT setval(pg_get_serial_sequence('lead_statuses', 'id'), 8, TRUE);

-- ── 5. Banks (from ALL BANK LIST.xlsx) ───────────────────────
CREATE TABLE banks (
  id        SERIAL PRIMARY KEY,
  bank_name VARCHAR(255) NOT NULL UNIQUE
);

INSERT INTO banks (id, bank_name) VALUES
  (1,   '(HomeVille Group) Creditworld Pvt Ltd'),
  (2,   'Aadhar Housing Finance'),
  (3,   'Aavas Financiers Limited'),
  (4,   'ABFL DIGITAL'),
  (5,   'ABFL OD'),
  (6,   'ABFL OD EMERGING'),
  (7,   'ABFL PL'),
  (8,   'ABFL PL EMERGING'),
  (9,   'Abhi Loan (KNAB Finance Advisors Pvt Ltd)'),
  (10,  'Adani Housing Finance Pvt Ltd'),
  (11,  'Aditya Birla Capital Ltd'),
  (12,  'Aditya Birla Housing Finance'),
  (13,  'Aeon Credit Service India Pvt Ltd'),
  (14,  'Agrim Housing Finance Pvt Ltd'),
  (15,  'Ambit Finvest Pvt Ltd/Volition Credit & Holdings Pvt Ltd'),
  (16,  'Anand Rathi'),
  (17,  'ARKA Fincap Ltd'),
  (18,  'Art Housing Finance India Limited'),
  (19,  'AU Small Finance Bank'),
  (20,  'Auxilo Finserv Pvt Ltd'),
  (21,  'Avanse Financial Services Ltd'),
  (22,  'Axis Bank'),
  (23,  'Axis Bank - ASHA'),
  (24,  'Axis Bank - SBB Product'),
  (25,  'Axis Bank (Bharat Banking)'),
  (26,  'Axis Bank (Connector)'),
  (27,  'AXIS BANK Bang/Hyd/Guj'),
  (28,  'Axis Bank Digital'),
  (29,  'AXIS BANK LEAD BASE'),
  (30,  'AXIS BANK OTHER'),
  (31,  'Axis Finance'),
  (32,  'AXIS FINANCE Cat - C (PL/OD)'),
  (33,  'AXIS FINANCE OD'),
  (34,  'AXIS FINANCE PL'),
  (35,  'Bajaj Finance Ltd (Secured Product)'),
  (36,  'Bajaj Finserv'),
  (37,  'BAJAJ GROWTH'),
  (38,  'Bajaj Housing Finance Ltd'),
  (39,  'BAJAJ MTS'),
  (40,  'BAJAJ ONLINE -PPL AND PS 1'),
  (41,  'BAJAJ PRIME'),
  (42,  'BAJAJ RDI'),
  (43,  'BAJAJ RURAL'),
  (44,  'BANDHAN'),
  (45,  'Bandhan Bank Ltd'),
  (46,  'Bank of Baroda'),
  (47,  'Bank of India'),
  (48,  'Bank of Maharashtra'),
  (49,  'Bhanix Finance & Investment Limited (Cashe)'),
  (50,  'Bluebear Technology Pvt Ltd (Propelld)'),
  (51,  'Canara Bank'),
  (52,  'Capital India Finance Limited'),
  (53,  'Capri Global Capital Limited'),
  (54,  'Capri Global Housing Finance Limited'),
  (55,  'Car Dekho (Ruppy) finance'),
  (56,  'Catholic Syrian Bank'),
  (57,  'Cent Bank Home Finance Ltd'),
  (58,  'Central Bank of India'),
  (59,  'Centrum Housing Finance Ltd'),
  (60,  'Chola Mandalam Bank'),
  (61,  'CHOLA OD PL'),
  (62,  'Clix Capital'),
  (63,  'CREDIT SAISON'),
  (64,  'Credit Saison India'),
  (65,  'CSL Finance'),
  (66,  'DBS'),
  (67,  'DCB'),
  (68,  'Deutsche Bank'),
  (69,  'DMI Housing Finance Pvt Ltd'),
  (70,  'Easy Home Finance Ltd'),
  (71,  'Edelweiss (Nido)'),
  (72,  'Equitas Finance'),
  (73,  'Fasttrack Housing Finance Pvt Ltd'),
  (74,  'Fedbank/Fedfina Financial Services Ltd'),
  (75,  'Federal Bank'),
  (76,  'FI (Epifi Technologies)'),
  (77,  'Finnable'),
  (78,  'Finsol Code'),
  (79,  'FINZY'),
  (80,  'Flexi Loans'),
  (81,  'FT Cash'),
  (82,  'Fullerton'),
  (83,  'Fullerton India Home Finance (Grihashakti)'),
  (84,  'FULLERTON TIER 1 & 2'),
  (85,  'FULLERTON TIER 3 & 4'),
  (86,  'Fusion Finance Ltd (Fittr)'),
  (87,  'GIC'),
  (88,  'Godrej Housing Finance'),
  (89,  'Grihum Housing Finance Limited'),
  (90,  'Growth Source Financial Technologies (Protium Finance Ltd)'),
  (91,  'HDB Financial Services'),
  (92,  'HDFC Bank'),
  (93,  'HDFC Bank (Emerging)'),
  (94,  'HDFC BANK Bang/Hyd/Guj'),
  (95,  'HDFC BANK OTHER'),
  (96,  'HDFC Consulting'),
  (97,  'HDFC Credila'),
  (98,  'HDFC Govt Bang/Hyd/Guj'),
  (99,  'HDFC PRIME'),
  (100, 'HDFC PRIME GOVT'),
  (101, 'Hero Fincorp'),
  (102, 'Hero Housing Finance'),
  (103, 'Hinduja Housing Finance Limited'),
  (104, 'Hinduja Leyland Finance Limited'),
  (105, 'Home Credit India Finance Pvt Ltd'),
  (106, 'Home First Finance Company'),
  (107, 'Homeshree Housing Finance Ltd'),
  (108, 'HSBC'),
  (109, 'ICICI ARMED FORCES'),
  (110, 'ICICI AWS'),
  (111, 'ICICI Bank'),
  (112, 'ICICI BANK  <12 MONTHS TENURE'),
  (113, 'ICICI Bank - Digital'),
  (114, 'ICICI Bank (Connector Code)'),
  (115, 'ICICI Bank (DST) - Ghaziabad Only'),
  (116, 'ICICI Bank (DST) - Pune Only'),
  (117, 'ICICI Home Finance'),
  (118, 'IDBI Bank'),
  (119, 'IDFC'),
  (120, 'IDFC First Bank'),
  (121, 'IIFL'),
  (122, 'IIFL-DST'),
  (123, 'Incred'),
  (124, 'IndiaBulls'),
  (125, 'IndiaBulls (DSA)'),
  (126, 'Indian Bank'),
  (127, 'Indian Overseas Bank'),
  (128, 'INDIFI'),
  (129, 'Indostar'),
  (130, 'INDUSIND'),
  (131, 'IndusInd Bank'),
  (132, 'INDUSIND CAT C1000/CAT C'),
  (133, 'INDUSIND GOVT'),
  (134, 'J & K Bank (Delhi)'),
  (135, 'Jana Small Finance Bank Ltd'),
  (136, 'Jio Finance'),
  (137, 'JM Financials Products Ltd'),
  (138, 'Karur Vysya Bank'),
  (139, 'KIFS Housing Finance Limited'),
  (140, 'Kogta Financial (India) Ltd'),
  (141, 'Kotak (Commercial) RBG verticle'),
  (142, 'Kotak Agri'),
  (143, 'Kotak Bank'),
  (144, 'KOTAK OD'),
  (145, 'KOTAK PL'),
  (146, 'Kotak Prime'),
  (147, 'Kotak Wholesale Business Banking (SME)'),
  (148, 'Krazybee Services Private Limited'),
  (149, 'L&T'),
  (150, 'L&T Consulting'),
  (151, 'L&T Finance'),
  (152, 'L&T Finance (Connector)'),
  (153, 'Lending Kart'),
  (154, 'LIC Housing Finance Ltd'),
  (155, 'M Capital (Ditya Finance Pvt Ltd)'),
  (156, 'Mahindra Financial Services Ltd'),
  (157, 'Mahindra Rural Home Finance Ltd'),
  (158, 'Manappuram Finance Ltd'),
  (159, 'Mangal Credit & Fincorp Ltd'),
  (160, 'MAS Financial Services Ltd'),
  (161, 'MAS Rural Housing'),
  (162, 'Moneywide (My Loancare Ventures Pvt Ltd)'),
  (163, 'Motilal Oswal Home Finance Ltd (MOHFL)'),
  (164, 'MUTHOOT'),
  (165, 'Muthoot Finance Ltd'),
  (166, 'Muthoot Fincorp Ltd'),
  (167, 'Muthoot HomeFin (INDIA) Ltd'),
  (168, 'Muthoot Housing Finance Ltd'),
  (169, 'Navi Fintech Pvt Ltd'),
  (170, 'Neo Growth'),
  (171, 'Nivara Home Finance Ltd'),
  (172, 'Niyogin Fintech Ltd'),
  (173, 'Northern Arc Capital'),
  (174, 'Open Financial Technologies Pvt Ltd'),
  (175, 'PAYSENSE'),
  (176, 'PIRAMAL'),
  (177, 'Piramal Housing Finance'),
  (178, 'Piramal Housing Finance (DST)'),
  (179, 'PNB Cards & Services'),
  (180, 'PNB Home Finance Ltd (PNBHFL)'),
  (181, 'PNB Home Finance Ltd (PNBHFL) - DST'),
  (182, 'POONAWALLA'),
  (183, 'Poonawalla Finance'),
  (184, 'Profectus Capital'),
  (185, 'Punjab & Sindh Bank'),
  (186, 'Punjab National Bank'),
  (187, 'Ratnaafin Capital Pvt Ltd'),
  (188, 'Rattanindia Finance Pvt Ltd'),
  (189, 'RBL Bank'),
  (190, 'REPCO Home Finance'),
  (191, 'Roha Housing Finance'),
  (192, 'Rupeek (GL)'),
  (193, 'Sammaan Capital (Square Yards Consulting)'),
  (194, 'Saraswat Bank'),
  (195, 'Saraswat Bank (CCBG)'),
  (196, 'Satin Housing Finance'),
  (197, 'SBM'),
  (198, 'SBM Bank (State Bank of Mauritius)'),
  (199, 'Shinhan Bank'),
  (200, 'SHRIRAM FINANCE'),
  (201, 'Shriram Finance Limited'),
  (202, 'Shriram Housing Finance Ltd'),
  (203, 'Shubh Loan'),
  (204, 'Shubham Finance'),
  (205, 'SMC Finance/Moneywise Financial Service Pvt Ltd'),
  (206, 'SME Corner (Digikredit)'),
  (207, 'South Indian Bank Ltd'),
  (208, 'SRG Housing Finance Limited'),
  (209, 'SSA Finserv Private Limited'),
  (210, 'Standard Chartered Bank (SCB)'),
  (211, 'State Bank of India (SBI)'),
  (212, 'State Bank of India (SBI) - Lucknow'),
  (213, 'State Bank of India Capital (SBI Caps) - DST'),
  (214, 'Sundaram Home Finance Ltd'),
  (215, 'Suryoday Small Finance Bank Ltd'),
  (216, 'Svatantra Micro Housing Finance'),
  (217, 'TATA CAPITAL >12 MONTHS TENURE'),
  (218, 'Tata Capital Financial Services Ltd'),
  (219, 'Tata Capital Financial Services Ltd (Digital)'),
  (220, 'TATA CAPITAL OD'),
  (221, 'TATA CAPITAL PL'),
  (222, 'Tata Housing Finance Ltd (DSA)'),
  (223, 'Tata Housing Finance Ltd (DST)'),
  (224, 'Tezzract Fintech Pvt Ltd'),
  (225, 'UGRO Capital'),
  (226, 'Ujjivan Small Finance Bank'),
  (227, 'UMEED Housing Finance Co. Ltd'),
  (228, 'Union Bank of India (Delhi)'),
  (229, 'Union Bank of India (Mumbai)'),
  (230, 'United Capital (United Commerce)'),
  (231, 'Unity Small Finance Bank/Centrum Direct Ltd'),
  (232, 'UPF Ltd'),
  (233, 'UPWARDS'),
  (234, 'Upwards Fintech Services Pvt Ltd'),
  (235, 'UTKARSH'),
  (236, 'Utkarsh Bank'),
  (237, 'Varthana Finance'),
  (238, 'Vastu Housing Finance Corporation Ltd'),
  (239, 'Veritas Finance Limited'),
  (240, 'Whizdm Innovations Pvt Ltd (Moneyview)'),
  (241, 'Yes Bank (DSA)'),
  (242, 'Yes Bank (DST)'),
  (243, 'YES BANK OWN'),
  (244, 'YES BANK SILVER'),
  (245, 'Zip Loan');

SELECT setval(pg_get_serial_sequence('banks', 'id'), 245, TRUE);

-- ── 6. Leads ─────────────────────────────────────────────────
CREATE TABLE leads (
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

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── 7. Lead Comments ─────────────────────────────────────────
CREATE TABLE lead_comments (
  id              SERIAL PRIMARY KEY,
  lead_id         UUID         NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  user_id         UUID         NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  comment_text    TEXT         NOT NULL,
  new_status_id   INT          REFERENCES lead_statuses(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── 8. Indexes ───────────────────────────────────────────────
CREATE INDEX idx_leads_cp_id              ON leads (cp_id);
CREATE INDEX idx_leads_created_by         ON leads (created_by);
CREATE INDEX idx_leads_status_id          ON leads (status_id);
CREATE INDEX idx_leads_loan_type_id       ON leads (loan_type_id);
CREATE INDEX idx_leads_created_at         ON leads (created_at DESC);
CREATE INDEX idx_leads_phone              ON leads (phone);
CREATE INDEX idx_leads_occupation         ON leads (occupation);
CREATE INDEX idx_leads_location           ON leads (location);
CREATE INDEX idx_leads_scheduled_at       ON leads (scheduled_at) WHERE scheduled_at IS NOT NULL;
CREATE INDEX idx_leads_full_name          ON leads USING gin(to_tsvector('simple', full_name));
CREATE INDEX idx_users_role_id            ON users (role_id);
CREATE INDEX idx_users_email              ON users (email);
CREATE INDEX idx_users_assigned_cp_ids    ON users USING gin (assigned_cp_ids);
CREATE INDEX idx_users_parent_cp_id       ON users (parent_cp_id) WHERE parent_cp_id IS NOT NULL;
CREATE INDEX idx_lead_comments_lead_id    ON lead_comments (lead_id);
CREATE INDEX idx_lead_comments_created_at ON lead_comments (created_at DESC);

-- ── 9. Row Level Security (RLS) ──────────────────────────────
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY leads_admin_all ON leads
  AS PERMISSIVE FOR ALL
  USING (current_setting('app.current_role', TRUE) = 'admin');

CREATE POLICY leads_cp_own ON leads
  AS PERMISSIVE FOR ALL
  USING (
    current_setting('app.current_role', TRUE) = 'channel_partner'
    AND cp_id = current_setting('app.current_user_id', TRUE)::uuid
  );

CREATE POLICY users_admin_all ON users
  AS PERMISSIVE FOR ALL
  USING (current_setting('app.current_role', TRUE) = 'admin');

CREATE POLICY users_cp_self ON users
  AS PERMISSIVE FOR SELECT
  USING (
    current_setting('app.current_role', TRUE) = 'channel_partner'
    AND id = current_setting('app.current_user_id', TRUE)::uuid
  );

-- ── 10. Seed Data — 4 Default Users (1 per role) ─────────────
-- Only bcrypt cost-12 password hashes are stored here; plaintext
-- credentials live in .env.local (gitignored via .env*).

INSERT INTO users (name, email, password_hash, role_id)
VALUES (
  'Super Admin',
  'admin@dhansampatti.com',
  '$2b$12$MgFMSxuHyMZuGcLvuWuDvOJ7ohksCY0DKE6Bamk/FvaHUl3Y.3NYy',
  1
);

INSERT INTO users (name, email, password_hash, role_id, mobile_no, gender, pan_card, address)
VALUES (
  'Default Channel Partner',
  'cp@dhansampatti.com',
  '$2b$12$GcEjKyVY2j46iZaWaAYYjeFUyZFHsRy76AVjBp3GRLN23J3.1OITK',
  3,
  '9876543210',
  'female',
  'ABCDE1234F',
  'Bengaluru'
);

INSERT INTO users (name, email, password_hash, role_id, mobile_no, gender, assigned_cp_ids)
VALUES (
  'Default User',
  'user@dhansampatti.com',
  '$2b$12$HGoLMmbzipEy6yWWaYqFLuaYX6S/omrBcRgsZeCjtp35VFyTe9b3G',
  2,
  '9876543211',
  'male',
  ARRAY[(SELECT id FROM users WHERE email = 'cp@dhansampatti.com')]::uuid[]
);

INSERT INTO users (name, email, password_hash, role_id, mobile_no, gender, parent_cp_id, assigned_cp_ids)
VALUES (
  'Default Sub-DSA',
  'subdsa@dhansampatti.com',
  '$2b$12$mRWzrZiv8R6hmHA9t.zyqug3GmrfMiPy0zjZF2sLt6t0lInIGzqtG',
  4,
  '9876543212',
  'male',
  (SELECT id FROM users WHERE email = 'cp@dhansampatti.com'),
  ARRAY[(SELECT id FROM users WHERE email = 'cp@dhansampatti.com')]::uuid[]
);
INSERT INTO loan_types (id, loan_type) VALUES
  (, 'Machinery Loan');