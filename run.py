"""
EcoPulse Carbon Footprint & Supply Chain Tracker
Autonomous Launch Script
"""

import os
import sys
import webbrowser
import subprocess
import time

def main():
    print("=" * 70)
    print(" EcoPulse: AI Carbon Footprint & Supply Chain Tracker")
    print(" College PBL Project - Full Stack Implementation")
    print("=" * 70)

    backend_dir = os.path.join(os.path.dirname(__file__), "backend")
    frontend_dist = os.path.join(os.path.dirname(__file__), "frontend", "dist")

    # Step 1: Ensure database is initialized
    from backend.database import init_db, get_active_engine, DB_NAME
    engine = get_active_engine()
    print(f"\n[1/3] Initializing Database (Engine: {engine.upper()})...")
    print(f"       Connected to MySQL 8 database: '{DB_NAME}'")
    init_db()
    print("       Database tables and initial records ready.")

    # Step 2: Check frontend build
    if not os.path.exists(frontend_dist):
        print("\n[2/3] Building frontend...")
        subprocess.run(["npm", "run", "build"], cwd=os.path.join(os.path.dirname(__file__), "frontend"), check=True)
    else:
        print("\n[2/3] Frontend build found at frontend/dist.")

    # Step 3: Launch server
    print("\n[3/3] Launching EcoPulse Full-Stack Server on http://localhost:5000...")
    print("       Opening browser in 2 seconds...")

    def open_browser():
        time.sleep(1.5)
        webbrowser.open("http://localhost:5000")

    import threading
    threading.Thread(target=open_browser, daemon=True).start()

    from backend.app import app
    app.run(host="0.0.0.0", port=5000, debug=False)

if __name__ == "__main__":
    main()
