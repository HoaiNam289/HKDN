ALTER TABLE blockchain_transactions
    ADD COLUMN IF NOT EXISTS material_version_id UUID,
    ADD COLUMN IF NOT EXISTS record_kind VARCHAR(32) NOT NULL DEFAULT 'CERTIFICATE',
    ADD COLUMN IF NOT EXISTS version_number INTEGER,
    ADD COLUMN IF NOT EXISTS block_number BIGINT,
    ADD COLUMN IF NOT EXISTS gas_used NUMERIC(78, 0);

ALTER TABLE blockchain_transactions
    ADD CONSTRAINT fk_blockchain_material_version
        FOREIGN KEY (material_version_id) REFERENCES material_versions(id);

ALTER TABLE blockchain_transactions
    ADD CONSTRAINT ck_blockchain_record_kind
        CHECK (record_kind IN ('CERTIFICATE', 'MATERIAL'));

CREATE INDEX IF NOT EXISTS idx_blockchain_material_version
    ON blockchain_transactions(material_version_id);
