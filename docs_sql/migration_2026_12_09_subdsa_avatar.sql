-- ============================================================
--  Dhansampatti Finance — Migration: 2026-12-09
--  1. Add 'sub_dsa' role
--  2. Add parent_cp_id UUID to users (links Sub-DSA to 1 Channel Partner)
--  3. Add avatar_data BYTEA and avatar_updated_at TIMESTAMPTZ to users
-- ============================================================

INSERT INTO roles (role_name) VALUES ('sub_dsa') ON CONFLICT DO NOTHING;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS parent_cp_id UUID REFERENCES users(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_users_parent_cp_id
  ON users (parent_cp_id) WHERE parent_cp_id IS NOT NULL;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_data BYTEA;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_updated_at TIMESTAMPTZ;
