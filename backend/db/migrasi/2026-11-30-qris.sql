-- Static store QRIS image shown at checkout (file name in uploads/foto or an https URL).
ALTER TABLE toko ADD COLUMN IF NOT EXISTS qris TEXT;
