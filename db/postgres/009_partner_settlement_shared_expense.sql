ALTER TABLE partner_settlements
  ADD COLUMN shared_expense_cents bigint NOT NULL DEFAULT 0,
  ADD COLUMN shared_expense_description text;
