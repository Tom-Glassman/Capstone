import pandas as pd
import os
import glob
import sys

# --- Load file ---
if len(sys.argv) > 1:
    filepath = sys.argv[1]
else:
    files = glob.glob("raw_imu_csvs/*.csv")
    if not files:
        print("No CSVs found in raw_imu_csvs/")
        sys.exit(1)
    filepath = max(files, key=os.path.getmtime)

# --- Session name from filename (no extension) ---
session_name = os.path.splitext(os.path.basename(filepath))[0]

# --- Output folders per session ---
REPS_DIR = os.path.join("reps", session_name)
IDLE_DIR = os.path.join("idle", session_name)
os.makedirs(REPS_DIR, exist_ok=True)
os.makedirs(IDLE_DIR, exist_ok=True)

print(f"Parsing: {filepath}")
print(f"Session: {session_name}")
df = pd.read_csv(filepath)

# --- Conversion constants ---
ACCEL_SENS = 0.000244   # g per LSB (±8g range)
GYRO_SENS  = 0.01750    # dps per LSB (±500dps)

# --- Rename and convert columns to physical units ---
def _rename_columns(d):
    d = d.rename(columns={
        "tick": "Time (s)",
        "ax": "Ax", "ay": "Ay", "az": "Az",
        "gx": "Gx", "gy": "Gy", "gz": "Gz",
        "flag": "flag"
    })
    d["Time (s)"] = (d["Time (s)"] - d["Time (s)"].iloc[0]) / 52.0
    d["Ax"] = d["Ax"] * ACCEL_SENS * 9.81
    d["Ay"] = d["Ay"] * ACCEL_SENS * 9.81
    d["Az"] = d["Az"] * ACCEL_SENS * 9.81
    d["Gx"] = d["Gx"] * GYRO_SENS
    d["Gy"] = d["Gy"] * GYRO_SENS
    d["Gz"] = d["Gz"] * GYRO_SENS
    return d

# --- Drop invalid rows ---
df = df[df["tick"] != 4294967295].reset_index(drop=True)
tick_diff = df["tick"].diff().abs()
df = df[tick_diff < tick_diff.median() * 10].reset_index(drop=True)

# --- Parse reps ---
in_rep = False
rep_start_idx = None
rep_count = 0
idle_count = 0
last_rep_end_idx = 0

for i, row in df.iterrows():
    f = str(row.get("flag", "")).strip()

    if f == "rep_start":
        if in_rep:
            print(f"  Warning: new rep_start at row {i} before rep_end — discarding previous")

        if i > last_rep_end_idx:
            idle_df = df.iloc[last_rep_end_idx:i].copy()
            if len(idle_df) > 1:
                idle_count += 1
                idle_df = _rename_columns(idle_df)
                out_path = os.path.join(IDLE_DIR, f"idle{idle_count:03d}.csv")
                idle_df.to_csv(out_path, index=False)
                print(f"  Saved idle {idle_count}: {len(idle_df)} rows")

        in_rep = True
        rep_start_idx = i

    elif f == "rep_end":
        if not in_rep:
            print(f"  Warning: rep_end at row {i} with no rep_start — skipping")
            continue

        rep_df = df.iloc[rep_start_idx:i+1].copy()
        rep_count += 1
        rep_df = _rename_columns(rep_df)
        out_path = os.path.join(REPS_DIR, f"rep{rep_count:03d}.csv")
        rep_df.to_csv(out_path, index=False)
        print(f"  Saved rep {rep_count}: {len(rep_df)} rows -> {os.path.basename(out_path)}")

        in_rep = False
        rep_start_idx = None
        last_rep_end_idx = i + 1

if in_rep:
    print(f"  Warning: file ended with open rep_start — no rep_end found, discarding")

if last_rep_end_idx < len(df):
    idle_df = df.iloc[last_rep_end_idx:].copy()
    if len(idle_df) > 1:
        idle_count += 1
        idle_df = _rename_columns(idle_df)
        out_path = os.path.join(IDLE_DIR, f"idle{idle_count:03d}.csv")
        idle_df.to_csv(out_path, index=False)
        print(f"  Saved idle {idle_count}: {len(idle_df)} rows")

print(f"\nDone. {rep_count} reps -> '{REPS_DIR}/'   {idle_count} idle segments -> '{IDLE_DIR}/'")