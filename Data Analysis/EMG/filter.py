import pandas as pd
import numpy as np
from scipy.signal import butter, sosfiltfilt
import os
import glob

BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
CSV_DIR     = os.path.join(BASE_DIR, "alexw_test_csv")
OUTPUT_DIR  = os.path.join(BASE_DIR, "alexw_filtered_csv")

SAMPLE_RATE = 250
LOW_CUT     = 25    # Hz — sits above QRS energy
HIGH_CUT    = 110   # Hz — Nyquist limit at 250Hz is 125Hz, stay safely below
ORDER       = 4

os.makedirs(OUTPUT_DIR, exist_ok=True)

def bandpass(signal, low=LOW_CUT, high=HIGH_CUT, fs=SAMPLE_RATE, order=ORDER):
    nyq = fs / 2
    sos = butter(order, [low / nyq, high / nyq], btype="band", output="sos")
    return sosfiltfilt(sos, signal)

csv_files = glob.glob(os.path.join(CSV_DIR, "*.csv"))

if not csv_files:
    print(f"No CSVs found in {CSV_DIR}")
else:
    for path in csv_files:
        df = pd.read_csv(path)
        name = os.path.splitext(os.path.basename(path))[0]
        print(f"Processing: {name}")

        signal = df["exg_ch0"].to_numpy(dtype=float)
        df["exg_ch0_filtered"] = bandpass(signal)

        out_path = os.path.join(OUTPUT_DIR, f"{name}_filtered.csv")
        df.to_csv(out_path, index=False)
        print(f"  Saved: {out_path}\n")

print("Done!")