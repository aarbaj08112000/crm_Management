-- SQL Script to insert WhatsApp Multitenant Gateway Configurations into config_setting

INSERT IGNORE INTO config_setting (name, title, value, description, type, company_id) VALUES
('WA_GATEWAY_URL', 'WhatsApp Gateway URL', 'http://localhost:3001', 'Base URL of the whatsapp-multitenant gateway server', 'input', 0),
('WA_GATEWAY_API_KEY', 'WhatsApp Gateway API Key', '', 'API key (wak_...) generated for this CRM in whatsapp-multitenant', 'input', 0),
('WA_GATEWAY_USER_ID', 'WhatsApp Gateway User ID', '', 'User ID in whatsapp-multitenant for this CRM', 'input', 0),
('WA_GATEWAY_ACCOUNT_ID', 'WhatsApp Gateway Account ID', '', 'WhatsApp account UUID in whatsapp-multitenant for this CRM', 'input', 0);
