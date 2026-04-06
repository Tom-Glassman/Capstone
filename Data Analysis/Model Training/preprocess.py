"""
preprocess.py — Load raw rep CSVs, fill phase labels, window, normalize, save.

Usage:
    python preprocess.py 2026-04-02_13-44-05

Takes the dataset folder name as the only argument. Reads CSVs from that folder
and saves processed output to: ./processed data/<dataset_name>/

Expects one CSV per rep with columns:
    Time (s), Ax, Ay, Az, Gx, Gy, Gz, flag

Flags are sparse: rep_start, pause, ascent, rep_end (only on transition rows).
Everything else is filled by forward-propagation logic:
    before rep_start        → idle
    rep_start  → pause      → descent
    pause      → ascent     → pause
    ascent     → rep_end    → ascent
    after rep_end           → idle
"""

import os
import sys
import numpy as np
import pandas as pd
from pathlib import Path
import json
import matplotlib.pyplot as plt


# ─── CONFIGURATION ───────────────────────────────────────────────────────────

SENSOR_COLS = ["Ay", "Az"]
LABEL_MAP = {"idle": 0, "descent": 1, "pause": 2, "ascent": 3}
LABEL_NAMES = {v: k for k, v in LABEL_MAP.items()}

# Windowing parameters — tune these
SAMPLE_RATE_HZ = 52
WINDOW_SIZE = 10          # samples (~192 ms at 52 Hz)
WINDOW_STRIDE = 2         # samples (~38 ms) → ~80% overlap


# ─── LABEL FILLING ───────────────────────────────────────────────────────────

def fill_labels(df: pd.DataFrame) -> np.ndarray:
    """
    Fill sparse flags into a dense label array for every row.

    Logic:
        - Rows before 'rep_start' → idle
        - rep_start row through row before 'pause' → descent
        - 'pause' row through row before 'ascent' → pause
        - 'ascent' row through row before 'rep_end' → ascent
        - 'rep_end' row and after → idle
    """
    n = len(df)
    labels = np.full(n, LABEL_MAP["descent"], dtype=np.int32)  # default, will be overwritten
    flags = df["flag"].fillna("").str.strip().str.lower().values

    # Find transition indices
    rep_start_idx = np.where(flags == "rep_start")[0]
    pause_idx = np.where(flags == "pause")[0]
    ascent_idx = np.where(flags == "ascent")[0]
    rep_end_idx = np.where(flags == "rep_end")[0]

    # Validate we have exactly one of each
    if not (len(rep_start_idx) == 1 and len(pause_idx) == 1 and
            len(ascent_idx) == 1 and len(rep_end_idx) == 1):
        raise ValueError(
            f"Expected exactly 1 of each flag. Got: "
            f"rep_start={len(rep_start_idx)}, pause={len(pause_idx)}, "
            f"ascent={len(ascent_idx)}, rep_end={len(rep_end_idx)}"
        )

    rs = rep_start_idx[0]
    pa = pause_idx[0]
    asc = ascent_idx[0]
    re = rep_end_idx[0]

    # Fill regions
    labels[rs:pa] = LABEL_MAP["descent"]       # rep_start up to pause
    labels[pa:asc] = LABEL_MAP["pause"]        # pause up to ascent
    labels[asc:re + 1] = LABEL_MAP["ascent"]   # ascent through rep_end (inclusive)

    return labels


# ─── WINDOWING ───────────────────────────────────────────────────────────────

def create_windows(sensor_data: np.ndarray, labels: np.ndarray,
                   window_size: int, stride: int):
    """
    Slice sensor data into overlapping windows.
    Each window gets the label of its CENTER sample.

    Args:
        sensor_data: (num_samples, num_channels)
        labels:      (num_samples,)
        window_size: number of samples per window
        stride:      step between window starts

    Returns:
        windows: (num_windows, window_size, num_channels)
        window_labels: (num_windows,)
    """
    n_samples = len(sensor_data)
    windows = []
    window_labels = []

    for start in range(0, n_samples - window_size + 1, stride):
        end = start + window_size
        center = start + window_size // 2

        windows.append(sensor_data[start:end])
        window_labels.append(labels[center])

    return np.array(windows), np.array(window_labels)


# ─── LOAD ALL REPS ──────────────────────────────────────────────────────────

def load_all_reps(data_dir: str):
    """
    Load all CSV files, fill labels, return sensor arrays and metadata.

    Returns:
        all_sensor:  list of (num_samples, 2) arrays, one per rep
        all_labels:  list of (num_samples,) arrays, one per rep
        filenames:   list of filenames for reference
    """
    data_dir = Path(data_dir)
    csv_files = sorted(data_dir.glob("*.csv"))

    if len(csv_files) == 0:
        raise FileNotFoundError(f"No CSV files found in {data_dir}")

    print(f"Found {len(csv_files)} rep files")

    all_sensor = []
    all_labels = []
    filenames = []
    errors = []

    for f in csv_files:
        try:
            df = pd.read_csv(f)

            # Basic validation
            missing_cols = [c for c in SENSOR_COLS + ["flag"] if c not in df.columns]
            if missing_cols:
                raise ValueError(f"Missing columns: {missing_cols}")

            sensor = df[SENSOR_COLS].values.astype(np.float32)
            labels = fill_labels(df)

            all_sensor.append(sensor)
            all_labels.append(labels)
            filenames.append(f.name)

        except Exception as e:
            errors.append((f.name, str(e)))
            print(f"  ⚠ Skipping {f.name}: {e}")

    print(f"Successfully loaded {len(all_sensor)} reps, {len(errors)} errors")
    return all_sensor, all_labels, filenames, errors


def load_idle_data(idle_dir: str):
    """
    Load idle CSVs from the idle folder.
    These have the same sensor columns but no flag column — everything is idle.
    """
    idle_dir = Path(idle_dir)
    csv_files = sorted(idle_dir.glob("**/*.csv"))

    if len(csv_files) == 0:
        print(f"  No idle CSVs found in {idle_dir}")
        return [], [], []

    print(f"Found {len(csv_files)} idle files")

    all_sensor = []
    all_labels = []
    filenames = []

    for f in csv_files:
        try:
            df = pd.read_csv(f)

            # Check for sensor columns (flag column may or may not exist)
            missing_cols = [c for c in SENSOR_COLS if c not in df.columns]
            if missing_cols:
                print(f"  ⚠ Skipping {f.name}: missing columns {missing_cols}")
                continue

            sensor = df[SENSOR_COLS].values.astype(np.float32)
            labels = np.full(len(sensor), LABEL_MAP["idle"], dtype=np.int32)

            all_sensor.append(sensor)
            all_labels.append(labels)
            filenames.append(f.name)

        except Exception as e:
            print(f"  ⚠ Skipping {f.name}: {e}")

    print(f"Successfully loaded {len(all_sensor)} idle files")
    return all_sensor, all_labels, filenames


# ─── FEATURE ENGINEERING ─────────────────────────────────────────────────────

def add_derivative_channels(sensor_arrays: list[np.ndarray]):
    """
    Append the first derivative of Ay (dAy) as a new channel.

    Why this helps:
        Ay alone shows the bar's acceleration, but a 10-sample window of
        Ay values during descent can look very similar to ascent — both
        show Ay changing in one direction. The derivative tells the model
        *which direction* Ay is changing and *how fast*:
            - dAy negative → Ay is decreasing → descent (bar moving down)
            - dAy near zero → Ay is flat → pause (bar at chest)
            - dAy positive → Ay is increasing → ascent (bar moving up)

        This is the single most discriminative feature for phase detection.

    Implementation:
        np.diff computes consecutive differences. We pad with 0 at the
        start to keep the same array length as the original.

    Input channels:  [Ay, Az]
    Output channels: [Ay, Az, dAy]
    """
    result = []
    for sensor in sensor_arrays:
        ay = sensor[:, 0]  # first column is Ay
        day = np.diff(ay, prepend=ay[0])  # same length, padded at start
        day = day.reshape(-1, 1)  # (n_samples, 1)
        augmented = np.concatenate([sensor, day], axis=1)  # (n_samples, 3)
        result.append(augmented.astype(np.float32))
    return result


# ─── NORMALIZATION ───────────────────────────────────────────────────────────

def compute_norm_stats(sensor_arrays: list[np.ndarray]):
    """
    Compute per-channel mean and std across ALL training data.
    These constants get hardcoded into firmware later.
    """
    all_data = np.concatenate(sensor_arrays, axis=0)  # (total_samples, num_channels)
    mean = all_data.mean(axis=0)  # (num_channels,)
    std = all_data.std(axis=0)    # (num_channels,)

    # Prevent division by zero for any dead channel
    std[std < 1e-6] = 1.0

    return mean, std


def normalize(sensor_arrays: list[np.ndarray], mean: np.ndarray, std: np.ndarray):
    """Apply z-score normalization using precomputed stats."""
    return [(arr - mean) / std for arr in sensor_arrays]


# ─── BUILD DATASET ───────────────────────────────────────────────────────────

def build_dataset(all_sensor, all_labels, window_size, stride):
    """
    Window each rep separately, keeping track of which rep each window came from.

    Returns:
        X:       (total_windows, window_size, num_channels)
        y:       (total_windows,)
        rep_ids: (total_windows,)  — which rep each window belongs to
    """
    all_X = []
    all_y = []
    all_rep_ids = []
    skipped = 0

    for rep_id, (sensor, labels) in enumerate(zip(all_sensor, all_labels)):
        if len(sensor) < window_size:
            skipped += 1
            continue
        windows, window_labels = create_windows(sensor, labels, window_size, stride)
        if len(windows) == 0:
            skipped += 1
            continue
        all_X.append(windows)
        all_y.append(window_labels)
        all_rep_ids.append(np.full(len(windows), rep_id, dtype=np.int32))

    if skipped > 0:
        print(f"  ⚠ Skipped {skipped} reps too short for window size {window_size}")

    X = np.concatenate(all_X, axis=0)
    y = np.concatenate(all_y, axis=0)
    rep_ids = np.concatenate(all_rep_ids, axis=0)

    return X, y, rep_ids


# ─── VISUALIZATION ───────────────────────────────────────────────────────────

def plot_example_rep(sensor_data, labels, filename, output_dir):
    """Plot one rep's sensor traces colored by phase label."""
    num_channels = sensor_data.shape[1]
    channel_names = ["Ay", "Az", "dAy"] if num_channels == 3 else SENSOR_COLS

    fig, axes = plt.subplots(num_channels, 1, figsize=(14, 4 * num_channels), sharex=True)
    if num_channels == 1:
        axes = [axes]

    time = np.arange(len(sensor_data)) / SAMPLE_RATE_HZ
    colors = {0: "#CCCCCC", 1: "#E74C3C", 2: "#F39C12", 3: "#2ECC71"}
    color_array = [colors[l] for l in labels]

    for i, name in enumerate(channel_names):
        axes[i].scatter(time, sensor_data[:, i], c=color_array, s=8, alpha=0.7)
        axes[i].set_ylabel(f"{name} (counts)")
        axes[i].grid(True, alpha=0.2)

    axes[0].set_title(f"Rep: {filename}")
    axes[-1].set_xlabel("Time (s)")

    # Legend
    from matplotlib.patches import Patch
    legend_elements = [Patch(facecolor=colors[k], label=LABEL_NAMES[k]) for k in sorted(colors)]
    axes[0].legend(handles=legend_elements, loc="upper right")

    plt.tight_layout()
    plt.savefig(Path(output_dir) / "example_rep.png", dpi=150)
    plt.close()
    print(f"Saved example rep plot to {output_dir}/example_rep.png")


def print_class_distribution(y):
    """Print how many windows per class."""
    unique, counts = np.unique(y, return_counts=True)
    total = len(y)
    print("\nClass distribution:")
    for cls, count in zip(unique, counts):
        pct = 100 * count / total
        print(f"  {LABEL_NAMES[cls]:>10s}: {count:5d} windows ({pct:.1f}%)")
    print(f"  {'TOTAL':>10s}: {total:5d} windows")


# ─── MAIN ────────────────────────────────────────────────────────────────────

def main():
    if len(sys.argv) != 2:
        print("Usage: python preprocess.py <dataset_folder_name>")
        print("Example: python preprocess.py 2026-04-02_13-44-05")
        sys.exit(1)

    dataset_name = sys.argv[1]

    # Paths relative to this script's location (Data Analysis/Model Training/)
    script_dir = Path(__file__).resolve().parent
    imu_dir = script_dir.parent / "IMU Data Collection"
    data_dir = imu_dir / "reps" / dataset_name
    idle_dir = imu_dir / "idle"
    output_dir = script_dir / "processed data" / dataset_name

    if not data_dir.is_dir():
        print(f"Error: '{data_dir}' is not a directory")
        sys.exit(1)

    os.makedirs(output_dir, exist_ok=True)

    # 1. Load all reps
    print("=" * 60)
    print(f"STEP 1a: Loading rep CSVs from {data_dir}")
    print("=" * 60)
    all_sensor, all_labels, filenames, errors = load_all_reps(data_dir)

    if len(all_sensor) == 0:
        print("No valid reps loaded. Exiting.")
        return

    # 1b. Load idle data
    print(f"\nSTEP 1b: Loading idle CSVs from {idle_dir}")
    if idle_dir.is_dir():
        idle_sensor, idle_labels, idle_filenames = load_idle_data(idle_dir)
        all_sensor.extend(idle_sensor)
        all_labels.extend(idle_labels)
        filenames.extend(idle_filenames)
        print(f"Total: {len(all_sensor)} files ({len(all_sensor) - len(idle_sensor)} reps + {len(idle_sensor)} idle)")
    else:
        print(f"  Idle directory not found at {idle_dir}, skipping")

    if len(all_sensor) == 0:
        print("No valid reps loaded. Exiting.")
        return

    # 2. Add derivative features
    print("\n" + "=" * 60)
    print("STEP 2: Adding derivative features (dAy)")
    print("=" * 60)
    all_sensor = add_derivative_channels(all_sensor)
    print(f"Channels after feature engineering: Ay, Az, dAy")
    print(f"Shape per rep: {all_sensor[0].shape}")

    # 3. Plot an example rep before normalization
    plot_example_rep(all_sensor[0], all_labels[0], filenames[0], output_dir)

    # 4. Compute normalization stats on ALL data
    #    (In model.py, we'll recompute on train split only — this is for quick inspection)
    print("\n" + "=" * 60)
    print("STEP 3: Computing normalization stats")
    print("=" * 60)
    mean, std = compute_norm_stats(all_sensor)
    print("Per-channel mean:", mean)
    print("Per-channel std: ", std)

    # 5. Normalize
    all_sensor_norm = normalize(all_sensor, mean, std)

    # 6. Window
    print("\n" + "=" * 60)
    print("STEP 4: Creating windows")
    print("=" * 60)
    print(f"Window size: {WINDOW_SIZE} samples ({WINDOW_SIZE/SAMPLE_RATE_HZ:.3f}s)")
    print(f"Stride:      {WINDOW_STRIDE} samples ({WINDOW_STRIDE/SAMPLE_RATE_HZ:.3f}s)")

    X, y, rep_ids = build_dataset(all_sensor_norm, all_labels,
                                  WINDOW_SIZE, WINDOW_STRIDE)

    print(f"Total windows: {len(X)}")
    print(f"X shape: {X.shape}  (windows, timesteps, channels)")
    print(f"y shape: {y.shape}")
    print_class_distribution(y)

    # 6. Save everything
    print("\n" + "=" * 60)
    print("STEP 4: Saving processed data")
    print("=" * 60)

    np.save(output_dir / "X.npy", X)
    np.save(output_dir / "y.npy", y)
    np.save(output_dir / "rep_ids.npy", rep_ids)

    # Save normalization stats and config — you'll need these for firmware
    all_channel_names = SENSOR_COLS + ["dAy"]
    config = {
        "sensor_cols": all_channel_names,
        "label_map": LABEL_MAP,
        "sample_rate_hz": SAMPLE_RATE_HZ,
        "window_size": WINDOW_SIZE,
        "window_stride": WINDOW_STRIDE,
        "norm_mean": mean.tolist(),
        "norm_std": std.tolist(),
        "num_reps": len(all_sensor),
        "num_windows": len(X),
        "filenames": filenames,
    }
    with open(output_dir / "config.json", "w") as f:
        json.dump(config, f, indent=2)

    print(f"\nSaved to {output_dir}/:")
    print(f"  X.npy        — {X.shape}")
    print(f"  y.npy        — {y.shape}")
    print(f"  rep_ids.npy  — {rep_ids.shape}")
    print(f"  config.json  — normalization stats + metadata")
    print(f"  example_rep.png")
    print(f"\nDone! Next step: python model.py --data_dir '{output_dir}'")


if __name__ == "__main__":
    main()