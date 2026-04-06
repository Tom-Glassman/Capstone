import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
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
    return pd.DataFrame(rows)


def load_barbell(session: dict) -> dict:
    bm = session.get("barbell_motion", {})
    return {
        "exercise":    bm.get("exercise", "unknown"),
        "cap1":        bm.get("cap1", {}),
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


def fig_to_b64(fig) -> str:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return base64.b64encode(buf.read()).decode("utf-8")


# ---- Rep Segmentation ----

def segment_reps(cap1: dict, rep_metadata: list) -> list:
    """
    For each rep in repMetadata, extract cap1 data between
    tickRepStart and tickRepEnd (ms timestamps).
    Returns a list of dicts, one per rep, with normalized x axis (0-100%).
    """
    cap_time    = np.array(cap1.get("time",          []), dtype=float)
    vert_acc    = np.array(cap1.get("verticalAcc",   []), dtype=float)
    horiz_acc   = np.array(cap1.get("horizontalAcc", []), dtype=float)
    lateral_acc = np.array(cap1.get("lateralAcc",    []), dtype=float)
    bar_tilt    = np.array(cap1.get("barTilt",       []), dtype=float)
    phase       = np.array(cap1.get("phase",         []), dtype=float)

    if len(cap_time) == 0:
        return []

    reps = []
    for meta in rep_metadata:
        rep_num = meta.get("repCount", 0)
        t_start = float(meta.get("tickRepStart", 0))
        t_end   = float(meta.get("tickRepEnd",   0))

        if t_end <= t_start:
            continue

        mask = (cap_time >= t_start) & (cap_time <= t_end)
        if not np.any(mask):
            continue

        t_seg    = cap_time[mask]
        x_norm   = (t_seg - t_start) / (t_end - t_start) * 100.0

        v_acc    = vert_acc[mask]
        h_acc    = horiz_acc[mask]
        l_acc    = lateral_acc[mask]
        tilt_seg = bar_tilt[mask]

        # normalized total acceleration magnitude
        magnitude = np.sqrt(v_acc**2 + h_acc**2 + l_acc**2)
        mag_norm  = (magnitude - magnitude.min()) / (magnitude.max() - magnitude.min() + 1e-9)

        # velocity — integrate vertical acceleration (trapezoidal)
        dt       = np.diff(t_seg / 1000.0, prepend=t_seg[0] / 1000.0)  # ms to s
        velocity = np.cumsum(v_acc * dt)

        # position — integrate velocity
        position = np.cumsum(velocity * dt)

        reps.append({
            "rep_num":   rep_num,
            "x_norm":    x_norm,
            "vert_acc":  v_acc,
            "horiz_acc": h_acc,
            "lat_acc":   l_acc,
            "mag_norm":  mag_norm,
            "tilt_deg":  np.degrees(tilt_seg),
            "velocity":  velocity,
            "position":  position,
        })

    return reps


# ---- Per-Rep Barbell Plots ----

def plot_single_rep_acceleration(rep: dict, exercise: str, label: str) -> str:
    x        = rep["x_norm"]
    rep_name = f"Rep {rep['rep_num']}"

    fig, ax = plt.subplots(figsize=(14, 5))
    ax.plot(x, rep["vert_acc"],  lw=1.5, color="steelblue", linestyle="-",  label="Vertical (m/s²)")
    ax.plot(x, rep["horiz_acc"], lw=1.5, color="tomato",    linestyle="--", label="Horizontal (m/s²)")
    ax.plot(x, rep["lat_acc"],   lw=1.5, color="seagreen",  linestyle=":",  label="Lateral (m/s²)")
    ax.plot(x, rep["mag_norm"],  lw=2.0, color="black",     linestyle="-.", alpha=0.6, label="Normalized Magnitude")

    ax.set_title(f"Acceleration — {rep_name}  |  {label}  |  {exercise}")
    ax.set_xlabel("Rep Completion (%)")
    ax.set_ylabel("Acceleration (m/s²) / Normalized Magnitude")
    ax.legend(fontsize=8, loc="upper right")
    ax.grid(True, alpha=0.3)
    return fig_to_b64(fig)


def plot_single_rep_tilt(rep: dict, exercise: str, label: str) -> str:
    rep_name = f"Rep {rep['rep_num']}"

    fig, ax = plt.subplots(figsize=(14, 4))
    ax.plot(rep["x_norm"], rep["tilt_deg"], lw=1.5, color="darkorange", label="Bar Tilt")
    ax.axhline(0, color="black", lw=0.8, linestyle="--", alpha=0.5, label="Level")

    ax.set_title(f"Bar Tilt — {rep_name}  |  {label}  |  {exercise}")
    ax.set_xlabel("Rep Completion (%)")
    ax.set_ylabel("Tilt (degrees)")
    ax.legend(fontsize=8, loc="upper right")
    ax.grid(True, alpha=0.3)
    return fig_to_b64(fig)


def plot_single_rep_velocity(rep: dict, exercise: str, label: str) -> str:
    rep_name = f"Rep {rep['rep_num']}"

    fig, ax = plt.subplots(figsize=(14, 4))
    ax.plot(rep["x_norm"], rep["velocity"], lw=1.5, color="steelblue", label="Bar Velocity")
    ax.axhline(0, color="black", lw=0.8, linestyle="--", alpha=0.5)

    ax.set_title(f"Bar Velocity — {rep_name}  |  {label}  |  {exercise}")
    ax.set_xlabel("Rep Completion (%)")
    ax.set_ylabel("Velocity (m/s)")
    ax.legend(fontsize=8, loc="upper right")
    ax.grid(True, alpha=0.3)
    return fig_to_b64(fig)


def plot_single_rep_position(rep: dict, exercise: str, label: str) -> str:
    rep_name = f"Rep {rep['rep_num']}"

    fig, ax = plt.subplots(figsize=(14, 4))
    ax.plot(rep["x_norm"], rep["position"], lw=1.5, color="seagreen", label="Bar Position")
    ax.axhline(0, color="black", lw=0.8, linestyle="--", alpha=0.5)

    ax.set_title(f"Bar Position — {rep_name}  |  {label}  |  {exercise}")
    ax.set_xlabel("Rep Completion (%)")
    ax.set_ylabel("Position (m)")
    ax.legend(fontsize=8, loc="upper right")
    ax.grid(True, alpha=0.3)
    return fig_to_b64(fig)


# ---- EMG Plots ----

def plot_emg_signal(t, sig, channel, label, exercise) -> str:
    fig, ax = plt.subplots(figsize=(14, 4))
    ax.plot(t, sig, lw=0.4, color="tomato", alpha=0.8)
    ax.set_title(f"EMG Signal ({channel})  |  {label}  |  {exercise}")
    ax.set_ylabel("Amplitude (int32)")
    ax.grid(True, alpha=0.3)
    return fig_to_b64(fig)


def plot_rms_envelope(t, env, peaks, x_fit, y_fit, fit_label, label, exercise) -> str:
    fig, ax = plt.subplots(figsize=(14, 4))
    ax.plot(t, env, lw=1, color="steelblue", label="RMS envelope")
    if len(peaks):
        ax.plot(t[peaks], env[peaks], "o", color="orange",
                markersize=5, label=f"{len(peaks)} reps detected")
    if x_fit is not None:
        ax.plot(x_fit, y_fit, "--", color="black", lw=1.5, label=fit_label)
    ax.set_title(f"RMS Envelope + Rep Peaks + Fatigue Trend  |  {label}  |  {exercise}")
    ax.set_ylabel("RMS")
    ax.legend(fontsize=8, loc="upper right")
    ax.grid(True, alpha=0.3)
    return fig_to_b64(fig)


def plot_rep_variance(rep_t, rep_var, label, exercise) -> str:
    fig, ax = plt.subplots(figsize=(14, 4))
    if len(rep_var) >= 2:
        ax.bar(rep_t, rep_var, width=0.8, color="gray", alpha=0.6, label="Per-rep variance")
        coeffs    = np.polyfit(rep_t, rep_var, 1)
        fit_line  = np.polyval(coeffs, rep_t)
        delta_var = fit_line[-1] - fit_line[0]
        ax.plot(rep_t, fit_line, "--", color="purple", lw=1.5,
                label=f"Trend  D{delta_var:+.0f}")
    else:
        ax.text(0.5, 0.5, "Not enough reps", ha="center", transform=ax.transAxes)
    ax.set_title(f"Per-Rep Signal Variance  |  {label}  |  {exercise}")
    ax.set_xlabel("Time (s)")
    ax.set_ylabel("Variance")
    ax.legend(fontsize=8, loc="upper left")
    ax.grid(True, alpha=0.3)
    return fig_to_b64(fig)


# ---- Main Analysis ----

def analyze_and_push(session: dict, headers: dict,
                     t_start: float = None, t_end: float = None,
                     channel: str = "emg_ch0"):
    df       = load_from_session(session)
    barbell  = load_barbell(session)
    label    = f"session-{session.get('id', '?')}"
    exercise = barbell["exercise"]

    if df.empty:
        print(f"{label}: No EMG data, skipping")
        return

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
        fit_label = f"Delta amplitude: {slope:+.1f}  ({y_fit[0]:.1f} -> {y_fit[-1]:.1f})"
    else:
        x_fit, y_fit, fit_label = None, None, "Not enough reps for fit"

    # --- build results ---
    results = {
        "chart_emg_b64":      plot_emg_signal(t, sig, channel, label, exercise),
        "chart_rms_b64":      plot_rms_envelope(t, env, peaks, x_fit, y_fit, fit_label, label, exercise),
        "chart_variance_b64": plot_rep_variance(rep_t, rep_var, label, exercise),
    }

    # --- per-rep barbell charts ---
    reps = segment_reps(barbell["cap1"], barbell["repMetadata"])
    if reps:
        print(f"{label}: {len(reps)} reps segmented from cap1 data")
        for rep in reps:
            rep_num = rep["rep_num"]
            results[f"rep_{rep_num}_acceleration_b64"] = plot_single_rep_acceleration(rep, exercise, label)
            results[f"rep_{rep_num}_tilt_b64"]         = plot_single_rep_tilt(rep, exercise, label)
            results[f"rep_{rep_num}_velocity_b64"]     = plot_single_rep_velocity(rep, exercise, label)
            results[f"rep_{rep_num}_position_b64"]     = plot_single_rep_position(rep, exercise, label)
        results["rep_count"] = len(reps)
    else:
        print(f"{label}: No rep segments found in cap1 data")
        results["rep_count"] = 0

    push_analysis(session_id=session["id"], results=results, headers=headers)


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
            if s.get("analysis_results") is None:
                analyze_and_push(session=s, headers=headers, channel="emg_ch0")
            else:
                print(f"session-{s['id']}: already analysed, skipping")
