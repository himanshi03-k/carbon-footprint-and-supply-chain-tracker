"""
Rule-based anomaly and data-completeness checks.
Scans selected supply-chain records for threshold outliers and missing fields.
"""

from datetime import datetime, timedelta

if __package__:
    from . import database
else:
    import database


def _run_anomaly_scan(conn):
    """
    Executes the configured heuristic checks across database entities.
    Inserts newly discovered anomalies and returns current data quality metrics.
    """
    cursor = conn.cursor()

    anomalies_found = []

    # 1. Check for Missing Supplier ESG / Audit Data
    cursor.execute("""
        SELECT id, name, code, iso_14001_certified, cdp_reported, renewable_energy_pct, annual_emissions_tco2e, last_audit_date
        FROM suppliers WHERE status = 'Active'
    """)
    suppliers = cursor.fetchall()

    for s in suppliers:
        # Check ISO 14001
        if not s["iso_14001_certified"]:
            anomalies_found.append({
                "type": "Certificate Missing",
                "severity": "Warning",
                "title": f"Supplier {s['name']} lacks ISO 14001 Certification",
                "description": f"Supplier {s['code']} has not submitted third-party environmental management verification.",
                "affected_entity_type": "Supplier",
                "affected_entity_id": str(s["id"]),
                "recommended_action": "Request ISO 14001 audit or require environmental compliance remediation roadmap.",
                "potential_reduction_impact_tco2e": 15.0
            })

        # Check Renewable Energy Reporting
        if s["renewable_energy_pct"] < 20.0:
            anomalies_found.append({
                "type": "Low Renewable Share",
                "severity": "Warning",
                "title": f"Low Renewable Energy: {s['name']} ({s['renewable_energy_pct']}%)",
                "description": f"Supplier reliance on fossil grid drives high upstream Scope 3 intensity.",
                "affected_entity_type": "Supplier",
                "affected_entity_id": str(s["id"]),
                "recommended_action": "Negotiate green PPA requirements or evaluate cleaner Tier 1 alternative.",
                "potential_reduction_impact_tco2e": round(s["annual_emissions_tco2e"] * 0.4, 1)
            })

    # 2. Check for High Carbon Transport / Air Freight Inefficiencies
    cursor.execute("""
        SELECT id, tracking_number, origin_city, dest_city, transport_mode, weight_tonnes, total_emissions_tco2e
        FROM shipments WHERE transport_mode = 'Air Freight' AND status != 'Delivered'
    """)
    air_shipments = cursor.fetchall()
    for sh in air_shipments:
        sea_equiv = round(sh["total_emissions_tco2e"] / 15.0, 2)
        saved = round(sh["total_emissions_tco2e"] - sea_equiv, 2)
        anomalies_found.append({
            "type": "High Carbon Transport",
            "severity": "Critical",
            "title": f"Air Freight Route: {sh['tracking_number']} ({sh['origin_city']} -> {sh['dest_city']})",
            "description": f"Air freight cargo of {sh['weight_tonnes']} tonnes emits {sh['total_emissions_tco2e']} tCO2e. Rail or sea freight would emit under {sea_equiv} tCO2e.",
            "affected_entity_type": "Shipment",
            "affected_entity_id": str(sh["id"]),
            "recommended_action": "Switch scheduled leg to sea-rail intermodal freight.",
            "potential_reduction_impact_tco2e": saved
        })

    # 3. Check for Incomplete Product Lifecycle Stages
    cursor.execute("""
        SELECT p.id as product_id, p.name as product_name, COUNT(ps.id) as stage_count
        FROM products p
        LEFT JOIN product_stages ps ON p.id = ps.product_id
        GROUP BY p.id
    """)
    prod_stages = cursor.fetchall()
    for p in prod_stages:
        if p["stage_count"] < 3:
            anomalies_found.append({
                "type": "Incomplete Data",
                "severity": "Critical",
                "title": f"Incomplete Lifecycle Stages for {p['product_name']}",
                "description": (
                    f"Product has {p['stage_count']} recorded stages. This demo rule "
                    "flags records with fewer than 3 stages; it is not a GHG Protocol requirement."
                ),
                "affected_entity_type": "Product",
                "affected_entity_id": str(p["product_id"]),
                "recommended_action": "Complete lifecycle mapping from raw materials through delivery.",
                "potential_reduction_impact_tco2e": 0.0
            })

    # 4. Check for Facilities with Disproportionate Emissions (Spikes)
    cursor.execute("""
        SELECT id, name, scope1_annual_tco2e, scope2_annual_tco2e, grid_emission_factor_kg_kwh, onsite_solar_kwh
        FROM facilities
    """)
    facs = cursor.fetchall()
    for f in facs:
        if f["scope2_annual_tco2e"] > 350.0 and f["onsite_solar_kwh"] < 100000.0:
            anomalies_found.append({
                "type": "Spike",
                "severity": "Warning",
                "title": f"High Scope 2 Intensity: {f['name']}",
                "description": f"Facility annual Scope 2 of {f['scope2_annual_tco2e']} tCO2e exceeds plant target by 35%. Grid factor is high ({f['grid_emission_factor_kg_kwh']} kg/kWh).",
                "affected_entity_type": "Facility",
                "affected_entity_id": str(f["id"]),
                "recommended_action": "Accelerate onsite solar microgrid or procure certified renewable EACs.",
                "potential_reduction_impact_tco2e": round(f["scope2_annual_tco2e"] * 0.5, 1)
            })

    # Insert non-duplicate anomalies
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    for a in anomalies_found:
        cursor.execute("""
            SELECT id FROM anomaly_alerts 
            WHERE title = ? AND status IN ('Open', 'In Review')
        """, (a["title"],))
        existing = cursor.fetchone()
        if not existing:
            cursor.execute("""
                INSERT INTO anomaly_alerts (type, severity, title, description, affected_entity_type, affected_entity_id, detected_at, status, recommended_action, potential_reduction_impact_tco2e)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'Open', ?, ?)
            """, (a["type"], a["severity"], a["title"], a["description"], a["affected_entity_type"], a["affected_entity_id"], now_str, a["recommended_action"], a["potential_reduction_impact_tco2e"]))

    # Calculate Data Quality Index (0 - 100)
    cursor.execute("""
        SELECT COUNT(*) FROM anomaly_alerts
        WHERE status IN ('Open', 'In Review') AND severity = 'Critical'
    """)
    critical_count = cursor.fetchone()[0]
    cursor.execute("""
        SELECT COUNT(*) FROM anomaly_alerts
        WHERE status IN ('Open', 'In Review') AND severity = 'Warning'
    """)
    warning_count = cursor.fetchone()[0]

    score = max(35, 100 - (critical_count * 12) - (warning_count * 5))

    return {
        "status": "success",
        "data_quality_score": score,
        "critical_issues": critical_count,
        "warnings": warning_count,
        "data_quality_formula": (
            "100 - 12 per active Critical alert - 5 per active Warning alert; "
            "floor 35. Open and In Review alerts are active."
        ),
        "scanned_at": now_str
    }


def run_anomaly_scan():
    with database.transaction() as connection:
        return _run_anomaly_scan(connection)


def get_data_quality_summary():
    conn = database.get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) FROM suppliers")
    total_suppliers = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM suppliers WHERE iso_14001_certified = 1")
    certified_suppliers = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM shipments")
    total_shipments = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM shipments WHERE status = 'Delivered'")
    delivered_shipments = cursor.fetchone()[0]

    cursor.execute("""
        SELECT
            COUNT(*) AS total_anomalies,
            SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS open_anomalies,
            SUM(CASE WHEN status = 'In Review' THEN 1 ELSE 0 END) AS in_review_anomalies,
            SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved_anomalies,
            SUM(CASE WHEN status IN ('Open', 'In Review')
                     AND severity = 'Critical' THEN 1 ELSE 0 END) AS critical_issues,
            SUM(CASE WHEN status IN ('Open', 'In Review')
                     AND severity = 'Warning' THEN 1 ELSE 0 END) AS warnings
        FROM anomaly_alerts
    """)
    alert_counts = cursor.fetchone()
    critical_count = int(alert_counts["critical_issues"] or 0)
    warning_count = int(alert_counts["warnings"] or 0)
    data_quality_score = max(35, 100 - critical_count * 12 - warning_count * 5)

    supplier_iso_14001_recorded_pct = round(
        (certified_suppliers / max(1, total_suppliers)) * 100, 1
    )

    conn.close()

    return {
        "total_suppliers": total_suppliers,
        "certified_suppliers": certified_suppliers,
        "supplier_iso_14001_recorded_pct": supplier_iso_14001_recorded_pct,
        "total_shipments": total_shipments,
        "delivered_shipments": delivered_shipments,
        "total_anomalies": int(alert_counts["total_anomalies"] or 0),
        "open_anomalies": int(alert_counts["open_anomalies"] or 0),
        "in_review_anomalies": int(alert_counts["in_review_anomalies"] or 0),
        "resolved_anomalies": int(alert_counts["resolved_anomalies"] or 0),
        "critical_issues": critical_count,
        "warnings": warning_count,
        "data_quality_score": data_quality_score,
        "data_quality_formula": (
            "100 - 12 per active Critical alert - 5 per active Warning alert; "
            "floor 35. Open and In Review alerts are active."
        ),
    }
