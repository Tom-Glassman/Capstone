"""
Generates synthetic bench press IMU data based on Duffey (2008) dissertation.
Gravity-filtered (linear acceleration). Sensor on the barbell.

Velocity profile based on Figure 2.1 (Madsen & McLaughlin 1984):
  - Descent: smooth negative velocity, peak ~-0.2 m/s
  - Pause at chest
  - Lift: two-peak velocity pattern (early max ~0.4 m/s, dip at sticking region, second peak)

Acceleration derived from velocity (matches four-phase force profile):
  - Acceleration phase (0-16% LT): strong positive accel
  - Sticking region (16-42% LT): negative accel (force < bar weight)
  - Max strength region (42-82% LT): moderate positive accel
  - Deceleration (82-100% LT): negative accel

Lateral force ~25% of vertical (Chapter 4).

Axis assignment is driven by AXIS_MAP in config.py.
"""

import numpy as np
import pandas as pd
from pathlib import Path
from config import AXIS_MAP


def build_velocity_curve(t, descent_time=1.5, pause_time=0.3, lift_time=2.5):
    """
    Build a full-rep velocity curve by interpolating through key points
    digitized from Figure 2.1 (Madsen & McLaughlin 1984, reproduced in Duffey 2008).

    Points 1-9 correspond to the labelled points in the figure.
    Velocities in m/s, times normalized then scaled to actual phase durations.
    """
    from scipy.interpolate import PchipInterpolator

    t_hold = 0.25
    t_d_start = t_hold
    t_d_end = t_d_start + descent_time
    t_p_end = t_d_end + pause_time
    t_l_start = t_p_end
    t_l_end = t_l_start + lift_time

    # Key points digitized from Figure 2.1
    # Format: (time, velocity)
    # Descent phase — normalized fractions of descent_time
    # Point 1: start of descent (0%)
    # Point 2: max downward velocity (~50% descent)
    # End of descent: velocity returns to 0
    descent_frac = [0.0,  0.15, 0.50, 0.85, 1.0]
    descent_vel  = [0.0, -0.10, -0.35, -0.15, 0.0]

    # Lift phase — normalized fractions of lift_time
    # Point 4: start (chest), velocity ~0
    # Point 6: first peak upward velocity (~25% LT) ~0.32 m/s
    # Point 7: sticking region dip (~45% LT) ~0.22 m/s
    # Point 8: second peak (~65% LT) ~0.28 m/s
    # Point 9: end, velocity returns to 0
    lift_frac = [0.0,  0.08, 0.25, 0.45, 0.65, 0.85, 1.0]
    lift_vel  = [0.0,  0.10, 0.32, 0.22, 0.28, 0.12, 0.0]

    # Convert fractions to absolute times
    t_pts = []
    v_pts = []

    # Hold at top
    t_pts.extend([0.0, t_hold])
    v_pts.extend([0.0, 0.0])

    # Descent
    for frac, vel in zip(descent_frac, descent_vel):
        t_pts.append(t_d_start + frac * descent_time)
        v_pts.append(vel)

    # Pause at bottom
    t_pts.extend([t_d_end + pause_time * 0.5, t_p_end])
    v_pts.extend([0.0, 0.0])

    # Lift
    for frac, vel in zip(lift_frac, lift_vel):
        t_pts.append(t_l_start + frac * lift_time)
        v_pts.append(vel)

    # Remove duplicate times (hold_end and descent start overlap, etc.)
    cleaned_t = [t_pts[0]]
    cleaned_v = [v_pts[0]]
    for i in range(1, len(t_pts)):
        if t_pts[i] > cleaned_t[-1]:
            cleaned_t.append(t_pts[i])
            cleaned_v.append(v_pts[i])

    # Interpolate with PCHIP (monotonic, no overshoot, C1 smooth)
    interp = PchipInterpolator(cleaned_t, cleaned_v)
    return interp(t)


def generate_bench_rep(sample_rate=50, descent_time=1.5, pause_time=0.3, lift_time=2.0):
    """Generate one rep of bench press IMU data matching Duffey (2008)."""
    total_duration = descent_time + pause_time + lift_time + 0.5
    n = int(sample_rate * total_duration)
    t = np.linspace(0, total_duration, n)
    dt = t[1] - t[0]

    noise = lambda scale, size: np.random.normal(0, scale, size)

    # Time boundaries
    t_hold_end = 0.25
    t_descent_start = t_hold_end
    t_descent_end = t_descent_start + descent_time
    t_pause_end = t_descent_end + pause_time
    t_lift_start = t_pause_end
    t_lift_end = t_lift_start + lift_time

    # --- Build velocity profile from digitized Figure 2.1 ---
    vy = build_velocity_curve(t, descent_time, pause_time, lift_time)
    # Add slight per-sample noise to velocity before differentiating
    vy += noise(0.005, n)

    # --- Generate signals by role ---

    # Vertical: acceleration from velocity derivative, gravity removed
    sig_vertical = np.gradient(vy, dt) / 9.81
    sig_vertical += noise(0.015, n)

    # Lateral: along the bar, very small
    sig_lateral = noise(0.01, n)

    # J-curve: forward/back bar path drift
    sig_jcurve = np.zeros(n)
    for i, ti in enumerate(t):
        if t_descent_start < ti < t_descent_end:
            frac = (ti - t_descent_start) / descent_time
            sig_jcurve[i] = 0.02 * np.sin(np.pi * frac)
        elif t_lift_start < ti < t_lift_end:
            frac = (ti - t_lift_start) / lift_time
            sig_jcurve[i] = -0.03 * np.sin(np.pi * frac)
    sig_jcurve += noise(0.008, n)

    # --- Map roles to axis column names from config ---
    accel = {
        AXIS_MAP["accel"]["vertical"]: sig_vertical,
        AXIS_MAP["accel"]["lateral"]: sig_lateral,
        AXIS_MAP["accel"]["jcurve"]: sig_jcurve,
    }

    # Fill any unmapped accel columns with noise
    for col in ['Ax', 'Ay', 'Az']:
        if col not in accel:
            accel[col] = noise(0.01, n)

    # --- Gyroscope (deg/s) ---
    gy = np.zeros(n)
    for i, ti in enumerate(t):
        if t_descent_start < ti < t_descent_end:
            frac = (ti - t_descent_start) / descent_time
            gy[i] = 3 * np.sin(np.pi * frac)
        elif t_lift_start < ti < t_lift_end:
            frac = (ti - t_lift_start) / lift_time
            gy[i] = -5 * np.sin(np.pi * frac)
    gy += noise(1.0, n)

    gx = noise(0.8, n)
    gz = noise(0.6, n)

    df = pd.DataFrame({
        'Time (s)': np.round(t, 4),
        'Ax': np.round(accel['Ax'], 5),
        'Ay': np.round(accel['Ay'], 5),
        'Az': np.round(accel['Az'], 5),
        'Gx': np.round(gx, 4),
        'Gy': np.round(gy, 4),
        'Gz': np.round(gz, 4),
    })
    return df


def main():
    output_dir = Path("bench_press_data")
    output_dir.mkdir(exist_ok=True)

    dataset_name = "bench_press"
    num_files = 10

    for i in range(1, num_files + 1):
        descent_t = 1.5 + np.random.uniform(-0.3, 0.3)
        pause_t = 0.3 + np.random.uniform(-0.1, 0.2)
        lift_t = 2.0 + np.random.uniform(-0.3, 0.5)

        df = generate_bench_rep(
            sample_rate=50,
            descent_time=descent_t,
            pause_time=pause_t,
            lift_time=lift_t,
        )
        filename = f"{dataset_name}_{i}.csv"
        df.to_csv(output_dir / filename, index=False)
        print(f"Created {filename} — descent: {descent_t:.2f}s, pause: {pause_t:.2f}s, lift: {lift_t:.2f}s, {len(df)} samples")

    print(f"\nDone! {num_files} files saved to ./{output_dir}/")


if __name__ == "__main__":
    main()