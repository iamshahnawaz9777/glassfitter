-- AntiGravity Window Suite Supabase DB Schema
-- Copy-paste this script directly inside your Supabase SQL Editor

-- ENABLE REQUIRED EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. WINDOW SYSTEM PROFILE CONFIGURATION TABLE
CREATE TABLE IF NOT EXISTS window_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    tracks INT DEFAULT 3,
    width_formula TEXT DEFAULT '(W - 14) / 2', -- Optimized for Glassology Bhopal 65mm face profile
    height_formula TEXT DEFAULT 'H - 75',      -- Optimized for Glassology Bhopal 65mm face profile
    glass_deduction_constant INT DEFAULT 106,  -- Deep glass channel allowance
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. MASTER HARDWARE STORE INVENTORY TABLE
CREATE TABLE IF NOT EXISTS hardware_inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_name TEXT NOT NULL,
    item_type TEXT, -- e.g., Roller, Stripping, Joint, Fastener
    color TEXT NOT NULL,
    wireframe_url TEXT, -- URL or base64 technical sketch asset
    current_stock INT DEFAULT 0 CHECK (current_stock >= 0),
    min_stock_alert INT DEFAULT 10,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. HARDWARE BILL OF MATERIALS (BOM) MAPPING TABLE
CREATE TABLE IF NOT EXISTS window_hardware_mapping (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    window_type_id UUID REFERENCES window_types(id) ON DELETE CASCADE,
    hardware_id UUID REFERENCES hardware_inventory(id) ON DELETE CASCADE,
    quantity_required INT DEFAULT 2,
    UNIQUE(window_type_id, hardware_id)
);

-- 4. STEP-BY-STEP WORKSHOP ASSEMBLY TEMPLATE TABLE
CREATE TABLE IF NOT EXISTS window_assembly_steps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    window_type_id UUID REFERENCES window_types(id) ON DELETE CASCADE,
    step_number INT NOT NULL,
    title TEXT NOT NULL,
    instruction_template TEXT NOT NULL, -- Supports tokens like {{outer_W}}, {{shutter_W}} etc.
    checkpoint_note TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. REALTIME AUDIT STOCK TRANSACTION TABLE
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    hardware_id UUID REFERENCES hardware_inventory(id) ON DELETE CASCADE,
    transaction_type TEXT CHECK (transaction_type IN ('IN', 'OUT')),
    quantity INT NOT NULL CHECK (quantity > 0),
    fitter_or_source TEXT NOT NULL, -- Records recipient fitter or supplier invoice
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- AUTOMATIC INVENTORY ADJUSTMENT TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION process_stock_transaction()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.transaction_type = 'IN' THEN
        UPDATE hardware_inventory 
        SET current_stock = current_stock + NEW.quantity
        WHERE id = NEW.hardware_id;
    ELSIF NEW.transaction_type = 'OUT' THEN
        UPDATE hardware_inventory 
        SET current_stock = current_stock - NEW.quantity
        WHERE id = NEW.hardware_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- BIND TRIGGER TO TRANSACTION LOGS
DROP TRIGGER IF EXISTS trg_after_stock_transaction ON inventory_transactions;
CREATE TRIGGER trg_after_stock_transaction
AFTER INSERT ON inventory_transactions
FOR EACH ROW
EXECUTE FUNCTION process_stock_transaction();

-- Seed Default Data (Optional but recommended for testing)
INSERT INTO window_types (name, tracks, width_formula, height_formula, glass_deduction_constant)
VALUES ('3-Track Glassology Bhopal (65mm Face)', 3, '(W - 14) / 2', 'H - 75', 106)
ON CONFLICT (name) DO NOTHING;
