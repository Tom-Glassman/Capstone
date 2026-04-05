import pandas as pd
import matplotlib.pyplot as plt
import matplotlib.gridspec as gridspec
from matplotlib.widgets import CheckButtons
import sys
import glob
import os

# --- Load most recent log file, or pass a path as argument ---
if len(sys.argv) > 1:
    filepath = sys.argv[1]
else:
    files = glob.glob("raw_imu_csvs/*.csv")
    if not files:
        print("No imu_log_*.csv found in current directory")
        sys.exit(1)
    filepath = max(files, key=os.path.getmtime)

print(f"Plotting: {filepath}")
df = pd.read_csv(filepath)

# Drop invalid rows (ISPU returns 0xFFFFFFFF / -1 when no valid data)
df = df[df["tick"] != 4294967295].reset_index(drop=True)

# Drop rows where tick jumps by more than 10x the median step (glitches)
tick_diff = df["tick"].diff().abs()
median_step = tick_diff.median()
df = df[tick_diff < median_step * 10].reset_index(drop=True)

# Convert accel counts to m/s²
ACCEL_SENS = 0.000244  # g per LSB (±8g range)
G_TO_MS2   = 9.81
df["ax"] = df["ax"] * ACCEL_SENS * G_TO_MS2
df["ay"] = df["ay"] * ACCEL_SENS * G_TO_MS2
df["az"] = df["az"] * ACCEL_SENS * G_TO_MS2

# Subtract gravity from az (sensor reads ~9.81 at rest pointing up)
df["az_linear"] = df["az"] - G_TO_MS2

# Time in seconds from tick (assuming tick is in ms)
df["time_s"] = df["tick"] / 1000.0
dt = df["time_s"].diff().fillna(0)

# Integrate accel to get velocity (m/s)
df["vx"] = (df["ax"] * dt).cumsum()
df["vy"] = (df["ay"] * dt).cumsum()
df["vz"] = (df["az_linear"] * dt).cumsum()

# Convert gyro counts to rad/s
GYRO_SENS  = 0.01750
DPS_TO_RADS = 0.017453
df["gx"] = df["gx"] * GYRO_SENS * DPS_TO_RADS
df["gy"] = df["gy"] * GYRO_SENS * DPS_TO_RADS
df["gz"] = df["gz"] * GYRO_SENS * DPS_TO_RADS

# --- Layout: two plots + checkbox panel ---
fig = plt.figure(figsize=(14, 8))
fig.suptitle(os.path.basename(filepath), fontsize=11, color="gray")
gs = gridspec.GridSpec(3, 2, width_ratios=[5, 1], hspace=0.5)

ax_accel = fig.add_subplot(gs[0, 0])
ax_gyro  = fig.add_subplot(gs[1, 0])
ax_vel   = fig.add_subplot(gs[2, 0])
ax_check = fig.add_subplot(gs[0, 1])
ax_check.axis("off")

# --- Plot accel (z highlighted, x/y opaque) ---
l_ax, = ax_accel.plot(df["tick"], df["ax"], color="steelblue",  alpha=0.3, label="ax")
l_ay, = ax_accel.plot(df["tick"], df["ay"], color="darkorange", alpha=0.3, label="ay")
l_az, = ax_accel.plot(df["tick"], df["az"], color="crimson",    alpha=1.0, label="az", linewidth=1.5)
ax_accel.set_title("Accelerometer")
ax_accel.set_ylabel("m/s²")
ax_accel.set_xlabel("Tick")
ax_accel.legend(loc="upper right", fontsize=8)
ax_accel.grid(True, alpha=0.3)

# --- Plot gyro ---
l_gx, = ax_gyro.plot(df["tick"], df["gx"], color="steelblue",  alpha=0.8, label="gx")
l_gy, = ax_gyro.plot(df["tick"], df["gy"], color="darkorange", alpha=0.8, label="gy")
l_gz, = ax_gyro.plot(df["tick"], df["gz"], color="crimson",    alpha=0.8, label="gz")
ax_gyro.set_title("Gyroscope")
ax_gyro.set_ylabel("rad/s")
ax_gyro.set_xlabel("Tick")
ax_gyro.legend(loc="upper right", fontsize=8)
ax_gyro.grid(True, alpha=0.3)

# --- Plot velocity ---
ax_vel.plot(df["tick"], df["vx"], color="steelblue",  alpha=0.3, label="vx")
ax_vel.plot(df["tick"], df["vy"], color="darkorange", alpha=0.3, label="vy")
ax_vel.plot(df["tick"], df["vz"], color="crimson",    alpha=1.0, label="vz", linewidth=1.5)
ax_vel.set_title("Velocity (integrated accel, drift expected)")
ax_vel.set_ylabel("m/s")
ax_vel.set_xlabel("Tick")
ax_vel.legend(loc="upper right", fontsize=8)
ax_vel.grid(True, alpha=0.3)

# --- Checkboxes to toggle which accel line is highlighted ---
lines     = [l_ax, l_ay, l_az]
labels    = ["ax", "ay", "az"]
colors    = ["steelblue", "darkorange", "crimson"]
bold      = [False, False, True]  # az highlighted by default

check = CheckButtons(ax_check, labels, bold)
for label, color in zip(check.labels, colors):
    label.set_color(color)

def on_toggle(label):
    idx = labels.index(label)
    bold[idx] = not bold[idx]
    lines[idx].set_alpha(1.0 if bold[idx] else 0.3)
    lines[idx].set_linewidth(2.0 if bold[idx] else 1.0)
    fig.canvas.draw_idle()

check.on_clicked(on_toggle)

plt.tight_layout()
plt.show()