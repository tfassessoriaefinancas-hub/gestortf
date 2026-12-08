ALTER TABLE partner_settlements ADD COLUMN shared_expense_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE partner_settlements ADD COLUMN shared_expense_description TEXT;
