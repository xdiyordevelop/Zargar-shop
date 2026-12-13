-- Har bir galereya mahsulotiga ko'plab rasm va video biriktirish jadvali

CREATE TABLE IF NOT EXISTS gallery_media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gallery_item_id INTEGER NOT NULL REFERENCES gallery_items(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  media_url TEXT NOT NULL,
  r2_key TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_gallery_media_item_id ON gallery_media(gallery_item_id);

-- Mavjud galereya namunalarining asosiy rasmlarini gallery_media ga ko'chirish
INSERT INTO gallery_media (gallery_item_id, media_type, media_url, r2_key, sort_order)
SELECT id, 'image', image_url, '', 0
FROM gallery_items
WHERE NOT EXISTS (
  SELECT 1 FROM gallery_media gm WHERE gm.gallery_item_id = gallery_items.id
);
