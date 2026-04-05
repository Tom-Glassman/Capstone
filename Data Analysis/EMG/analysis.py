import numpy as np
import matplotlib.pyplot as plt
import matplotlib.gridspec as gridspec
from scipy.signal import find_peaks
import requests
import os
import io
import base64
import getpass

BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
OUTPUT_DIR  = os.path.join(BASE_DIR, "sets")
SAMPLE_RATE = 250
RMS_WIN     = int(0.2 * SAMPLE_RATE)
BASE_URL    = "http://34.236.33.212:8000"

os.makedirs(OUTPUT_DIR, exist_ok=True)


# ---- Data Loading ----

def load_from_session(session: dict):
    import pandas as pd

    emg     = session.get("emg_signals", {})
    max_len = max((len(v) for v in emg.values()), default=0)
    if max_len == 0:
        return pd.DataFrame()

    time_s = np.arange(max_len) / SAMPLE_RATE
    rows = {
        "time_s":  time_s,
        "emg_ch0": np.array(emg.get("ch1", [0] * max_len), dtype=float),
        "emg_ch1": np.array(emg.get("ch2", [0] * max_len), dtype=float),
        "emg_ch2": np.array(emg.get("ch3", [0] * max_len), dtype=float),
        "emg_ch3": np.array(emg.get("ch4", [0] * max_len), dtype=float),
        "emg_ch4": np.array(emg.get("ch5", [0] * max_len), dtype=float),
        "emg_ch5": np.array(emg.get("ch6", [0] * max_len), dtype=float),
    }
    import pandas as pd
    return pd.DataFrame(rows)


def load_barbell(session: dict) -> dict:
    bm = session.get("barbell_motion", {})
    return {
        "exercise":    bm.get("exercise", "unknown"),
        "cap1":        bm.get("cap1", {}),
        "cap2":        bm.get("cap2", {}),
        "repMetadata": bm.get("repMetadata", [])
    }


# ---- Signal Processing ----

def rms_envelope(signal, win=RMS_WIN):
    out = np.zeros(len(signal))
    for i in range(len(signal)):
        lo = max(0, i - win // 2)
        hi = min(len(signal), i + win // 2)
        out[i] = np.sqrt(np.mean(signal[lo:hi] ** 2))
    return out


def detect_rep_peaks(envelope, min_dist=int(0.8 * SAMPLE_RATE)):
    threshold  = np.percentile(envelope, 78)
    prominence = np.percentile(envelope, 60)
    peaks, _   = find_peaks(envelope, height=threshold, distance=min_dist, prominence=prominence)
    return peaks


# ---- Analysis + Plot ----

def analyze_and_push(session: dict, headers: dict,
                     t_start: float = None, t_end: float = None,
                     channel: str = "emg_ch0"):
    """
    Run analysis, generate plot, encode as base64,
    and push back to the same session on the backend.
    """
    df      = load_from_session(session)
    barbell = load_barbell(session)
    label   = f"session-{session.get('id', '?')}"

    if df.empty:
        print(f"{label}: No EMG data, skipping")
        return

    # trim to time window
    if t_start is not None:
        df = df[df["time_s"] >= t_start]
    if t_end is not None:
        df = df[df["time_s"] <= t_end]
    df = df.reset_index(drop=True)

    if df.empty:
        print(f"{label}: No data in time window, skipping")
        return

    sig = df[channel].to_numpy(dtype=float)
    t   = df["time_s"].to_numpy()
    env = rms_envelope(sig)

    peaks = detect_rep_peaks(env)
    print(f"{label}: {len(peaks)} reps detected")

    metadata_reps = len(barbell["repMetadata"])
    if metadata_reps > 0:
        print(f"{label}: {metadata_reps} reps recorded by hardware")

    # per-rep variance
    REP_HALF_WIN = SAMPLE_RATE
    rep_var, rep_t = [], []
    for p in peaks:
        lo = max(0, p - REP_HALF_WIN)
        hi = min(len(sig), p + REP_HALF_WIN)
        rep_var.append(np.var(sig[lo:hi]))
        rep_t.append(t[p])
    rep_var = np.array(rep_var)
    rep_t   = np.array(rep_t)

    # fatigue trend
    if len(peaks) >= 2:
        x_fit     = np.array([t[peaks[0]], t[peaks[-1]]])
        y_fit     = np.array([env[peaks[0]], env[peaks[-1]]])
        slope     = y_fit[-1] - y_fit[0]
        fit_label = f"Δ amplitude: {slope:+.1f}  ({y_fit[0]:.1f} → {y_fit[-1]:.1f})"
    else:
        x_fit, y_fit, fit_label = None, None, "Not enough reps for fit"

    # --- build plot ---
    fig        = plt.figure(figsize=(14, 10))
    time_range = f"{t_start}s – {t_end}s" if t_start is not None else "full session"
    exercise   = barbell["exercise"]
    fig.suptitle(
        f"{label}  |  {exercise}  |  {time_range}  |  {channel}",
        fontsize=13, fontweight="bold"
    )
    gs = gridspec.GridSpec(3, 1, hspace=0.45)

    # row 1 — raw EMG signal
    ax1 = fig.add_subplot(gs[0])
    ax1.plot(t, sig, lw=0.4, color="tomato", alpha=0.8)
    ax1.set_title(f"EMG Signal ({channel})")
    ax1.set_ylabel("Amplitude (int32)")
    ax1.grid(True, alpha=0.3)

    # row 2 — RMS envelope + rep peaks + fatigue trend
    ax2 = fig.add_subplot(gs[1], sharex=ax1)
    ax2.plot(t, env, lw=1, color="steelblue", label="RMS envelope")
    if len(peaks):
        ax2.plot(t[peaks], env[peaks], "o", color="orange",
                 markersize=5, label=f"{len(peaks)} reps detected")
    if x_fit is not None:
        ax2.plot(x_fit, y_fit, "--", color="black", lw=1.5, label=fit_label)
    ax2.set_title("RMS Envelope + Rep Peaks + Fatigue Trend")
    ax2.set_ylabel("RMS")
    ax2.legend(fontsize=8, loc="upper right")
    ax2.grid(True, alpha=0.3)

    # row 3 — per-rep variance
    ax3 = fig.add_subplot(gs[2])
    if len(rep_var) >= 2:
        ax3.bar(rep_t, rep_var, width=0.8, color="gray", alpha=0.6, label="Per-rep variance")
        coeffs    = np.polyfit(rep_t, rep_var, 1)
        fit_line  = np.polyval(coeffs, rep_t)
        delta_var = fit_line[-1] - fit_line[0]
        ax3.plot(rep_t, fit_line, "--", color="purple", lw=1.5,
                 label=f"Trend  Δ{delta_var:+.0f}")
    else:
        ax3.text(0.5, 0.5, "Not enough reps", ha="center", transform=ax3.transAxes)
    ax3.set_title("Per-Rep Signal Variance (instability proxy)")
    ax3.set_xlabel("Time (s)")
    ax3.set_ylabel("Variance")
    ax3.legend(fontsize=8, loc="upper left")
    ax3.grid(True, alpha=0.3)

    # --- encode plot as base64 ---
    buf = io.BytesIO()
    plt.savefig(buf, format="png", dpi=150)
    plt.close(fig)
    buf.seek(0)
    chart_b64 = base64.b64encode(buf.read()).decode("utf-8")

    # --- push to backend ---
    push_analysis(
        session_id=session["id"],
        results={"chart_png_b64": chart_b64},
        headers=headers
    )


# ---- Backend Calls ----

def login(username: str, password: str) -> dict:
    res = requests.post(
        f"{BASE_URL}/auth/token",
        json={"username": username, "password": password}
    )
    if not res.ok:
        raise Exception(f"Login failed: {res.text}")
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def get_sessions(headers: dict) -> list:
    res = requests.get(f"{BASE_URL}/api/sessions", headers=headers)
    if not res.ok:
        raise Exception(f"Failed to fetch sessions: {res.text}")
    return res.json()


def get_session(session_id: int, headers: dict) -> dict:
    res = requests.get(f"{BASE_URL}/api/sessions/{session_id}", headers=headers)
    if not res.ok:
        raise Exception(f"Failed to fetch session {session_id}: {res.text}")
    return res.json()


def push_analysis(session_id: int, results: dict, headers: dict) -> dict:
    """Push analysis results back to the same session on the backend."""
    res = requests.patch(
        f"{BASE_URL}/api/sessions/{session_id}",
        json={"analysis_results": results},
        headers={**headers, "Content-Type": "application/json"}
    )
    if not res.ok:
        raise Exception(f"Failed to push analysis for session {session_id}: {res.text}")
    print(f"Analysis pushed to session {session_id}")
    return res.json()


# ---- Entry Point ----

if __name__ == "__main__":
    username = input("Username: ")
    password = getpass.getpass("Password: ")
    headers  = login(username, password)

    sessions = get_sessions(headers)
    if not sessions:
        print("No sessions found")
    else:
        for s in sessions:
            analyze_and_push(
                session=s,
                headers=headers,
                channel="emg_ch0"
            )
