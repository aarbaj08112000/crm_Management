-- Add Reports menu under REPORTS category
INSERT INTO menus (group_name, name, path, icon, sequence, status)
SELECT 'REPORTS', 'Reports', '/reports', 'BarChart3', 1, 'Active'
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/reports'
);



