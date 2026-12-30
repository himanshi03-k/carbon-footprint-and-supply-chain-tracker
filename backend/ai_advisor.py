"""Database-grounded sustainability assistant for EcoPulse."""

import re

if __package__:
    from .calc_engine import simulate_modal_shift
    from .database import get_db, get_emission_factor
else:
    from calc_engine import simulate_modal_shift
    from database import get_db, get_emission_factor


def _number(value):
    return float(value or 0)


def _share(value, total):
    return round(value / total * 100, 1) if total else 0


def answer_sustainability_query(query_text):
    """Answer common questions using current MySQL rows and stored factors."""
    query = query_text.lower().strip()
    connection = get_db()
    try:
        cursor = connection.cursor()
        response = {
            "query": query_text,
            "category": "Database Overview",
            "answer": "",
            "data_points": [],
            "recommendations": [],
            "data_notice": (
                "Seed fixtures and their emission factors are synthetic demo data, "
                "not verified company disclosures."
            ),
        }

        if "highest" in query and ("supplier" in query or "emission" in query):
            cursor.execute(
                """
                SELECT name, code, country, annual_emissions_tco2e,
                       carbon_rating, renewable_energy_pct, esg_score
                FROM suppliers
                ORDER BY annual_emissions_tco2e DESC
                LIMIT 3
                """
            )
            suppliers = [dict(row) for row in cursor.fetchall()]
            response["category"] = "Supplier Emissions"
            if suppliers:
                highest = suppliers[0]
                response["answer"] = (
                    f"The highest supplier emissions in the current database are "
                    f"{highest['name']} ({highest['code']}): "
                    f"{highest['annual_emissions_tco2e']} tCO2e/year. "
                    f"This is a database value, not an independently verified claim."
                )
                response["recommendations"] = [
                    "Review the supplier's activity data and source documentation before reporting."
                ]
            else:
                response["answer"] = "There are no supplier records to compare."
            response["data_points"] = suppliers

        elif "compare" in query or "supplier" in query or "vendor" in query:
            cursor.execute(
                """
                SELECT name, code, country, esg_score, carbon_rating,
                       renewable_energy_pct, annual_emissions_tco2e,
                       iso_14001_certified, cdp_reported
                FROM suppliers
                ORDER BY esg_score DESC, annual_emissions_tco2e ASC
                """
            )
            suppliers = [dict(row) for row in cursor.fetchall()]
            response["category"] = "Supplier Benchmarking"
            if suppliers:
                best, lowest = suppliers[0], suppliers[-1]
                response["answer"] = (
                    f"{best['name']} has the highest ESG score in the current "
                    f"records ({best['esg_score']}/100); {lowest['name']} has the "
                    f"lowest ({lowest['esg_score']}/100)."
                )
                response["data_points"] = [best, lowest]
                response["recommendations"] = [
                    "Validate supplier-reported scores and certifications with current source documents."
                ]
            else:
                response["answer"] = "There are no supplier records to compare."

        elif any(word in query for word in ("scope", "total", "breakdown", "footprint")):
            cursor.execute("SELECT * FROM company_profile ORDER BY id LIMIT 1")
            company_row = cursor.fetchone()
            cursor.execute(
                """
                SELECT COALESCE(SUM(scope1_annual_tco2e), 0) AS scope1,
                       COALESCE(SUM(scope2_annual_tco2e), 0) AS scope2
                FROM facilities
                """
            )
            facility_totals = cursor.fetchone()
            cursor.execute(
                "SELECT COALESCE(SUM(annual_emissions_tco2e), 0) AS emissions FROM suppliers"
            )
            supplier_total = _number(cursor.fetchone()["emissions"])
            cursor.execute(
                "SELECT COALESCE(SUM(total_emissions_tco2e), 0) AS emissions FROM shipments"
            )
            shipment_total = _number(cursor.fetchone()["emissions"])

            scope1 = _number(facility_totals["scope1"])
            scope2 = _number(facility_totals["scope2"])
            scope3 = supplier_total + shipment_total
            total = scope1 + scope2 + scope3
            company_name = company_row["name"] if company_row else "the current company"
            response["category"] = "Emissions Summary"
            response["answer"] = (
                f"Current database totals for {company_name}: Scope 1 "
                f"{scope1:.1f}, Scope 2 {scope2:.1f}, Scope 3 {scope3:.1f}, "
                f"and combined {total:.1f} tCO2e. The Scope 3 figure is the "
                "application's current supplier-plus-shipment aggregation."
            )
            response["data_points"] = [
                {"scope": "Scope 1", "tco2e": scope1, "share_pct": _share(scope1, total)},
                {"scope": "Scope 2", "tco2e": scope2, "share_pct": _share(scope2, total)},
                {"scope": "Scope 3", "tco2e": scope3, "share_pct": _share(scope3, total)},
            ]
            response["recommendations"] = [
                "Check that supplier and shipment totals represent distinct inventory boundaries before combining them."
            ]

        elif any(word in query for word in ("target", "sbti", "net zero", "reduction", "goal")):
            cursor.execute(
                """
                SELECT t.*, COUNT(i.id) AS initiative_count
                FROM reduction_targets t
                LEFT JOIN decarbonization_initiatives i ON i.target_id = t.id
                GROUP BY t.id
                ORDER BY t.id
                """
            )
            targets = [dict(row) for row in cursor.fetchall()]
            response["category"] = "Reduction Targets"
            if targets:
                response["answer"] = "; ".join(
                    f"{target['title']}: {target['target_reduction_pct']}% reduction "
                    f"by {target['target_year']} (status: {target['status']}; "
                    f"{target['initiative_count']} initiatives)"
                    for target in targets
                )
                response["recommendations"] = [
                    "Confirm each target's baseline, boundary, and supporting initiative data."
                ]
            else:
                response["answer"] = "There are no reduction targets in the database."
            response["data_points"] = targets

        elif any(word in query for word in ("anomal", "risk", "issue", "alert", "spike")):
            cursor.execute(
                """
                SELECT id, severity, title, description, recommended_action,
                       potential_reduction_impact_tco2e
                FROM anomaly_alerts
                WHERE status IN ('Open', 'In Review')
                ORDER BY CASE severity
                    WHEN 'Critical' THEN 1 WHEN 'Warning' THEN 2 ELSE 3 END,
                    detected_at DESC
                """
            )
            alerts = [dict(row) for row in cursor.fetchall()]
            response["category"] = "Open Anomalies"
            if alerts:
                response["answer"] = (
                    f"There are {len(alerts)} open or in-review alerts in the "
                    "database. Review the listed records and their suggested actions."
                )
                response["recommendations"] = [
                    alert["recommended_action"]
                    for alert in alerts
                    if alert["recommended_action"]
                ][:3]
            else:
                response["answer"] = "There are no open or in-review anomaly alerts."
            response["data_points"] = alerts

        elif any(word in query for word in ("air", "sea", "freight", "shipping", "transport")):
            air = get_emission_factor("transport", "freight", "Air Freight")
            sea = get_emission_factor("transport", "freight", "Sea Container")
            simulation = simulate_modal_shift(
                10.0,
                9000.0,
                "Air Freight",
                "Sea Container",
                {"Air Freight": air, "Sea Container": sea},
            )
            response["category"] = "Freight Scenario"
            response["answer"] = (
                "For an illustrative 10-tonne, 9,000-km scenario using the active "
                "database factors, shifting from Air Freight to Sea Container "
                f"changes the estimate from {simulation['current_tco2e']:.2f} to "
                f"{simulation['target_tco2e']:.2f} tCO2e "
                f"({simulation['reduction_pct']:.1f}% reduction). "
                "The factors are synthetic demo assumptions."
            )
            response["data_points"] = [simulation]
            response["recommendations"] = [
                "Use shipment-specific route, load, and carrier data before applying this scenario to operations."
            ]

        elif any(word in query for word in ("product", "material", "ecobook", "battery")):
            cursor.execute(
                """
                SELECT id, sku, name, category, total_footprint_kg_co2e_per_unit,
                       target_footprint_kg_co2e_per_unit, annual_production_volume
                FROM products
                ORDER BY total_footprint_kg_co2e_per_unit DESC
                """
            )
            products = [dict(row) for row in cursor.fetchall()]
            query_tokens = set(re.findall(r"[a-z0-9]+", query))
            generic_product_terms = {"product", "products", "laptop", "notebook", "model"}
            matching_products = []
            for product in products:
                name_tokens = {
                    token for token in re.findall(r"[a-z0-9]+", product["name"].lower())
                    if not token.isdigit()
                }
                identifying_tokens = name_tokens - generic_product_terms
                matched_tokens = identifying_tokens & query_tokens
                sku_tokens = set(re.findall(r"[a-z0-9]+", product["sku"].lower()))
                min_name_matches = 1 if len(identifying_tokens) == 1 else 2
                if (
                    len(matched_tokens) >= min_name_matches
                    or (sku_tokens and sku_tokens.issubset(query_tokens))
                ):
                    matching_products.append(
                        (len(matched_tokens), product["name"].lower() in query, product)
                    )

            response["category"] = "Product Data"
            if matching_products:
                product = max(matching_products, key=lambda match: (match[1], match[0]))[2]
                cursor.execute(
                    """
                    SELECT stage_name, stage_emissions_kg_co2e, scope_category
                    FROM product_stages
                    WHERE product_id = ?
                    ORDER BY stage_order
                    """,
                    (product["id"],),
                )
                stages = [dict(row) for row in cursor.fetchall()]
                response["answer"] = (
                    f"{product['name']} is listed at "
                    f"{product['total_footprint_kg_co2e_per_unit']} kg CO2e/unit, "
                    f"with a database target of "
                    f"{product['target_footprint_kg_co2e_per_unit']} kg CO2e/unit "
                    f"and {len(stages)} recorded lifecycle stages."
                )
                response["data_points"] = [{"product": product, "stages": stages}]
                response["recommendations"] = [
                    "Verify lifecycle stage boundaries and source evidence before treating product footprints as reported values."
                ]
            else:
                response["answer"] = (
                    "I could not find a matching product record. Include the product's "
                    "recorded name so I can retrieve its footprint and lifecycle stages."
                )

        else:
            cursor.execute("SELECT COUNT(*) AS count FROM suppliers")
            supplier_count = cursor.fetchone()["count"]
            cursor.execute("SELECT COUNT(*) AS count FROM products")
            product_count = cursor.fetchone()["count"]
            cursor.execute(
                "SELECT COUNT(*) AS count FROM anomaly_alerts WHERE status = 'Open'"
            )
            alert_count = cursor.fetchone()["count"]
            response["answer"] = (
                f"The database currently contains {supplier_count} suppliers, "
                f"{product_count} products, and {alert_count} open alerts. "
                "Ask about supplier emissions, scope totals, targets, freight, or products."
            )
            response["data_points"] = [{
                "suppliers": supplier_count,
                "products": product_count,
                "open_alerts": alert_count,
            }]
            response["recommendations"] = [
                "Ask a focused question to retrieve the relevant MySQL records."
            ]

        if not response["recommendations"]:
            response["recommendations"] = [
                "Review the current database records and validate their source data."
            ]
        return response
    finally:
        connection.close()
