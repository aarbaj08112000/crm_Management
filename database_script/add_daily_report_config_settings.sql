INSERT INTO config_setting (name, title, value)
SELECT 'daily_report_enabled', 'Enable Daily Report Email', 'Yes'
WHERE NOT EXISTS (SELECT 1 FROM config_setting WHERE name = 'daily_report_enabled');

INSERT INTO config_setting (name, title, value)
SELECT 'daily_report_time', 'Daily Report Send Time', '20:00'
WHERE NOT EXISTS (SELECT 1 FROM config_setting WHERE name = 'daily_report_time');

