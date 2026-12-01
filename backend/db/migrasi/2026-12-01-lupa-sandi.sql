BEGIN;
ALTER TABLE pengguna
  ADD COLUMN IF NOT EXISTS reset_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS reset_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS password_version INT NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS pengguna_reset_token_uq
  ON pengguna (reset_token_hash) WHERE reset_token_hash IS NOT NULL;
COMMIT;
