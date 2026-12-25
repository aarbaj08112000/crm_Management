-- 1. Add show_in_role_access flag to menus (1 = visible to customer Admin & Role Access, 0 = hidden)
ALTER TABLE menus
ADD COLUMN IF NOT EXISTS show_in_role_access TINYINT(1) NOT NULL DEFAULT 1;

-- 2. Add Super Admin role (excluded from Role Access UI)
INSERT INTO roles (name, description)
SELECT 'super_admin', 'System Super Administrator with full module control'
WHERE NOT EXISTS (
  SELECT 1 FROM roles WHERE LOWER(name) IN ('super_admin', 'super admin')
);

-- 3. Add Module Access menu (only visible to Super Admin, hidden from customer Role Access)
INSERT INTO menus (group_name, name, path, icon, sequence, status, show_in_role_access)
SELECT 'SYSTEM', 'Module Access', '/module-access', 'Settings2', 7, 'Active', 0
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/module-access'
);

