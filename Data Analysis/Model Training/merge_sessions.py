"""
merge_sessions.py — Combine rep CSVs from multiple collection sessions into one folder.

Usage:
    python merge_sessions.py

Scans all session folders in: ../IMU Data Collection/reps/
Copies all CSV files into:    ../IMU Data Collection/reps/combined/

Each file is renamed to avoid collisions:
    2026-04-02_13-44-05/rep001.csv → combined/2026-04-02_rep001.csv
    2026-04-03_23-52-43/rep001.csv → combined/2026-04-03_rep001.csv

Then run:
    python preprocess.py combined
    python model.py combined
"""

import os
import shutil
from pathlib import Path


def main():
    # Paths relative to this script's location (Data Analysis/Model Training/)
    script_dir = Path(__file__).resolve().parent
    reps_dir = script_dir.parent / "IMU Data Collection" / "reps"
    output_dir = reps_dir / "combined"

    if not reps_dir.is_dir():
        print(f"Error: '{reps_dir}' not found")
        return

    # Find all session folders (skip 'combined' if it already exists)
    session_dirs = sorted([
        d for d in reps_dir.iterdir()
        if d.is_dir() and d.name != "combined"
    ])

    if len(session_dirs) == 0:
        print(f"No session folders found in {reps_dir}")
        return

    print(f"Found {len(session_dirs)} session folders:")
    for d in session_dirs:
        csv_count = len(list(d.glob("*.csv")))
        print(f"  {d.name}: {csv_count} CSVs")

    # Clear and recreate output dir
    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir()

    # Copy files with session-prefix naming
    total = 0
    for session_dir in session_dirs:
        # Use the date portion of the folder name as prefix
        # e.g., "2026-04-03_23-52-43" → "2026-04-03"
        prefix = session_dir.name.split("_")[0]

        # If multiple sessions on the same date, use more of the name
        # to avoid collisions
        same_date = [d for d in session_dirs if d.name.startswith(prefix)]
        if len(same_date) > 1:
            # Use full folder name as prefix
            prefix = session_dir.name

        csv_files = sorted(session_dir.glob("*.csv"))
        for csv_file in csv_files:
            new_name = f"{prefix}_{csv_file.name}"
            dest = output_dir / new_name
            shutil.copy2(csv_file, dest)
            total += 1

    print(f"\nCopied {total} CSVs to {output_dir}/")
    print(f"\nNext steps:")
    print(f"  python preprocess.py combined")
    print(f"  python model.py combined")


if __name__ == "__main__":
    main()
