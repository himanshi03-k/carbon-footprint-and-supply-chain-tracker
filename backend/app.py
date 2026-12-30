"""
Flask REST API for Carbon Footprint & Supply Chain Tracker
AI-Powered Sustainability Platform
"""

import os
import math
from datetime import date
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

if __package__:
    from . import ai_advisor, anomaly_engine, calc_engine, database
    from .database import get_db, init_db
else:
    import ai_advisor
    import anomaly_engine
    import calc_engine
    import database
    from database import get_db, init_db

DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
app = Flask(__name__, static_folder=DIST_DIR if os.path.exists(DIST_DIR) else None, static_url_path="")
CORS(app)

@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({
        "status": "healthy",
        "service": "Carbon Footprint & Supply Chain Tracker API",
        "version": "1.0.0",
        "active_engine": database.get_active_engine()
    })

@app.route("/api/db/status", methods=["GET"])
def db_status():
    engine = database.get_active_engine()
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM suppliers")
    sup_cnt = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM products")
    prod_cnt = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM shipments")
    ship_cnt = cursor.fetchone()[0]
    conn.close()

    return jsonify({
        "active_engine": engine,
        "database_name": database.DB_NAME,
        "host": database.DB_HOST,
        "port": database.DB_PORT,
        "tables_status": {
            "suppliers": sup_cnt,
            "products": prod_cnt,
            "shipments": ship_cnt
        }
    })

@app.route("/api/emission-factors", methods=["GET"])
def get_emission_factors():
    return jsonify(database.list_emission_factors())

# ----------------- DASHBOARD & OVERVIEW -----------------
@app.route("/api/dashboard/stats", methods=["GET"])
def get_dashboard_stats():
    conn = get_db()
    cursor = conn.cursor()

    # Company info
    cursor.execute("SELECT * FROM company_profile LIMIT 1")
    company = dict(cursor.fetchone() or {})

    # Scope 1 & 2 from facilities
    cursor.execute("SELECT SUM(scope1_annual_tco2e), SUM(scope2_annual_tco2e) FROM facilities")
    f_res = cursor.fetchone()
    scope1_total = round(f_res[0] or 0.0, 1)
    scope2_total = round(f_res[1] or 0.0, 1)

    # Scope 3 from suppliers + shipments
    cursor.execute("SELECT SUM(annual_emissions_tco2e) FROM suppliers")
    sup_emissions = round(cursor.fetchone()[0] or 0.0, 1)

    cursor.execute("SELECT SUM(total_emissions_tco2e) FROM shipments")
    ship_emissions = round(cursor.fetchone()[0] or 0.0, 1)

    scope3_total = round(sup_emissions + ship_emissions, 1)
    total_emissions = round(scope1_total + scope2_total + scope3_total, 1)
    baseline_total = sum(
        float(company.get(column) or 0)
        for column in (
            "baseline_scope1_tco2e",
            "baseline_scope2_tco2e",
            "baseline_scope3_tco2e",
        )
    )
    baseline_reduction_pct = (
        round((baseline_total - total_emissions) / baseline_total * 100, 1)
        if baseline_total
        else 0
    )

    # Counts
    cursor.execute("SELECT COUNT(*) FROM suppliers")
    supplier_count = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM suppliers WHERE iso_14001_certified = 1")
    audited_supplier_count = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM products")
    product_count = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM reduction_targets")
    target_count = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM shipments")
    shipment_count = cursor.fetchone()[0]

    # Monthly trend data
    cursor.execute("SELECT * FROM monthly_emissions ORDER BY month_index ASC")
    monthly_rows = [dict(r) for r in cursor.fetchall()]

    # Stage breakdown across all products
    cursor.execute("""
        SELECT stage_name, SUM(stage_emissions_kg_co2e) as total_kg
        FROM product_stages
        GROUP BY stage_name
        ORDER BY total_kg DESC
    """)
    stage_breakdown = [{"stage": r["stage_name"], "emissions_kg": round(r["total_kg"], 1)} for r in cursor.fetchall()]

    # Emissions by transport mode
    cursor.execute("""
        SELECT transport_mode, SUM(total_emissions_tco2e) as mode_emissions, COUNT(*) as shipment_count
        FROM shipments
        GROUP BY transport_mode
    """)
    transport_breakdown = [{"mode": r["transport_mode"], "tco2e": round(r["mode_emissions"], 2), "count": r["shipment_count"]} for r in cursor.fetchall()]

    cursor.execute(
        """
        SELECT geography, factor_value
        FROM emission_factors
        WHERE factor_category = 'transport'
          AND factor_code = 'freight'
          AND is_active = 1
          AND valid_from <= CURRENT_DATE
          AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
        """
    )
    mode_factors = {row["geography"]: float(row["factor_value"]) for row in cursor.fetchall()}
    air_factor = mode_factors.get("Air Freight", 0)
    sea_factor = mode_factors.get("Sea Container", 0)
    modal_shift_reduction_ratio = (
        max(0, 1 - sea_factor / air_factor) if air_factor else 0
    )

    # Data Quality summary
    dq_summary = anomaly_engine.get_data_quality_summary()

    conn.close()

    return jsonify({
        "company": company,
        "kpis": {
            "total_emissions_tco2e": total_emissions,
            "baseline_reduction_pct": baseline_reduction_pct,
            "scope1_tco2e": scope1_total,
            "scope1_pct": round((scope1_total / total_emissions * 100), 1) if total_emissions else 0,
            "scope2_tco2e": scope2_total,
            "scope2_pct": round((scope2_total / total_emissions * 100), 1) if total_emissions else 0,
            "scope3_tco2e": scope3_total,
            "scope3_pct": round((scope3_total / total_emissions * 100), 1) if total_emissions else 0,
            "supplier_count": supplier_count,
            "audited_supplier_count": audited_supplier_count,
            "product_count": product_count,
            "target_count": target_count,
            "shipment_count": shipment_count,
            "open_anomalies": dq_summary["open_anomalies"],
            "in_review_anomalies": dq_summary["in_review_anomalies"],
            "resolved_anomalies": dq_summary["resolved_anomalies"],
            "total_anomalies": dq_summary["total_anomalies"],
            "critical_anomalies": dq_summary["critical_issues"],
            "data_quality_score": dq_summary["data_quality_score"]
        },
        "monthly_trends": monthly_rows,
        "stage_breakdown": stage_breakdown,
        "transport_breakdown": transport_breakdown,
        "scenario_factors": {
            "modal_shift_reduction_ratio": modal_shift_reduction_ratio,
        },
        "data_notice": "Synthetic demo records and factors are illustrative, not verified emissions data.",
        "scope3_definition": (
            "Application aggregation: supplier annual emissions plus shipment "
            "emissions; category overlap has not been validated or removed."
        ),
        "data_quality_summary": dq_summary
    })

# ----------------- PRODUCTS & LIFECYCLE -----------------
@app.route("/api/products", methods=["GET"])
def get_products():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM products ORDER BY id ASC")
    products = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(products)

@app.route("/api/products/<int:prod_id>/lifecycle", methods=["GET"])
def get_product_lifecycle(prod_id):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM products WHERE id = ?", (prod_id,))
    prod = cursor.fetchone()
    if not prod:
        conn.close()
        return jsonify({"error": "Product not found"}), 404
    
    product_dict = dict(prod)

    cursor.execute("""
        SELECT * FROM product_stages 
        WHERE product_id = ? 
        ORDER BY stage_order ASC
    """, (prod_id,))
    stages = [dict(r) for r in cursor.fetchall()]
    conn.close()

    total_stage_emissions = sum(s["stage_emissions_kg_co2e"] for s in stages)

    return jsonify({
        "product": product_dict,
        "stages": stages,
        "total_stage_emissions_kg_co2e": round(total_stage_emissions, 2),
        "stage_count": len(stages)
    })

@app.route("/api/products", methods=["POST"])
def create_product():
    data = request.json or {}
    sku = data.get("sku")
    name = data.get("name")
    category = data.get("category", "General")
    weight = float(data.get("unit_weight_kg", 1.0))
    volume = int(data.get("annual_production_volume", 1000))
    footprint = float(data.get("total_footprint_kg_co2e_per_unit", 10.0))
    target = float(data.get("target_footprint_kg_co2e_per_unit", 7.0))

    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO products (sku, name, category, unit_weight_kg, annual_production_volume, total_footprint_kg_co2e_per_unit, target_footprint_kg_co2e_per_unit)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (sku, name, category, weight, volume, footprint, target))
        new_id = cursor.lastrowid

    return jsonify({"id": new_id, "message": "Product created successfully"}), 201

# ----------------- SUPPLIERS -----------------
@app.route("/api/suppliers", methods=["GET"])
def get_suppliers():
    conn = get_db()
    cursor = conn.cursor()
    
    tier = request.args.get("tier")
    category = request.args.get("category")
    search = request.args.get("search")

    query = "SELECT * FROM suppliers WHERE 1=1"
    params = []

    if tier:
        query += " AND tier = ?"
        params.append(tier)
    if category:
        query += " AND category = ?"
        params.append(category)
    if search:
        query += " AND (name LIKE ? OR country LIKE ? OR code LIKE ?)"
        term = f"%{search}%"
        params.extend([term, term, term])

    query += " ORDER BY esg_score DESC"
    cursor.execute(query, params)
    suppliers = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(suppliers)

@app.route("/api/suppliers", methods=["POST"])
def create_supplier():
    d = request.json or {}
    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO suppliers (name, code, country, city, latitude, longitude, tier, category, esg_score, carbon_rating, renewable_energy_pct, iso_14001_certified, cdp_reported, annual_emissions_tco2e, contact_email, status, last_audit_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            d.get("name"), d.get("code"), d.get("country"), d.get("city"),
            float(d.get("latitude", 0.0)), float(d.get("longitude", 0.0)),
            int(d.get("tier", 1)), d.get("category", "Components"),
            int(d.get("esg_score", 70)), d.get("carbon_rating", "B"),
            float(d.get("renewable_energy_pct", 50.0)),
            1 if d.get("iso_14001_certified") else 0,
            1 if d.get("cdp_reported") else 0,
            float(d.get("annual_emissions_tco2e", 100.0)),
            d.get("contact_email"), d.get("status", "Active"),
            d.get("last_audit_date", "2026-01-01")
        ))
        new_id = cursor.lastrowid
    return jsonify({"id": new_id, "message": "Supplier created"}), 201

@app.route("/api/suppliers/<int:sup_id>", methods=["PUT"])
def update_supplier(sup_id):
    d = request.json or {}
    certification = (
        int(bool(d["iso_14001_certified"]))
        if "iso_14001_certified" in d
        else None
    )
    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE suppliers SET
                name = COALESCE(?, name),
                country = COALESCE(?, country),
                tier = COALESCE(?, tier),
                category = COALESCE(?, category),
                esg_score = COALESCE(?, esg_score),
                carbon_rating = COALESCE(?, carbon_rating),
                renewable_energy_pct = COALESCE(?, renewable_energy_pct),
                iso_14001_certified = COALESCE(?, iso_14001_certified),
                annual_emissions_tco2e = COALESCE(?, annual_emissions_tco2e),
                status = COALESCE(?, status)
            WHERE id = ?
        """, (
            d.get("name"), d.get("country"), d.get("tier"), d.get("category"),
            d.get("esg_score"), d.get("carbon_rating"), d.get("renewable_energy_pct"),
            certification, d.get("annual_emissions_tco2e"), d.get("status"),
            sup_id
        ))
    return jsonify({"message": "Supplier updated"})

@app.route("/api/suppliers/<int:sup_id>", methods=["DELETE"])
def delete_supplier(sup_id):
    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM suppliers WHERE id = ?", (sup_id,))
    return jsonify({"message": "Supplier deleted"})

@app.route("/api/suppliers/compare", methods=["GET"])
def compare_suppliers():
    ids_param = request.args.get("ids")
    conn = get_db()
    cursor = conn.cursor()

    if ids_param:
        id_list = [int(x) for x in ids_param.split(",") if x.isdigit()]
        placeholders = ",".join("?" for _ in id_list)
        cursor.execute(f"SELECT * FROM suppliers WHERE id IN ({placeholders})", id_list)
    else:
        # Default to top 3 suppliers
        cursor.execute("SELECT * FROM suppliers ORDER BY esg_score DESC LIMIT 3")

    suppliers = [dict(r) for r in cursor.fetchall()]
    conn.close()

    # Format radar metrics for frontend charts
    # Dimensions: Carbon Efficiency, Renewable Energy, Certification Score, Transparency, Low Waste Index
    radar_data = [
        {"metric": "Carbon Efficiency"},
        {"metric": "Renewable Energy %"},
        {"metric": "ISO 14001 recorded flag"},
        {"metric": "CDP reporting flag"},
        {"metric": "Overall ESG"}
    ]

    for sup in suppliers:
        name_key = sup["name"]
        # Score transforms
        c_eff = max(10, 100 - min(90, int(sup["annual_emissions_tco2e"] / 25)))
        ren_pct = sup["renewable_energy_pct"]
        cert_sc = 100 if sup["iso_14001_certified"] else 20
        cdp_sc = 100 if sup["cdp_reported"] else 30
        esg_sc = sup["esg_score"]

        radar_data[0][name_key] = c_eff
        radar_data[1][name_key] = ren_pct
        radar_data[2][name_key] = cert_sc
        radar_data[3][name_key] = cdp_sc
        radar_data[4][name_key] = esg_sc

    return jsonify({
        "suppliers": suppliers,
        "radar_data": radar_data
    })

# ----------------- MATERIALS -----------------
@app.route("/api/materials", methods=["GET"])
def get_materials():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT m.*, s.name as supplier_name, s.carbon_rating as supplier_rating
        FROM materials m
        LEFT JOIN suppliers s ON m.supplier_id = s.id
        ORDER BY m.emission_factor_kg_co2e_per_kg DESC
    """)
    materials = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(materials)

# ----------------- FACILITIES -----------------
@app.route("/api/facilities", methods=["GET"])
def get_facilities():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM facilities ORDER BY (scope1_annual_tco2e + scope2_annual_tco2e) DESC")
    facilities = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(facilities)

@app.route("/api/facilities", methods=["POST"])
def create_facility():
    d = request.json or {}
    try:
        elec = float(d.get("monthly_electricity_kwh", 0))
        gas = float(d.get("monthly_natural_gas_m3", 0))
        solar = float(d.get("onsite_solar_kwh", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Energy values must be numeric"}), 400
    country = d.get("country")
    if not country:
        return jsonify({"error": "Country is required"}), 400
    try:
        grid_factor = database.get_emission_factor(
            "grid", "grid_electricity", country
        )
        gas_factor = database.get_emission_factor("fuel", "natural_gas")
    except LookupError as error:
        return jsonify({"error": str(error)}), 400

    grid_ef = float(grid_factor["factor_value"])
    s1 = round((gas * 12 * float(gas_factor["factor_value"])) / 1000.0, 2)
    s2 = round((max(0, elec - solar) * 12 * grid_ef) / 1000.0, 2)

    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO facilities (name, facility_type, country, city, latitude, longitude, grid_emission_factor_kg_kwh, monthly_electricity_kwh, monthly_natural_gas_m3, onsite_solar_kwh, scope1_annual_tco2e, scope2_annual_tco2e, manager_name)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            d.get("name"), d.get("facility_type", "Factory"), country, d.get("city"),
            float(d.get("latitude", 0.0)), float(d.get("longitude", 0.0)),
            grid_ef, elec, gas, solar, s1, s2, d.get("manager_name")
        ))
        new_id = cursor.lastrowid
    return jsonify({"id": new_id, "message": "Facility created", "scope1_tco2e": s1, "scope2_tco2e": s2}), 201

# ----------------- SHIPMENTS -----------------
@app.route("/api/shipments", methods=["GET"])
def get_shipments():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT s.*, p.name as product_name
        FROM shipments s
        LEFT JOIN products p ON s.product_id = p.id
        ORDER BY s.id DESC
    """)
    shipments = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(shipments)

@app.route("/api/shipments", methods=["POST"])
def create_shipment():
    d = request.json or {}
    try:
        weight = float(d.get("weight_tonnes", 1.0))
        distance = float(d.get("distance_km", 100.0))
    except (TypeError, ValueError):
        return jsonify({"error": "Shipment weight and distance must be numeric"}), 400
    mode = d.get("transport_mode", "Heavy Truck")
    try:
        factor = database.get_emission_factor("transport", "freight", mode)
    except LookupError as error:
        return jsonify({"error": str(error)}), 400
    calc = calc_engine.calculate_freight(weight, distance, mode, factor)

    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO shipments (tracking_number, product_id, origin_city, origin_country, origin_lat, origin_lng, dest_city, dest_country, dest_lat, dest_lng, transport_mode, distance_km, weight_tonnes, emission_factor_kg_tkm, total_emissions_tco2e, status, departure_date, arrival_date, carrier_name)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            d.get("tracking_number"), d.get("product_id"),
            d.get("origin_city"), d.get("origin_country"),
            float(d.get("origin_lat", 0.0)), float(d.get("origin_lng", 0.0)),
            d.get("dest_city"), d.get("dest_country"),
            float(d.get("dest_lat", 0.0)), float(d.get("dest_lng", 0.0)),
            mode, distance, weight, calc["emission_factor_kg_tkm"], calc["total_tco2e"],
            d.get("status", "In Transit"), d.get("departure_date"), d.get("arrival_date"), d.get("carrier_name")
        ))
        new_id = cursor.lastrowid
    return jsonify({"id": new_id, "calculation": calc}), 201

# ----------------- TARGETS & INITIATIVES -----------------
@app.route("/api/targets", methods=["GET"])
def get_targets():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM reduction_targets ORDER BY id ASC")
    targets = [dict(r) for r in cursor.fetchall()]

    for t in targets:
        cursor.execute("SELECT * FROM decarbonization_initiatives WHERE target_id = ?", (t["id"],))
        t["initiatives"] = [dict(r) for r in cursor.fetchall()]
        
        # Calculate progress % toward target
        base = t["baseline_value_tco2e"]
        curr = t["current_value_tco2e"]
        tgt = t["target_value_tco2e"]
        needed = base - tgt
        achieved = base - curr
        t["progress_pct"] = round(min(100.0, max(0.0, (achieved / needed * 100.0))), 1) if needed > 0 else 0

    conn.close()
    return jsonify(targets)

@app.route("/api/targets", methods=["POST"])
def create_target():
    d = request.get_json(silent=True) or {}
    title = str(d.get("title") or "").strip()
    scope_target = str(d.get("scope_target") or "").strip()
    key_strategy = str(d.get("key_strategy") or "").strip()
    if not title or not scope_target or not key_strategy:
        return jsonify({"error": "Title, scope, and strategy are required"}), 400

    try:
        baseline_year = int(d["baseline_year"])
        target_year = int(d["target_year"])
        baseline_value = float(d["baseline_value_tco2e"])
        current_value = float(d.get("current_value_tco2e", baseline_value))
        reduction_pct = float(d["target_reduction_pct"])
    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Target years, emissions, and reduction percentage must be valid numbers"}), 400

    if (
        target_year <= baseline_year
        or not all(math.isfinite(value) for value in (baseline_value, current_value, reduction_pct))
        or baseline_value < 0
        or current_value < 0
        or not 0 <= reduction_pct <= 100
    ):
        return jsonify({"error": "Target years and emissions must be non-negative, with a 0-100% reduction and target year after baseline"}), 400

    target_value = baseline_value * (1 - reduction_pct / 100)
    status = "On Track" if current_value <= baseline_value else "Behind"
    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO reduction_targets (title, scope_target, baseline_year, baseline_value_tco2e, target_year, target_reduction_pct, target_value_tco2e, current_value_tco2e, status, key_strategy)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            title, scope_target, baseline_year, baseline_value, target_year,
            reduction_pct, target_value, current_value, status, key_strategy
        ))
        new_id = cursor.lastrowid
    return jsonify({"id": new_id, "message": "Target added"}), 201

# ----------------- ANOMALIES & AUDIT -----------------
@app.route("/api/anomalies", methods=["GET"])
def get_anomalies():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM anomaly_alerts ORDER BY CASE severity WHEN 'Critical' THEN 1 WHEN 'Warning' THEN 2 ELSE 3 END, detected_at DESC")
    alerts = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(alerts)

@app.route("/api/anomalies/summary", methods=["GET"])
def get_anomaly_summary():
    return jsonify(anomaly_engine.get_data_quality_summary())

@app.route("/api/anomalies/scan", methods=["POST"])
def scan_anomalies():
    res = anomaly_engine.run_anomaly_scan()
    return jsonify(res)

@app.route("/api/anomalies/<int:alert_id>/status", methods=["PUT"])
def update_anomaly_status(alert_id):
    d = request.get_json(silent=True) or {}
    new_status = d.get("status")
    if new_status not in {"Open", "In Review", "Resolved"}:
        return jsonify({"error": "Status must be Open, In Review, or Resolved"}), 400
    with database.transaction() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE anomaly_alerts SET status = ? WHERE id = ?", (new_status, alert_id))
        if cursor.rowcount == 0:
            cursor.execute("SELECT id FROM anomaly_alerts WHERE id = ?", (alert_id,))
            if cursor.fetchone() is None:
                return jsonify({"error": "Anomaly not found"}), 404
    return jsonify({"message": f"Anomaly status updated to {new_status}"})

# ----------------- CALCULATION & SIMULATION -----------------
@app.route("/api/calculate", methods=["POST"])
def perform_calculation():
    d = request.json or {}
    calc_type = d.get("type", "scope1")

    if calc_type not in {
        "scope1", "scope2", "freight", "modal_shift", "material_substitution"
    }:
        return jsonify({"error": "Unknown calculation type"}), 400

    try:
        if calc_type == "scope1":
            factors = {
                code: database.get_emission_factor("fuel", code)
                for code in ("natural_gas", "diesel", "gasoline", "r134a")
            }
            res = calc_engine.calculate_scope1(
                natural_gas_m3=float(d.get("natural_gas_m3", 0)),
                diesel_liters=float(d.get("diesel_liters", 0)),
                gasoline_liters=float(d.get("gasoline_liters", 0)),
                refrigerant_leakage_kg=float(d.get("refrigerant_leakage_kg", 0)),
                emission_factors=factors,
            )
        elif calc_type == "scope2":
            geography = d.get("geography", "Global Average")
            factor = database.get_emission_factor(
                "grid", "grid_electricity", geography
            )
            res = calc_engine.calculate_scope2(
                electricity_kwh=float(d.get("electricity_kwh", 0)),
                emission_factor=factor,
                renewable_pct=float(d.get("renewable_pct", 0)),
                onsite_solar_kwh=float(d.get("onsite_solar_kwh", 0)),
            )
        elif calc_type == "freight":
            mode = d.get("transport_mode", "Heavy Truck")
            factor = database.get_emission_factor("transport", "freight", mode)
            res = calc_engine.calculate_freight(
                weight_tonnes=float(d.get("weight_tonnes", 1)),
                distance_km=float(d.get("distance_km", 100)),
                transport_mode=mode,
                emission_factor=factor,
            )
        elif calc_type == "modal_shift":
            current_mode = d.get("current_mode", "Air Freight")
            target_mode = d.get("target_mode", "Sea Container")
            factors = {
                mode: database.get_emission_factor("transport", "freight", mode)
                for mode in {current_mode, target_mode}
            }
            res = calc_engine.simulate_modal_shift(
                weight_tonnes=float(d.get("weight_tonnes", 10)),
                distance_km=float(d.get("distance_km", 1000)),
                current_mode=current_mode,
                target_mode=target_mode,
                emission_factors=factors,
            )
        else:
            original_id = int(d["original_material_id"])
            alternative_id = int(d["alternative_material_id"])
            if original_id == alternative_id:
                return jsonify({"error": "Choose two different materials"}), 400
            connection = get_db()
            try:
                cursor = connection.cursor()
                cursor.execute(
                    """
                    SELECT id, name, emission_factor_kg_co2e_per_kg
                    FROM materials
                    WHERE id IN (?, ?)
                    """,
                    (original_id, alternative_id),
                )
                materials = {row["id"]: dict(row) for row in cursor.fetchall()}
            finally:
                connection.close()
            if original_id not in materials or alternative_id not in materials:
                return jsonify({"error": "One or both materials were not found"}), 404
            res = calc_engine.simulate_material_substitution(
                weight_kg=float(d.get("weight_kg", 1.0)),
                original_ef=float(
                    materials[original_id]["emission_factor_kg_co2e_per_kg"]
                ),
                alternative_ef=float(
                    materials[alternative_id]["emission_factor_kg_co2e_per_kg"]
                ),
                production_volume=int(d.get("production_volume", 1000)),
            )
            res["original_material"] = materials[original_id]["name"]
            res["alternative_material"] = materials[alternative_id]["name"]
    except LookupError as error:
        return jsonify({"error": str(error)}), 400
    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Invalid or missing calculation input"}), 400

    return jsonify(res)

# ----------------- AI SUSTAINABILITY ADVISOR -----------------
@app.route("/api/ai/chat", methods=["POST"])
def chat_ai():
    d = request.get_json(silent=True) or {}
    message = d.get("message", "")
    if not isinstance(message, str) or not message.strip():
        return jsonify({"error": "Message cannot be empty"}), 400

    response = ai_advisor.answer_sustainability_query(message)
    return jsonify(response)

# ----------------- AUDIT EXPORT -----------------
@app.route("/api/export/report", methods=["GET"])
def export_sustainability_report():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM company_profile LIMIT 1")
    company = dict(cursor.fetchone() or {})

    cursor.execute("SELECT * FROM suppliers ORDER BY esg_score DESC")
    suppliers = [dict(r) for r in cursor.fetchall()]

    cursor.execute("SELECT * FROM products")
    products = [dict(r) for r in cursor.fetchall()]

    cursor.execute("SELECT * FROM reduction_targets")
    targets = [dict(r) for r in cursor.fetchall()]

    cursor.execute("SELECT * FROM anomaly_alerts")
    anomalies = [dict(r) for r in cursor.fetchall()]

    conn.close()

    return jsonify({
        "report_title": "Illustrative Sustainability Data Export",
        "generated_at": date.today().isoformat(),
        "standard": "No framework verification or assurance performed.",
        "company": company,
        "supplier_audit_count": len(suppliers),
        "product_portfolio_count": len(products),
        "targets": targets,
        "anomalies_detected": len(anomalies),
        "suppliers": suppliers
    })

@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    if path.startswith("api/"):
        return jsonify({"error": "Endpoint not found"}), 404
    if app.static_folder:
        file_path = os.path.join(app.static_folder, path)
        if path and os.path.exists(file_path) and not os.path.isdir(file_path):
            return send_from_directory(app.static_folder, path)
        index_file = os.path.join(app.static_folder, "index.html")
        if os.path.exists(index_file):
            return send_from_directory(app.static_folder, "index.html")
    return jsonify({"message": "EcoPulse Sustainability API running. Build frontend/dist to view UI directly."})

if __name__ == "__main__":
    init_db()
    print("Starting Carbon Footprint & Supply Chain Tracker Backend on port 5000...")
    app.run(host="0.0.0.0", port=5000, debug=True)
