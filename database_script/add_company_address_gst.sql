-- Add company address and GST number to company_settings
ALTER TABLE company_settings
  ADD COLUMN address TEXT NULL,
  ADD COLUMN gst_number VARCHAR(50) NULL;
