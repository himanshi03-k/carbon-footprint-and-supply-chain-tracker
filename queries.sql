-- ============================================================================
-- DBMS PRACTICAL EXAM & VIVA SQL QUERIES
-- Project: Carbon Footprint & Supply Chain Tracker (EcoPulse)
-- Database: ecopulse_ai (MySQL 8.0)
-- ============================================================================

USE ecopulse_ai;

-- ============================================================================
-- QUERY 1: Multi-Table INNER JOIN (3 Tables)
-- Objective: Trace each product's lifecycle stages with the primary material/process,
-- and calculate the carbon footprint contribution of each stage.
-- ============================================================================
SELECT 
    p.sku,
    p.name AS product_name,
    ps.stage_order,
    ps.stage_name,
    ps.facility_or_supplier_name,
    ps.location,
    ps.scope_category,
    ps.transport_mode_to_next,
    ps.distance_to_next_km,
    ps.stage_emissions_kg_co2e,
    ROUND((ps.stage_emissions_kg_co2e / p.total_footprint_kg_co2e_per_unit) * 100, 2) AS stage_percentage_of_total
FROM products p
INNER JOIN product_stages ps ON p.id = ps.product_id
ORDER BY p.id, ps.stage_order;

-- ============================================================================
-- QUERY 2: Aggregation with GROUP BY and HAVING Clause
-- Objective: Identify supplier categories where total upstream annual emissions
-- exceed 500 tCO2e, computing supplier count and average ESG score.
-- ============================================================================
SELECT 
    category,
    COUNT(id) AS supplier_count,
    ROUND(AVG(esg_score), 1) AS avg_esg_score,
    ROUND(AVG(renewable_energy_pct), 1) AS avg_renewable_pct,
    SUM(annual_emissions_tco2e) AS total_category_emissions_tco2e
FROM suppliers
GROUP BY category
HAVING total_category_emissions_tco2e > 500.00
ORDER BY total_category_emissions_tco2e DESC;

-- ============================================================================
-- QUERY 3: Complex Correlated Subquery
-- Objective: Find suppliers whose annual emissions are strictly above the average
-- emissions of suppliers within their same supply chain Tier.
-- ============================================================================
SELECT 
    s.id,
    s.code,
    s.name,
    s.tier,
    s.country,
    s.annual_emissions_tco2e,
    ROUND((
        SELECT AVG(s_sub.annual_emissions_tco2e)
        FROM suppliers s_sub
        WHERE s_sub.tier = s.tier
    ), 2) AS tier_average_emissions_tco2e
FROM suppliers s
WHERE s.annual_emissions_tco2e > (
    SELECT AVG(s_sub.annual_emissions_tco2e)
    FROM suppliers s_sub
    WHERE s_sub.tier = s.tier
)
ORDER BY s.tier, s.annual_emissions_tco2e DESC;

-- ============================================================================
-- QUERY 4: Window Functions (DENSE_RANK & PARTITION BY)
-- Objective: Rank suppliers by ESG Score within each supply chain Tier.
-- ============================================================================
SELECT 
    tier,
    code,
    name,
    country,
    carbon_rating,
    renewable_energy_pct,
    esg_score,
    DENSE_RANK() OVER (
        PARTITION BY tier 
        ORDER BY esg_score DESC
    ) AS tier_rank
FROM suppliers
ORDER BY tier, tier_rank;

-- ============================================================================
-- QUERY 5: Common Table Expression (CTE) & Net Target Gap Analysis
-- Objective: Calculate total facility emissions (Scope 1 + Scope 2) and benchmark
-- against the company baseline Scope 1 & 2 target.
-- ============================================================================
WITH FacilityEmissionsSummary AS (
    SELECT 
        SUM(scope1_annual_tco2e) AS total_scope1,
        SUM(scope2_annual_tco2e) AS total_scope2,
        SUM(scope1_annual_tco2e + scope2_annual_tco2e) AS total_operational_tco2e
    FROM facilities
),
BaselineTarget AS (
    SELECT 
        baseline_scope1_tco2e + baseline_scope2_tco2e AS baseline_ops,
        baseline_year,
        name AS company_name
    FROM company_profile
    LIMIT 1
)
SELECT 
    b.company_name,
    b.baseline_year,
    b.baseline_ops AS baseline_emissions_tco2e,
    f.total_scope1,
    f.total_scope2,
    f.total_operational_tco2e AS current_operational_tco2e,
    ROUND(b.baseline_ops - f.total_operational_tco2e, 2) AS absolute_reduction_tco2e,
    ROUND(((b.baseline_ops - f.total_operational_tco2e) / b.baseline_ops) * 100, 2) AS percent_reduction_achieved
FROM FacilityEmissionsSummary f
CROSS JOIN BaselineTarget b;

-- ============================================================================
-- QUERY 6: LEFT OUTER JOIN for Data Completeness Auditing
-- Objective: Find materials that currently do not have a greener circular substitute
-- mapped, identifying circularity R&D opportunities.
-- ============================================================================
SELECT 
    m.id AS material_id,
    m.name AS primary_material,
    m.category,
    m.emission_factor_kg_co2e_per_kg AS baseline_ef,
    sub.name AS green_substitute_name,
    sub.emission_factor_kg_co2e_per_kg AS substitute_ef,
    CASE 
        WHEN sub.id IS NULL THEN 'Circularity Gap: No Substitute Defined'
        ELSE 'Sustainable Substitute Available'
    END AS circularity_status
FROM materials m
LEFT JOIN materials sub ON sub.alternative_for_id = m.id
WHERE m.is_greener_alternative = 0
ORDER BY m.emission_factor_kg_co2e_per_kg DESC;

-- ============================================================================
-- QUERY 7: Freight analysis using the effective-dated database factor
-- Objective: Detect high-emission shipments (Air Freight) and compute theoretical
-- savings if shifted to maritime or rail corridors.
-- ============================================================================
SELECT 
    tracking_number,
    carrier_name,
    origin_city,
    dest_city,
    transport_mode,
    weight_tonnes,
    distance_km,
    total_emissions_tco2e,
    ROUND((s.weight_tonnes * s.distance_km * sea.factor_value) / 1000, 2) AS ocean_freight_equivalent_tco2e,
    ROUND(s.total_emissions_tco2e - ((s.weight_tonnes * s.distance_km * sea.factor_value) / 1000), 2) AS potential_savings_tco2e
FROM shipments s
JOIN emission_factors sea
  ON sea.factor_category = 'transport'
 AND sea.factor_code = 'freight'
 AND sea.geography = 'Sea Container'
 AND sea.is_active = 1
 AND sea.valid_from <= CURRENT_DATE
 AND (sea.valid_to IS NULL OR sea.valid_to >= CURRENT_DATE)
WHERE s.transport_mode = 'Air Freight'
ORDER BY potential_savings_tco2e DESC;

-- ============================================================================
-- QUERY 8: Relational View Querying
-- Objective: Query the pre-compiled Product Lifecycle View with calculated metrics.
-- ============================================================================
SELECT 
    product_name,
    category,
    annual_production_volume,
    total_footprint_kg_co2e_per_unit,
    target_footprint_kg_co2e_per_unit,
    ROUND(total_footprint_kg_co2e_per_unit - target_footprint_kg_co2e_per_unit, 2) AS gap_to_target_kg,
    annual_product_tco2e
FROM v_product_carbon_breakdown
ORDER BY gap_to_target_kg DESC;

-- ============================================================================
-- QUERY 9: Decarbonization Capex & ROI Efficiency Metric
-- Objective: Rank corporate initiatives by abatement cost efficiency ($ / tCO2e saved).
-- ============================================================================
SELECT 
    i.title AS initiative_name,
    i.category,
    i.implementation_year,
    i.estimated_reduction_tco2e,
    i.capex_usd,
    i.roi_years,
    i.status,
    ROUND(i.capex_usd / NULLIF(i.estimated_reduction_tco2e, 0), 2) AS cost_per_tco2e_abated_usd
FROM decarbonization_initiatives i
ORDER BY cost_per_tco2e_abated_usd ASC;

-- ============================================================================
-- QUERY 10: ACID transaction demonstration (each execution uses a fresh key)
-- Objective: Safely log a shipment and insert a corresponding anomaly alert if
-- the shipment uses Air Freight for over 5 tonnes of cargo.
-- ============================================================================
START TRANSACTION;

SET @demo_tracking_number = CONCAT('SH-DEMO-', UUID_SHORT());
SET @demo_weight_tonnes = 6.50;
SET @demo_distance_km = 9350.00;

SELECT factor_value INTO @demo_air_factor
FROM emission_factors
WHERE factor_category = 'transport'
  AND factor_code = 'freight'
  AND geography = 'Air Freight'
  AND is_active = 1
  AND valid_from <= CURRENT_DATE
  AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
ORDER BY valid_from DESC
LIMIT 1;

SELECT factor_value INTO @demo_sea_factor
FROM emission_factors
WHERE factor_category = 'transport'
  AND factor_code = 'freight'
  AND geography = 'Sea Container'
  AND is_active = 1
  AND valid_from <= CURRENT_DATE
  AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
ORDER BY valid_from DESC
LIMIT 1;

SET @demo_air_emissions = ROUND(
    @demo_weight_tonnes * @demo_distance_km * @demo_air_factor / 1000, 2
);
SET @demo_sea_emissions = ROUND(
    @demo_weight_tonnes * @demo_distance_km * @demo_sea_factor / 1000, 2
);
SET @demo_potential_savings = ROUND(
    @demo_air_emissions - @demo_sea_emissions, 2
);

-- Step 1: Insert shipment record
INSERT INTO shipments (
    tracking_number, product_id, origin_city, origin_country, origin_lat, origin_lng,
    dest_city, dest_country, dest_lat, dest_lng, transport_mode, distance_km,
    weight_tonnes, emission_factor_kg_tkm, total_emissions_tco2e, status,
    departure_date, carrier_name
) VALUES (
    @demo_tracking_number, 1, 'Taipei', 'Taiwan', 25.0330, 121.5654,
    'Frankfurt', 'Germany', 50.1109, 8.6821, 'Air Freight', @demo_distance_km,
    @demo_weight_tonnes, @demo_air_factor, @demo_air_emissions, 'In Transit',
    CURDATE(), 'Synthetic Demo Carrier'
);

-- Step 2: Insert automated anomaly alert (Triggered by business rule: Air cargo > 5t)
INSERT INTO anomaly_alerts (
    type, severity, title, description, affected_entity_type, affected_entity_id,
    detected_at, status, recommended_action, potential_reduction_impact_tco2e
) VALUES (
    'High Carbon Transport', 'Critical',
    CONCAT('Synthetic demo Air Freight ', @demo_tracking_number, ' Exceeds 5t Threshold'),
    CONCAT(
        'Illustrative air leg emits ', @demo_air_emissions,
        ' tCO2e; factor-based sea equivalent emits ', @demo_sea_emissions, ' tCO2e.'
    ),
    'Shipment', @demo_tracking_number, NOW(), 'Open',
    'Review shipment mode options; factors and scenario records are illustrative.',
    @demo_potential_savings
);

-- Commit transaction ensuring both records are persisted atomically
COMMIT;

-- Verify the atomically inserted shipment
SELECT tracking_number, transport_mode, total_emissions_tco2e
FROM shipments
WHERE tracking_number = @demo_tracking_number;

-- ============================================================================
-- QUERY 11: Monthly emissions trend and target variance by calendar period
-- ============================================================================
SELECT
    STR_TO_DATE(CONCAT(year, '-', LPAD(month_index, 2, '0'), '-01'), '%Y-%m-%d') AS reporting_month,
    SUM(scope1_tco2e) AS scope1_tco2e,
    SUM(scope2_tco2e) AS scope2_tco2e,
    SUM(scope3_tco2e) AS scope3_tco2e,
    SUM(total_tco2e) AS total_tco2e,
    SUM(target_trajectory_tco2e) AS target_trajectory_tco2e,
    SUM(total_tco2e - target_trajectory_tco2e) AS variance_tco2e
FROM monthly_emissions
WHERE year BETWEEN YEAR(CURRENT_DATE) - 5 AND YEAR(CURRENT_DATE)
GROUP BY year, month_index
ORDER BY year, month_index;

-- ============================================================================
-- QUERY 12: Current emission-factor register with provenance and effective dates
-- ============================================================================
SELECT factor_category, factor_code, geography, factor_value, unit,
       source_name, source_url, assumptions, valid_from, valid_to
FROM emission_factors
WHERE is_active = 1
  AND valid_from <= CURRENT_DATE
  AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
ORDER BY factor_category, factor_code, geography;
