-- Add Mobile App menu under SYSTEM category
INSERT INTO menus (group_name, name, path, icon, sequence, status)
SELECT 'SYSTEM', 'Mobile App', '/mobile-app', 'Smartphone', 6, 'Active'
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/mobile-app'
);

