import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import matplotlib.gridspec as gridspec
from scipy.signal import find_peaks
import glob
import os

BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
CSV_DIR      = os.path.join(BASE_DIR, "alexw_filtered_csv")
OUTPUT_DIR   = os.path.join(BASE_DIR, "sets")
SAMPLE_RATE  = 250
RMS_WIN      = int(0.2 * SAMPLE_RATE)  # 200ms RMS window

os.makedirs(OUTPUT_DIR, exist_ok=True)

# sheet name -> (start_s, end_s)
SETS = {
    "35-55": (20, 85),
    "38-52": (24, 85),
    "44-03": (40, 82),
    "47-24": (22, 70),
}

def rms_envelope(signal, win=RMS_WIN):
    """Rolling RMS envelope."""
    out = np.zeros(len(signal))
    for i in range(len(signal)):
        lo = max(0, i - win // 2)
        hi = min(len(signal), i + win // 2)
        out[i] = np.sqrt(np.mean(signal[lo:hi] ** 2))
    return out

def detect_rep_peaks(envelope, min_dist=int(0.8 * SAMPLE_RATE)):
    """Find rep peaks on the RMS envelope."""
    threshold = np.percentile(envelope, 78)
    prominence = np.percentile(envelope, 60)
    peaks, _ = find_peaks(envelope, height=threshold, distance=min_dist, prominence=prominence)
    return peaks

csv_files = {
    os.path.splitext(os.path.basename(p))[0].replace("_filtered", ""): p
    for p in glob.glob(os.path.join(CSV_DIR, "*.csv"))
}

for sheet, (t_start, t_end) in SETS.items():
    # find matching CSV (sheet name somewhere in filename)
    match = next((p for k, p in csv_files.items() if sheet in k), None)
    if match is None:
        print(f"No CSV found for sheet {sheet}, skipping")
        continue

    df = pd.read_csv(match)
    mask = (df["time_s"] >= t_start) & (df["time_s"] <= t_end)
    seg = df[mask].copy().reset_index(drop=True)

    if seg.empty:
        print(f"No data in time window for {sheet}, skipping")
        continue

    sig  = seg["exg_ch0_filtered"].to_numpy(dtype=float)
    t    = seg["time_s"].to_numpy()
    env  = rms_envelope(sig)

    # detect rep peaks on envelope
    peaks = detect_rep_peaks(env)
    print(f"{sheet}: {len(peaks)} reps detected")

    # per-rep variance (±1s window around each peak)
    REP_HALF_WIN = SAMPLE_RATE  # 1s either side
    rep_var = []
    rep_t   = []
    for p in peaks:
        lo = max(0, p - REP_HALF_WIN)
        hi = min(len(sig), p + REP_HALF_WIN)
        rep_var.append(np.var(sig[lo:hi]))
        rep_t.append(t[p])
    rep_var = np.array(rep_var)
    rep_t   = np.array(rep_t)

    # line fit across first->last rep peak RMS amplitude
    if len(peaks) >= 2:
        x_fit = np.array([t[peaks[0]], t[peaks[-1]]])
        y_fit = np.array([env[peaks[0]], env[peaks[-1]]])
        slope = y_fit[-1] - y_fit[0]
        fit_label = f"Δ amplitude: {slope:+.1f} µV  ({y_fit[0]:.1f} → {y_fit[-1]:.1f})"
    else:
        x_fit, y_fit, fit_label = None, None, "Not enough reps for fit"

    # --- figure layout: 3 rows ---
    fig = plt.figure(figsize=(14, 10))
    fig.suptitle(f"Sheet {sheet}  |  {t_start}s – {t_end}s", fontsize=13, fontweight="bold")
    gs = gridspec.GridSpec(3, 1, hspace=0.45)

    # 1. filtered EMG
    ax1 = fig.add_subplot(gs[0])
    ax1.plot(t, sig, lw=0.4, color="tomato", alpha=0.8)
    ax1.set_title("Filtered EMG (bandpass 25–110 Hz)")
    ax1.set_ylabel("Amplitude (µV)")
    ax1.grid(True, alpha=0.3)

    # 2. RMS envelope + rep peaks + line fit
    ax2 = fig.add_subplot(gs[1], sharex=ax1)
    ax2.plot(t, env, lw=1, color="steelblue", label="RMS envelope")
    if len(peaks):
        ax2.plot(t[peaks], env[peaks], "o", color="orange",
                 markersize=5, label=f"{len(peaks)} reps")
    if x_fit is not None:
        ax2.plot(x_fit, y_fit, "--", color="black", lw=1.5, label=fit_label)
    ax2.set_title("RMS Envelope + Rep Peaks + Fatigue Trend")
    ax2.set_ylabel("RMS (µV)")
    ax2.legend(fontsize=8, loc="upper right")
    ax2.grid(True, alpha=0.3)

    # 3. per-rep variance with trend line
    ax3 = fig.add_subplot(gs[2])
    if len(rep_var) >= 2:
        ax3.bar(rep_t, rep_var, width=0.8, color="gray", alpha=0.6, label="Per-rep variance")
        # linear fit
        coeffs = np.polyfit(rep_t, rep_var, 1)
        fit_line = np.polyval(coeffs, rep_t)
        delta_var = fit_line[-1] - fit_line[0]
        ax3.plot(rep_t, fit_line, "--", color="purple", lw=1.5,
                 label=f"Trend  Δ{delta_var:+.0f} µV²")
    else:
        ax3.text(0.5, 0.5, "Not enough reps", ha="center", transform=ax3.transAxes)
    ax3.set_title("Per-Rep Signal Variance (instability proxy)")
    ax3.set_xlabel("Time (s)")
    ax3.set_ylabel("Variance (µV²)")
    ax3.legend(fontsize=8, loc="upper left")
    ax3.grid(True, alpha=0.3)

    plt.savefig(os.path.join(OUTPUT_DIR, f"{sheet}_analysis.png"), dpi=150)
    plt.show()
    print(f"Saved: {sheet}_analysis.png\n")

print("Done!")