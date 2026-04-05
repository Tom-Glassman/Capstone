import pandas as pd
import os

INPUT_FILE = "Connor_EMG_Data_Lab_3_19_26.xlsx"
OUTPUT_DIR = "output_csvs"
SAMPLE_RATE = 250  # Hz

os.makedirs(OUTPUT_DIR, exist_ok=True)

xl = pd.ExcelFile(INPUT_FILE)

for sheet in xl.sheet_names:
    df = pd.read_excel(INPUT_FILE, sheet_name=sheet, header=4)

    # strip whitespace from column names
    df.columns = df.columns.str.strip()

    # keep only what we need
    df = df[["Timestamp", "EXG Channel 0"]].copy()
    df.columns = ["timestamp", "exg_ch0"]
    df = df.dropna(subset=["timestamp"])

    if df.empty:
        print(f"Skipping sheet '{sheet}' — no valid data found")
        continue

    df["timestamp"] = df["timestamp"].astype(float)

    # convert unix timestamp to readable datetime (UTC — change to your timezone if needed)
    df["datetime"] = pd.to_datetime(df["timestamp"], unit="s", utc=True)

    # time from t=0 for the whole sheet
    df["time_s"] = df["timestamp"] - df["timestamp"].iloc[0]

    # reorder columns nicely
    df = df[["datetime", "time_s", "timestamp", "exg_ch0"]]

    out_path = os.path.join(OUTPUT_DIR, f"{sheet}.csv")
    df.to_csv(out_path, index=False)

    duration = df["time_s"].max()
    print(f"Saved: {out_path}  ({len(df)} samples, {duration:.2f}s)")
    print(f"  Start: {df['datetime'].iloc[0]}")
    print(f"  End:   {df['datetime'].iloc[-1]}\n")

print("Done!")