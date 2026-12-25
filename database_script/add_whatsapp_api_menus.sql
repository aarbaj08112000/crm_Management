-- Add WhatsApp Web API & WhatsApp API Templates Menus
INSERT IGNORE INTO menus (group_name, name, path, icon, sequence, status)
VALUES ('COMMUNICATION', 'WhatsApp Web API', '/whatsapp-web-api', 'MessageSquare', 5, 'Active');

INSERT IGNORE INTO menus (group_name, name, path, icon, sequence, status)
VALUES ('TEMPLATES', 'WhatsApp API Templates', '/whatsapp-templates-api', 'MessageSquare', 4, 'Active');

-- Grant permissions to Admin
INSERT IGNORE INTO role_permissions (role_id, menu_id, can_view, can_add, can_update, can_delete)
SELECT r.id, m.id, 1, 1, 1, 1
FROM roles r
JOIN menus m ON m.path IN ('/whatsapp-web-api', '/whatsapp-templates-api')
WHERE r.name = 'Admin';

