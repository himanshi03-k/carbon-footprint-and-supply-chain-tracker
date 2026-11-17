-- ============================================================================
-- DBMS PROJECT SCHEMA: Carbon Footprint & Supply Chain Tracker
-- Database Engine: MySQL 8.0 (InnoDB)
-- Database Name: ecopulse_ai
-- Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ============================================================================

CREATE DATABASE IF NOT EXISTS ecopulse_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ecopulse_ai;

-- ============================================================================
-- 1. Table: company_profile
-- Stores corporate identity, baseline GHG year, and target commitments
-- ============================================================================
CREATE TABLE IF NOT EXISTS company_profile (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    industry VARCHAR(150) NOT NULL,
    reporting_year INT NOT NULL,
    headquarters VARCHAR(255),
    baseline_year INT NOT NULL,
    baseline_scope1_tco2e DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    baseline_scope2_tco2e DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    baseline_scope3_tco2e DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_baseline_year CHECK (baseline_year >= 1990 AND baseline_year <= 2100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 2. Table: suppliers
-- Tracks global Tier 1-3 vendors, ESG scores, certifications, and emissions
-- ============================================================================
CREATE TABLE IF NOT EXISTS suppliers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    country VARCHAR(100) NOT NULL,
    city VARCHAR(100),
    latitude DECIMAL(10, 6) DEFAULT 0.000000,
    longitude DECIMAL(10, 6) DEFAULT 0.000000,
    tier TINYINT NOT NULL, -- Tier 1 (Direct), Tier 2 (Sub-assembly), Tier 3 (Raw Materials)
    category VARCHAR(100) NOT NULL, -- Raw Materials, Components, Packaging, Logistics, Assembly
    esg_score INT NOT NULL DEFAULT 50,
    carbon_rating VARCHAR(5) NOT NULL DEFAULT 'B', -- A+, A, A-, B, C, D, F
    renewable_energy_pct DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    iso_14001_certified TINYINT(1) NOT NULL DEFAULT 0,
    cdp_reported TINYINT(1) NOT NULL DEFAULT 0,
    annual_emissions_tco2e DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    contact_email VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'Active',
    last_audit_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_suppliers_tier (tier),
    INDEX idx_suppliers_category (category),
    INDEX idx_suppliers_country (country),
    INDEX idx_suppliers_esg (esg_score),
    INDEX idx_suppliers_rating (carbon_rating),
    CONSTRAINT chk_supplier_tier CHECK (tier IN (1, 2, 3)),
    CONSTRAINT chk_supplier_esg CHECK (esg_score >= 0 AND esg_score <= 100),
    CONSTRAINT chk_supplier_renewable CHECK (renewable_energy_pct >= 0.00 AND renewable_energy_pct <= 100.00),
    CONSTRAINT chk_supplier_certifications CHECK (iso_14001_certified IN (0, 1) AND cdp_reported IN (0, 1)),
    CONSTRAINT chk_supplier_emissions CHECK (annual_emissions_tco2e >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 3. Table: materials
-- Cradle-to-gate emission factors and recycled circular content
-- Self-alternative prevention is enforced by init-managed BEFORE triggers,
-- since MySQL 8 disallows the check constraint alongside the FK actions.
-- ============================================================================
CREATE TABLE IF NOT EXISTS materials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL, -- Metals, Plastics, Chemicals, Packaging, Electronics
    emission_factor_kg_co2e_per_kg DECIMAL(8, 4) NOT NULL,
    recycled_content_pct DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    supplier_id INT NULL,
    is_greener_alternative TINYINT(1) NOT NULL DEFAULT 0,
    alternative_for_id INT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_materials_supplier_id (supplier_id),
    INDEX idx_materials_category (category),
    INDEX idx_materials_alternative (alternative_for_id),
    CONSTRAINT fk_materials_supplier 
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) 
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_materials_alternative 
        FOREIGN KEY (alternative_for_id) REFERENCES materials(id) 
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_material_recycled CHECK (recycled_content_pct >= 0.00 AND recycled_content_pct <= 100.00),
    CONSTRAINT chk_material_factor CHECK (emission_factor_kg_co2e_per_kg >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 4. Table: facilities
-- Factories and logistics hubs with Scope 1 (fuel) and Scope 2 (grid) metrics
-- ============================================================================
CREATE TABLE IF NOT EXISTS facilities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    facility_type VARCHAR(100) NOT NULL, -- Factory, Warehouse, HQ, R&D Lab
    country VARCHAR(100) NOT NULL,
    city VARCHAR(100),
    latitude DECIMAL(10, 6) DEFAULT 0.000000,
    longitude DECIMAL(10, 6) DEFAULT 0.000000,
    grid_emission_factor_kg_kwh DECIMAL(6, 4) NOT NULL DEFAULT 0.3800,
    monthly_electricity_kwh DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    monthly_natural_gas_m3 DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    onsite_solar_kwh DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    scope1_annual_tco2e DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    scope2_annual_tco2e DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    manager_name VARCHAR(150),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_facilities_type (facility_type),
    INDEX idx_facilities_country (country),
    CONSTRAINT chk_facility_grid_factor CHECK (grid_emission_factor_kg_kwh >= 0.00),
    CONSTRAINT chk_facility_energy CHECK (monthly_electricity_kwh >= 0.00 AND monthly_natural_gas_m3 >= 0.00 AND onsite_solar_kwh >= 0.00),
    CONSTRAINT chk_facility_emissions CHECK (scope1_annual_tco2e >= 0.00 AND scope2_annual_tco2e >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 5. Table: products
-- Finished goods portfolio with unit carbon footprints vs target thresholds
-- ============================================================================
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(150) NOT NULL,
    unit_weight_kg DECIMAL(8, 2) NOT NULL,
    annual_production_volume INT NOT NULL DEFAULT 1000,
    total_footprint_kg_co2e_per_unit DECIMAL(10, 2) NOT NULL,
    target_footprint_kg_co2e_per_unit DECIMAL(10, 2) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Production',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_products_sku (sku),
    INDEX idx_products_category (category),
    CONSTRAINT chk_product_values CHECK (unit_weight_kg >= 0.00 AND annual_production_volume >= 0 AND total_footprint_kg_co2e_per_unit >= 0.00 AND target_footprint_kg_co2e_per_unit >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 6. Table: product_stages
-- Multi-tier lifecycle trace from raw mineral mining to customer delivery
-- Supplier/facility mutual exclusion is enforced by init-managed BEFORE
-- triggers because these columns also have SET NULL/CASCADE foreign keys.
-- ============================================================================
CREATE TABLE IF NOT EXISTS product_stages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    stage_order INT NOT NULL,
    stage_name VARCHAR(150) NOT NULL,
    facility_or_supplier_name VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 6) DEFAULT 0.000000,
    longitude DECIMAL(10, 6) DEFAULT 0.000000,
    supplier_id INT NULL,
    facility_id INT NULL,
    primary_material_or_process TEXT,
    duration_days INT NOT NULL DEFAULT 1,
    transport_mode_to_next VARCHAR(100) DEFAULT 'None', -- Air Freight, Sea Container, Heavy Truck, Rail Freight, EV Van, None
    distance_to_next_km DECIMAL(10, 2) DEFAULT 0.00,
    stage_emissions_kg_co2e DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    scope_category VARCHAR(50) NOT NULL, -- Scope 1, Scope 2, Scope 3, Scope 1 & 2
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_product_stages_product (product_id),
    INDEX idx_product_stages_order (product_id, stage_order),
    UNIQUE KEY uk_product_stage_order (product_id, stage_order),
    INDEX idx_product_stages_supplier (supplier_id),
    INDEX idx_product_stages_facility (facility_id),
    CONSTRAINT fk_stages_product 
        FOREIGN KEY (product_id) REFERENCES products(id) 
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_stages_supplier
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_stages_facility
        FOREIGN KEY (facility_id) REFERENCES facilities(id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_stage_order CHECK (stage_order > 0),
    CONSTRAINT chk_stage_emissions CHECK (stage_emissions_kg_co2e >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 7. Table: shipments
-- GLEC framework freight logistics tracking with distance, weight, and carbon
-- ============================================================================
CREATE TABLE IF NOT EXISTS shipments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tracking_number VARCHAR(100) NOT NULL UNIQUE,
    product_id INT NULL,
    origin_city VARCHAR(100) NOT NULL,
    origin_country VARCHAR(100) NOT NULL,
    origin_lat DECIMAL(10, 6) DEFAULT 0.000000,
    origin_lng DECIMAL(10, 6) DEFAULT 0.000000,
    dest_city VARCHAR(100) NOT NULL,
    dest_country VARCHAR(100) NOT NULL,
    dest_lat DECIMAL(10, 6) DEFAULT 0.000000,
    dest_lng DECIMAL(10, 6) DEFAULT 0.000000,
    transport_mode VARCHAR(100) NOT NULL,
    distance_km DECIMAL(10, 2) NOT NULL,
    weight_tonnes DECIMAL(10, 2) NOT NULL,
    emission_factor_kg_tkm DECIMAL(8, 4) NOT NULL,
    total_emissions_tco2e DECIMAL(10, 2) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'In Transit', -- In Transit, Delivered, Scheduled
    departure_date DATE,
    arrival_date DATE,
    carrier_name VARCHAR(150),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_shipments_product (product_id),
    INDEX idx_shipments_mode (transport_mode),
    INDEX idx_shipments_status (status),
    CONSTRAINT fk_shipments_product 
        FOREIGN KEY (product_id) REFERENCES products(id) 
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_shipment_measurements CHECK (distance_km >= 0.00 AND weight_tonnes >= 0.00 AND emission_factor_kg_tkm >= 0.00 AND total_emissions_tco2e >= 0.00),
    CONSTRAINT chk_shipment_dates CHECK (arrival_date IS NULL OR departure_date IS NULL OR arrival_date >= departure_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 8. Table: reduction_targets
-- Illustrative reduction targets; no SBTi validation is performed.
-- ============================================================================
CREATE TABLE IF NOT EXISTS reduction_targets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    scope_target VARCHAR(100) NOT NULL, -- Scope 1 & 2, Scope 3, Overall Net Zero
    baseline_year INT NOT NULL,
    baseline_value_tco2e DECIMAL(12, 2) NOT NULL,
    target_year INT NOT NULL,
    target_reduction_pct DECIMAL(5, 2) NOT NULL,
    target_value_tco2e DECIMAL(12, 2) NOT NULL,
    current_value_tco2e DECIMAL(12, 2) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'On Track', -- On Track, Behind, Critical, Achieved
    key_strategy TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_targets_scope (scope_target),
    INDEX idx_targets_status (status),
    CONSTRAINT chk_target_years CHECK (target_year > baseline_year),
    CONSTRAINT chk_target_reduction CHECK (target_reduction_pct >= 0.00 AND target_reduction_pct <= 100.00),
    CONSTRAINT chk_target_values CHECK (baseline_value_tco2e >= 0.00 AND target_value_tco2e >= 0.00 AND current_value_tco2e >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 9. Table: decarbonization_initiatives
-- Capital investment roadmap and operational decarbonization milestones
-- ============================================================================
CREATE TABLE IF NOT EXISTS decarbonization_initiatives (
    id INT AUTO_INCREMENT PRIMARY KEY,
    target_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL, -- Energy Efficiency, Supplier Renewable PPA, Modal Shift, Circular Materials
    estimated_reduction_tco2e DECIMAL(10, 2) NOT NULL,
    implementation_year INT NOT NULL,
    capex_usd DECIMAL(14, 2) DEFAULT 0.00,
    roi_years DECIMAL(5, 2) DEFAULT 0.00,
    status VARCHAR(50) NOT NULL DEFAULT 'Planned', -- Completed, In Progress, Planned
    progress_pct INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_initiatives_target (target_id),
    INDEX idx_initiatives_status (status),
    CONSTRAINT fk_initiatives_target 
        FOREIGN KEY (target_id) REFERENCES reduction_targets(id) 
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT chk_initiative_progress CHECK (progress_pct >= 0 AND progress_pct <= 100),
    CONSTRAINT chk_initiative_values CHECK (estimated_reduction_tco2e >= 0.00 AND capex_usd >= 0.00 AND roi_years >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 10. Table: anomaly_alerts
-- Statistical spikes, high-emission freight deviations, and audit expirations
-- ============================================================================
CREATE TABLE IF NOT EXISTS anomaly_alerts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(100) NOT NULL, -- Spike, Missing Data, Certificate Expired, High Carbon Transport, Outlier Factor
    severity VARCHAR(50) NOT NULL, -- Critical, Warning, Info
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    affected_entity_type VARCHAR(100) NOT NULL, -- Facility, Supplier, Shipment, Product, Material
    affected_entity_id VARCHAR(50),
    detected_at DATETIME NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Open', -- Open, In Review, Resolved, Dismissed
    recommended_action TEXT,
    potential_reduction_impact_tco2e DECIMAL(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_anomalies_severity (severity),
    INDEX idx_anomalies_status (status),
    INDEX idx_anomalies_entity (affected_entity_type, affected_entity_id),
    CONSTRAINT chk_anomaly_severity CHECK (severity IN ('Critical', 'Warning', 'Info')),
    CONSTRAINT chk_anomaly_impact CHECK (potential_reduction_impact_tco2e >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 11. Table: monthly_emissions
-- Longitudinal historical records for trajectory and target-gap visualizations
-- ============================================================================
CREATE TABLE IF NOT EXISTS monthly_emissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    year INT NOT NULL,
    month VARCHAR(20) NOT NULL,
    month_index INT NOT NULL,
    scope1_tco2e DECIMAL(10, 2) NOT NULL,
    scope2_tco2e DECIMAL(10, 2) NOT NULL,
    scope3_tco2e DECIMAL(10, 2) NOT NULL,
    total_tco2e DECIMAL(10, 2) NOT NULL,
    target_trajectory_tco2e DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_year_month (year, month_index),
    CONSTRAINT chk_month_index CHECK (month_index BETWEEN 1 AND 12),
    CONSTRAINT chk_month_year CHECK (year BETWEEN 1990 AND 2100),
    CONSTRAINT chk_monthly_emissions CHECK (scope1_tco2e >= 0 AND scope2_tco2e >= 0 AND scope3_tco2e >= 0 AND total_tco2e >= 0 AND target_trajectory_tco2e >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Versioned activity and emission factors used by the calculation engine.
-- Values in the fixture rows are illustrative demo assumptions, not verified factors.
CREATE TABLE IF NOT EXISTS emission_factors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    factor_code VARCHAR(80) NOT NULL,
    factor_category VARCHAR(40) NOT NULL,
    factor_value DECIMAL(14, 6) NOT NULL,
    unit VARCHAR(80) NOT NULL,
    geography VARCHAR(100) NOT NULL DEFAULT 'Global',
    source_name VARCHAR(255) NOT NULL,
    source_url VARCHAR(500),
    assumptions TEXT,
    valid_from DATE NOT NULL,
    valid_to DATE,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_emission_factor_version (factor_category, factor_code, geography, valid_from),
    INDEX idx_emission_factors_category (factor_category, is_active),
    INDEX idx_emission_factors_geography (geography, is_active),
    CONSTRAINT chk_emission_factor_value CHECK (factor_value >= 0.00),
    CONSTRAINT chk_emission_factor_dates CHECK (valid_to IS NULL OR valid_to >= valid_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- 12. DBMS Views (For Analytics, Auditing & Practical Viva)
-- ============================================================================

-- View: Product Lifecycle Carbon Breakdown
CREATE OR REPLACE VIEW v_product_carbon_breakdown AS
SELECT 
    p.id AS product_id,
    p.sku,
    p.name AS product_name,
    p.category,
    p.unit_weight_kg,
    p.annual_production_volume,
    p.total_footprint_kg_co2e_per_unit,
    p.target_footprint_kg_co2e_per_unit,
    COUNT(ps.id) AS total_stages,
    SUM(ps.stage_emissions_kg_co2e) AS calculated_lifecycle_kg_co2e,
    ROUND((SUM(ps.stage_emissions_kg_co2e) * p.annual_production_volume) / 1000, 2) AS annual_product_tco2e
FROM products p
LEFT JOIN product_stages ps ON p.id = ps.product_id
GROUP BY p.id, p.sku, p.name, p.category, p.unit_weight_kg, p.annual_production_volume, p.total_footprint_kg_co2e_per_unit, p.target_footprint_kg_co2e_per_unit;

-- View: Supplier Sustainability Leaderboard
CREATE OR REPLACE VIEW v_supplier_leaderboard AS
SELECT 
    s.id,
    s.name,
    s.code,
    s.country,
    s.tier,
    s.category,
    s.esg_score,
    s.carbon_rating,
    s.renewable_energy_pct,
    s.iso_14001_certified,
    s.annual_emissions_tco2e,
    DENSE_RANK() OVER (ORDER BY s.esg_score DESC) AS esg_rank,
    CASE 
        WHEN s.carbon_rating IN ('A+', 'A', 'A-') AND s.iso_14001_certified = 1 THEN 'Preferred Low-Carbon Partner'
        WHEN s.carbon_rating IN ('B', 'B+', 'B-') THEN 'Standard Compliant'
        ELSE 'High ESG Transition Risk'
    END AS vendor_classification
FROM suppliers s;

-- ============================================================================
-- SYNTHETIC DEMO FIXTURES ONLY. These illustrative records and values are not
-- verified company disclosures or independently validated emissions data.
-- ============================================================================

-- Company
INSERT IGNORE INTO company_profile (name, industry, reporting_year, headquarters, baseline_year, baseline_scope1_tco2e, baseline_scope2_tco2e, baseline_scope3_tco2e)
VALUES ('EcoTech Global Corp', 'Consumer Electronics & Clean Mobility', 2026, 'Zurich, Switzerland', 2022, 1250.00, 3100.00, 18500.00);

-- Suppliers
INSERT IGNORE INTO suppliers (name, code, country, city, latitude, longitude, tier, category, esg_score, carbon_rating, renewable_energy_pct, iso_14001_certified, cdp_reported, annual_emissions_tco2e, contact_email, status, last_audit_date) VALUES
('Nordic Green Aluminum', 'SUP-NOR-01', 'Norway', 'Oslo', 59.913900, 10.752200, 1, 'Raw Materials', 94, 'A+', 95.00, 1, 1, 142.50, 'sustainability@nordicalum.no', 'Active', '2026-08-15'),
('Atacama Clean Lithium Corp', 'SUP-CHL-02', 'Chile', 'Antofagasta', -23.650900, -70.397500, 2, 'Raw Materials', 88, 'A', 82.50, 1, 1, 380.00, 'contact@atacamaclean.cl', 'Active', '2026-06-20'),
('Shenzhen Precision Microchips', 'SUP-CHN-03', 'China', 'Shenzhen', 22.543100, 114.057900, 1, 'Components', 62, 'C+', 38.00, 0, 1, 1240.00, 'info@szmicrochips.cn', 'Active', '2026-01-10'),
('EcoCasing Bio-Polymers', 'SUP-DEU-04', 'Germany', 'Stuttgart', 48.775800, 9.182900, 1, 'Packaging & Polymers', 91, 'A', 89.00, 1, 1, 85.20, 'esg@ecocasing.de', 'Active', '2026-09-01'),
('Pacific Maritime Freightways', 'SUP-SGP-05', 'Singapore', 'Singapore', 1.352100, 103.819800, 1, 'Logistics', 79, 'B', 45.00, 1, 0, 890.00, 'greenfleet@pacificfreight.sg', 'Active', '2026-07-12'),
('TransGlobal Air Cargo', 'SUP-UAE-06', 'United Arab Emirates', 'Dubai', 25.204800, 55.270800, 2, 'Logistics', 44, 'D', 12.00, 0, 0, 2450.00, 'ops@transglobalair.ae', 'Active', '2026-03-05'),
('Nippon Clean Glass Works', 'SUP-JPN-07', 'Japan', 'Yokohama', 35.443700, 139.638000, 2, 'Components', 84, 'A-', 76.00, 1, 1, 290.40, 'eco@nipponglass.co.jp', 'Active', '2026-05-18'),
('Atlas Intermodal Rail & Truck', 'SUP-USA-08', 'United States', 'Chicago', 41.878100, -87.629800, 1, 'Logistics', 74, 'B-', 52.00, 1, 1, 620.00, 'sustain@atlasintermodal.com', 'Active', '2026-08-30');

-- Materials
INSERT IGNORE INTO materials (name, category, emission_factor_kg_co2e_per_kg, recycled_content_pct, supplier_id, is_greener_alternative, alternative_for_id, notes) VALUES
('Virgin Primary Aluminum', 'Metals', 11.8000, 0.00, 1, 0, NULL, 'Smelted using fossil-heavy benchmark grid'),
('Hydro-Powered Recycled Aluminum', 'Metals', 0.7500, 85.00, 1, 1, 1, 'Certified 93% emission reduction vs virgin aluminum'),
('Virgin Polycarbonate (PC)', 'Plastics', 6.2000, 0.00, 4, 0, NULL, 'Petrochemical fossil-derived resin'),
('Post-Consumer Recycled (PCR) Bio-Polycarbonate', 'Plastics', 1.3500, 75.00, 4, 1, 3, '78% lower cradle-to-gate footprint'),
('Conventional Lithium NMC 811 Cathode', 'Battery Chemicals', 24.5000, 0.00, 2, 0, NULL, 'High cobalt/nickel mining and refining footprint'),
('Low-Carbon Lithium Iron Phosphate (LFP-Clean)', 'Battery Chemicals', 11.2000, 20.00, 2, 1, 5, '54% lower footprint, cobalt-free chemistry'),
('Virgin Kraft Bleached Boxboard', 'Packaging', 1.9500, 0.00, 4, 0, NULL, 'Standard virgin fiber packaging'),
('FSC 100% Recycled Corrugated Board', 'Packaging', 0.4500, 100.00, 4, 1, 7, 'Certified circular closed-loop packaging'),
('Precision Logic Microcontroller', 'Electronics', 32.0000, 0.00, 3, 0, NULL, 'High purity semiconductor fabrication'),
('Low-Power 3nm FinFET Chipset (Green Fab)', 'Electronics', 18.5000, 0.00, 3, 1, 9, 'Energy efficient process manufactured in solar cleanroom');

-- Facilities
INSERT IGNORE INTO facilities (name, facility_type, country, city, latitude, longitude, grid_emission_factor_kg_kwh, monthly_electricity_kwh, monthly_natural_gas_m3, onsite_solar_kwh, scope1_annual_tco2e, scope2_annual_tco2e, manager_name) VALUES
('Stuttgart Smart Eco-Assembly Plant', 'Factory', 'Germany', 'Stuttgart', 48.775800, 9.182900, 0.2800, 480000.00, 12000.00, 125000.00, 85.00, 99.40, 'Dr. Markus Weber'),
('Austin Gigafactory & Testing Center', 'Factory', 'United States', 'Austin', 30.267200, -97.743100, 0.3800, 720000.00, 28000.00, 210000.00, 195.00, 193.80, 'Sarah Jenkins'),
('Shenzhen Electronics Assembly Complex', 'Factory', 'China', 'Shenzhen', 22.543100, 114.057900, 0.5400, 980000.00, 45000.00, 65000.00, 310.00, 494.10, 'Chen Wei'),
('Rotterdam Central European Logistics Hub', 'Warehouse', 'Netherlands', 'Rotterdam', 51.924400, 4.477700, 0.2200, 160000.00, 5000.00, 95000.00, 35.00, 14.30, 'Anouk van Dijk');

-- Products
INSERT IGNORE INTO products (sku, name, category, unit_weight_kg, annual_production_volume, total_footprint_kg_co2e_per_unit, target_footprint_kg_co2e_per_unit, status) VALUES
('PROD-ECOBOOK-15', 'EcoBook Pro 15 Laptop', 'Laptops & Computing', 1.85, 45000, 42.80, 28.00, 'Production'),
('PROD-VOLTCORE-75', 'VoltCore 75kWh Clean Battery Pack', 'EV Powertrain', 420.00, 12000, 1850.00, 1200.00, 'Production'),
('PROD-SOLARHUB-IOT', 'Apex Smart Solar Sensor Hub', 'IoT & Environmental Sensing', 0.45, 80000, 8.40, 5.00, 'Production');

-- Product Stages (EcoBook Pro 15)
INSERT IGNORE INTO product_stages (product_id, stage_order, stage_name, facility_or_supplier_name, location, latitude, longitude, primary_material_or_process, duration_days, transport_mode_to_next, distance_to_next_km, stage_emissions_kg_co2e, scope_category, description) VALUES
(1, 1, 'Raw Material Sourcing (Bauxite & Lithium)', 'Atacama & Nordic Mines', 'Chile & Norway', -23.650900, -70.397500, 'Raw Bauxite & Brine Extraction', 14, 'Sea Container', 11200.00, 8.20, 'Scope 3', 'Brine extraction powered 80% by solar evaporators'),
(1, 2, 'Refining & Material Synthesis', 'Nordic Green Aluminum', 'Oslo, Norway', 59.913900, 10.752200, 'Hydro-Smelted Low Carbon Aluminum', 8, 'Sea Container', 1850.00, 6.40, 'Scope 3', 'Hydroelectric smelting achieving under 2.0 kg CO2/kg ingot'),
(1, 3, 'Chipset & Motherboard Fabrication', 'Shenzhen Precision Microchips', 'Shenzhen, China', 22.543100, 114.057900, '3nm Green Fab Logic Board', 12, 'Air Freight', 8900.00, 15.60, 'Scope 3', 'Cleanroom assembly with significant scope 2 grid electricity'),
(1, 4, 'Final Assembly & System Integration', 'Stuttgart Smart Eco-Assembly', 'Stuttgart, Germany', 48.775800, 9.182900, '100% Renewable Factory Assembly', 5, 'Rail Freight', 620.00, 4.80, 'Scope 1 & 2', 'Automated precision line running on rooftop solar + green PPA'),
(1, 5, 'Zero-Waste Packaging & Warehousing', 'Rotterdam Logistics Hub', 'Rotterdam, Netherlands', 51.924400, 4.477700, '100% Recycled FSC Fiber Casing', 4, 'Heavy Truck', 480.00, 3.20, 'Scope 3', 'Lightweight unbleached pulp mold with soy inks'),
(1, 6, 'Regional Customer Distribution', 'Last-Mile Eco Deliveries', 'Europe & North America', 52.520000, 13.405000, 'Electric Van Fleet Last Mile', 3, 'None', 0.00, 4.60, 'Scope 3', 'Delivered via certified carbon-neutral electric delivery routes');

-- Product Stages (VoltCore 75kWh Battery)
INSERT IGNORE INTO product_stages (product_id, stage_order, stage_name, facility_or_supplier_name, location, latitude, longitude, primary_material_or_process, duration_days, transport_mode_to_next, distance_to_next_km, stage_emissions_kg_co2e, scope_category, description) VALUES
(2, 1, 'Lithium & Iron Phosphate Mining', 'Atacama Clean Lithium', 'Antofagasta, Chile', -23.650900, -70.397500, 'Solar brine & phosphate extraction', 20, 'Sea Container', 12500.00, 420.00, 'Scope 3', 'Solar salt pan pumping with zero fossil generators'),
(2, 2, 'Cathode Precursor Synthesis', 'Nippon Clean Chemical', 'Yokohama, Japan', 35.443700, 139.638000, 'LFP Cathode Slurry coating', 14, 'Sea Container', 9800.00, 580.00, 'Scope 3', 'Continuous automated sintering furnace'),
(2, 3, 'Cell Enclosure & Module Stacking', 'Austin Gigafactory', 'Austin, USA', 30.267200, -97.743100, 'Robotic cell welding & thermal matrix', 10, 'Heavy Truck', 1450.00, 490.00, 'Scope 1 & 2', 'Dry-room module stacking with heat recovery systems'),
(2, 4, 'OEM Auto Distribution', 'North America Fleet Distribution', 'Detroit, USA', 42.331400, -83.045800, 'Direct EV flatbed rail logistics', 4, 'None', 0.00, 360.00, 'Scope 3', 'Rail transport directly into automaker assembly docks');

-- Shipments
INSERT IGNORE INTO shipments (tracking_number, product_id, origin_city, origin_country, origin_lat, origin_lng, dest_city, dest_country, dest_lat, dest_lng, transport_mode, distance_km, weight_tonnes, emission_factor_kg_tkm, total_emissions_tco2e, status, departure_date, arrival_date, carrier_name) VALUES
('SH-2026-0891', 1, 'Antofagasta', 'Chile', -23.650900, -70.397500, 'Rotterdam', 'Netherlands', 51.924400, 4.477700, 'Sea Container', 12450.00, 42.50, 0.0160, 8.47, 'Delivered', '2026-09-01', '2026-09-24', 'Pacific Maritime'),
('SH-2026-0944', 1, 'Shenzhen', 'China', 22.543100, 114.057900, 'Frankfurt', 'Germany', 50.110900, 8.682100, 'Air Freight', 9150.00, 8.20, 0.6020, 45.17, 'Delivered', '2026-09-12', '2026-09-14', 'TransGlobal Air'),
('SH-2026-1012', 1, 'Oslo', 'Norway', 59.913900, 10.752200, 'Stuttgart', 'Germany', 48.775800, 9.182900, 'Rail Freight', 1420.00, 24.00, 0.0280, 0.95, 'Delivered', '2026-09-18', '2026-09-21', 'Atlas Intermodal'),
('SH-2026-1088', 2, 'Yokohama', 'Japan', 35.443700, 139.638000, 'Los Angeles', 'USA', 34.052200, -118.243700, 'Sea Container', 8800.00, 68.00, 0.0160, 9.57, 'Delivered', '2026-09-25', '2026-10-09', 'Pacific Maritime'),
('SH-2026-1140', 2, 'Los Angeles', 'USA', 34.052200, -118.243700, 'Austin', 'USA', 30.267200, -97.743100, 'Heavy Truck', 2250.00, 68.00, 0.0890, 13.62, 'In Transit', '2026-10-12', '2026-10-16', 'Atlas Intermodal'),
('SH-2026-1195', 3, 'Stuttgart', 'Germany', 48.775800, 9.182900, 'Paris', 'France', 48.856600, 2.352200, 'EV Van', 620.00, 4.50, 0.0150, 0.04, 'Scheduled', '2026-10-22', '2026-10-23', 'EcoDeliveries EU'),
('SH-2026-1204', 1, 'Shenzhen', 'China', 22.543100, 114.057900, 'Amsterdam', 'Netherlands', 52.367600, 4.904100, 'Air Freight', 9300.00, 11.50, 0.6020, 64.38, 'In Transit', '2026-10-15', '2026-10-17', 'TransGlobal Air');

-- Reduction Targets
INSERT IGNORE INTO reduction_targets (title, scope_target, baseline_year, baseline_value_tco2e, target_year, target_reduction_pct, target_value_tco2e, current_value_tco2e, status, key_strategy) VALUES
('Scope 1 & 2 Absolute 50% Reduction by 2030', 'Scope 1 & 2', 2022, 4350.00, 2030, 50.00, 2175.00, 2840.00, 'On Track', 'Rooftop solar, geothermal heat pumps, 100% certified renewable grid contracts for all assembly lines.'),
('Scope 3 Value Chain 42% Intensity Reduction by 2030', 'Scope 3', 2022, 18500.00, 2030, 42.00, 10730.00, 14920.00, 'Behind', 'Mandating 70% renewable electricity for Tier 1 suppliers, transitioning intercontinental freight from air to sea/rail.'),
('Net Zero Total Value Chain by 2040', 'Overall Net Zero', 2022, 22850.00, 2040, 90.00, 2285.00, 17760.00, 'On Track', 'Full circular product design, 100% bio/recycled materials, closed-loop takeback programs.');

-- Decarbonization Initiatives
INSERT IGNORE INTO decarbonization_initiatives (target_id, title, category, estimated_reduction_tco2e, implementation_year, capex_usd, roi_years, status, progress_pct) VALUES
(1, 'Austin & Stuttgart Solar Microgrid Expansion', 'Energy Efficiency', 450.00, 2024, 650000.00, 3.20, 'Completed', 100),
(1, 'Shenzhen Clean Heat Pump Retrofit', 'Energy Efficiency', 320.00, 2025, 420000.00, 2.80, 'In Progress', 65),
(2, 'Air-to-Sea Logistics Modal Shift Policy', 'Modal Shift', 1250.00, 2025, 120000.00, 0.50, 'In Progress', 70),
(2, 'Tier 1 Supplier Renewable Energy Mandate', 'Supplier Renewable PPA', 2100.00, 2026, 250000.00, 1.80, 'In Progress', 40),
(3, '100% Recycled Aluminum Enclosures for EcoBook', 'Circular Materials', 880.00, 2025, 180000.00, 1.20, 'Completed', 100),
(3, 'Customer Hardware Takeback & Refurbish Program', 'Circular Materials', 540.00, 2026, 300000.00, 3.50, 'Planned', 15);

-- Anomaly Alerts
INSERT IGNORE INTO anomaly_alerts (type, severity, title, description, affected_entity_type, affected_entity_id, detected_at, status, recommended_action, potential_reduction_impact_tco2e) VALUES
('Spike', 'Critical', 'Unusual 48% Spike in Shenzhen Electricity Carbon', 'Shenzhen Assembly Plant logged 494.1 tCO2e in Scope 2 emissions, 48% above 6-month moving average without equivalent volume increase.', 'Facility', '3', '2026-10-18 10:30:00', 'Open', 'Audit sub-metering data on HVAC and verify if off-peak load shifting equipment failed.', 145.00),
('High Carbon Transport', 'Critical', 'Unscheduled High-Emissions Air Freight SH-2026-1204', 'Shipment of 11.5 tonnes electronics dispatched via Boeing 777 Air Cargo generating 64.38 tCO2e (14.2x sea freight equivalent).', 'Shipment', '7', '2026-10-15 14:15:00', 'Open', 'Shift remaining batch to express sea-rail intermodal corridor to avoid 58 tCO2e.', 58.00),
('Certificate Expired', 'Warning', 'Shenzhen Precision Microchips ISO 14001 Audit Expired', 'Environmental management certificate expired 45 days ago without updated compliance filing.', 'Supplier', '3', '2026-10-02 09:00:00', 'In Review', 'Request immediate re-certification documentation or trigger supplier ESG penalty.', 0.00),
('Missing Data', 'Warning', 'Missing Scope 3 Packaging Data for Apex Sensor Batch #4', 'Quarterly packaging material logs are missing for 80,000 units dispatched from Stuttgart hub.', 'Product', '3', '2026-10-10 16:45:00', 'Open', 'Use automated estimation algorithm or trigger data ingestion webhook for packaging supplier.', 12.50),
('Outlier Factor', 'Info', 'Polymer Supplier Emission Factor Discrepancy', 'Synthetic demo record describing an illustrative cradle-to-gate factor comparison; third-party verification has not been established.', 'Material', '4', '2026-10-05 11:20:00', 'Resolved', 'Review source documentation and independently validate the factor before reporting.', 0.00);

-- Monthly Historical Records (2026)
INSERT IGNORE INTO monthly_emissions (year, month, month_index, scope1_tco2e, scope2_tco2e, scope3_tco2e, total_tco2e, target_trajectory_tco2e) VALUES
(2026, 'Jan', 1, 260.00, 310.00, 1420.00, 1990.00, 2050.00),
(2026, 'Feb', 2, 245.00, 295.00, 1380.00, 1920.00, 2020.00),
(2026, 'Mar', 3, 255.00, 280.00, 1410.00, 1945.00, 1990.00),
(2026, 'Apr', 4, 230.00, 260.00, 1340.00, 1830.00, 1960.00),
(2026, 'May', 5, 215.00, 245.00, 1290.00, 1750.00, 1930.00),
(2026, 'Jun', 6, 220.00, 230.00, 1310.00, 1760.00, 1900.00),
(2026, 'Jul', 7, 240.00, 265.00, 1360.00, 1865.00, 1870.00),
(2026, 'Aug', 8, 235.00, 250.00, 1320.00, 1805.00, 1840.00),
(2026, 'Sep', 9, 210.00, 240.00, 1260.00, 1710.00, 1810.00),
(2026, 'Oct', 10, 215.00, 245.00, 1275.00, 1735.00, 1780.00);

-- Factors below are illustrative project assumptions with no verified external
-- publication attached. Replace them with dated, source-linked factors before
-- using this project for actual corporate reporting.
INSERT IGNORE INTO emission_factors
    (factor_code, factor_category, factor_value, unit, geography, source_name, assumptions, valid_from)
VALUES
('natural_gas', 'fuel', 2.030000, 'kg CO2e/m3', 'Global', 'EcoPulse synthetic demo assumption', 'Illustrative natural gas combustion factor; not verified.', '2026-01-01'),
('diesel', 'fuel', 2.680000, 'kg CO2e/liter', 'Global', 'EcoPulse synthetic demo assumption', 'Illustrative diesel combustion factor; not verified.', '2026-01-01'),
('gasoline', 'fuel', 2.310000, 'kg CO2e/liter', 'Global', 'EcoPulse synthetic demo assumption', 'Illustrative gasoline combustion factor; not verified.', '2026-01-01'),
('lpg', 'fuel', 2.980000, 'kg CO2e/kg', 'Global', 'EcoPulse synthetic demo assumption', 'Illustrative LPG combustion factor; not verified.', '2026-01-01'),
('r134a', 'refrigerant_gwp', 1430.000000, 'kg CO2e/kg', 'Global', 'EcoPulse synthetic demo assumption', 'Illustrative GWP value; source/version must be confirmed for reporting.', '2026-01-01'),
('grid_electricity', 'grid', 0.280000, 'kg CO2e/kWh', 'Germany', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('grid_electricity', 'grid', 0.380000, 'kg CO2e/kWh', 'United States', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('grid_electricity', 'grid', 0.540000, 'kg CO2e/kWh', 'China', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('grid_electricity', 'grid', 0.020000, 'kg CO2e/kWh', 'Norway', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('grid_electricity', 'grid', 0.440000, 'kg CO2e/kWh', 'Japan', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('grid_electricity', 'grid', 0.220000, 'kg CO2e/kWh', 'Netherlands', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('grid_electricity', 'grid', 0.710000, 'kg CO2e/kWh', 'India', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('grid_electricity', 'grid', 0.450000, 'kg CO2e/kWh', 'Global Average', 'EcoPulse synthetic demo assumption', 'Illustrative grid factor; geography/year boundary not verified.', '2026-01-01'),
('freight', 'transport', 0.602000, 'kg CO2e/tonne-km', 'Air Freight', 'EcoPulse synthetic demo assumption', 'Illustrative factor; radiative forcing and route boundary not verified.', '2026-01-01'),
('freight', 'transport', 0.089000, 'kg CO2e/tonne-km', 'Heavy Truck', 'EcoPulse synthetic demo assumption', 'Illustrative factor; vehicle load and fuel boundary not verified.', '2026-01-01'),
('freight', 'transport', 0.028000, 'kg CO2e/tonne-km', 'Rail Freight', 'EcoPulse synthetic demo assumption', 'Illustrative factor; corridor and traction boundary not verified.', '2026-01-01'),
('freight', 'transport', 0.016000, 'kg CO2e/tonne-km', 'Sea Container', 'EcoPulse synthetic demo assumption', 'Illustrative factor; vessel, load and route boundary not verified.', '2026-01-01'),
('freight', 'transport', 0.015000, 'kg CO2e/tonne-km', 'EV Van', 'EcoPulse synthetic demo assumption', 'Illustrative factor; electricity mix and payload boundary not verified.', '2026-01-01');
