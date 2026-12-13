-- Ustaxona ish navbati va shoshilinchlik (priority) ustunlari

ALTER TABLE orders ADD COLUMN priority TEXT NOT NULL DEFAULT 'oddiy' CHECK (priority IN ('oddiy', 'shoshilinch'));
ALTER TABLE orders ADD COLUMN queue_position INTEGER NOT NULL DEFAULT 0;

UPDATE orders
SET queue_position = id
WHERE queue_position = 0;

CREATE INDEX IF NOT EXISTS idx_orders_queue ON orders(status, priority, queue_position, id);
