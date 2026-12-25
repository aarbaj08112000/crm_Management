-- Quotations / Proposals / Invoices tables
CREATE TABLE IF NOT EXISTS quotations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quote_number VARCHAR(50) NOT NULL UNIQUE,
  enquiry_id INT NULL,
  client_name VARCHAR(255) NOT NULL,
  client_email VARCHAR(255) NULL,
  client_phone VARCHAR(50) NULL,
  client_address TEXT NULL,
  doc_type ENUM('Quotation', 'Proposal', 'Invoice') DEFAULT 'Quotation',
  status ENUM('Draft', 'Sent', 'Accepted', 'Paid', 'Rejected') DEFAULT 'Draft',
  currency VARCHAR(10) DEFAULT 'INR',
  subtotal DECIMAL(12,2) DEFAULT 0.00,
  tax_percent DECIMAL(5,2) DEFAULT 18.00,
  tax_amount DECIMAL(12,2) DEFAULT 0.00,
  discount_amount DECIMAL(12,2) DEFAULT 0.00,
  total_amount DECIMAL(12,2) DEFAULT 0.00,
  valid_until DATE NULL,
  notes TEXT NULL,
  terms TEXT NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quotation_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quotation_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  quantity DECIMAL(10,2) DEFAULT 1.00,
  unit_price DECIMAL(12,2) DEFAULT 0.00,
  line_total DECIMAL(12,2) DEFAULT 0.00,
  FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE
);

-- Add Quotations menu under MANAGEMENT
INSERT INTO menus (group_name, name, path, icon, sequence, status)
SELECT 'MANAGEMENT', 'Quotations', '/quotations', 'FileText', 3, 'Active'
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/quotations'
);

