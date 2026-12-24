ALTER TABLE sources_sources
    ADD COLUMN IF NOT EXISTS load_valid bit(1) NOT NULL DEFAULT b'1',
    ADD COLUMN IF NOT EXISTS check_error text NOT NULL DEFAULT '';
ALTER TABLE sources_sources ALTER COLUMN load_valid SET DEFAULT b'0';