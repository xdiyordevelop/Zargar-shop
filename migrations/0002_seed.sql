-- Boshlang'ich sozlamalar va namunaviy galereya ishlari

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('workshop_name', 'Zarafshon Zargarlik Ustaxonasi'),
  ('workshop_phone', '+998 90 123 45 67'),
  ('workshop_address', 'Toshkent sh., Chorsu bozori yonida'),
  ('gold_585_price_uzs', '950000'),
  ('gold_750_price_uzs', '1220000'),
  ('silver_925_price_uzs', '45000'),
  ('default_ugor_percent', '8'),
  ('telegram_bot_username', '');

INSERT OR IGNORE INTO gallery_items (id, title, category, metal, proba, approx_weight_cg, approx_price_uzs, description, image_url, is_featured, is_visible, sort_order) VALUES
  (1, 'Shohona Brilliant Uzuk', 'uzuk', 'oltin', '750', 480, 6800000, 'Markaziy toshli klassik nozik uzuk. Mijoz o''lchamiga qarab 585 yoki 750 probada yasaladi.', '/samples/ring-solitaire.svg', 1, 1, 1),
  (2, 'Milliy Naqshli Zirak', 'zirak', 'oltin', '585', 650, 7200000, 'Qo''lda o''yilgan sharqona naqshli yengil va mustahkam zirak. Kundalik va bayramlar uchun mos.', '/samples/earrings-classic.svg', 1, 1, 2),
  (3, 'Bismarck Oltin Zanjir', 'zanjir', 'oltin', '585', 1850, 19500000, 'Qo''lda to''qilgan mustahkam Bismarck o''rimli zanjir. Mijozning lom tillasidan ham yasab beriladi.', '/samples/chain-bismarck.svg', 1, 1, 3),
  (4, 'Nafis Bilaguzuk', 'bilaguzuk', 'oltin', '585', 1120, 12400000, 'Yumshoq qulfli zamonaviy ayollar bilaguzugi. Mayda fianit yoki brilliant toshlar bilan bezatiladi.', '/samples/bracelet-gold.svg', 0, 1, 4),
  (5, 'Sadaf To''plam (Uzuk + Zirak)', 'toplam', 'oltin', '585', 1340, 15200000, 'To''y va marosimlar uchun mos uyg''unlashtirilgan uzuk va zirak to''plami.', '/samples/set-royal.svg', 1, 1, 5),
  (6, 'Ism Yozilgan Kulon', 'kulon', 'oltin', '585', 320, 3800000, 'Istalgan ism yoki ramz tushiriladigan maxsus sovg''abop kulon.', '/samples/pendant-custom.svg', 0, 1, 6);
