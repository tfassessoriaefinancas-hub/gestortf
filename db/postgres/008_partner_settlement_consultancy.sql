ALTER TABLE partner_settlements
  ADD COLUMN consultancy_cents bigint NOT NULL DEFAULT 0,
  ADD COLUMN consultancy_description text;
