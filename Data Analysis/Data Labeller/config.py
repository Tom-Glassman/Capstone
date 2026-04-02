"""
Configuration for the bench press IMU data labeller.
"""

# --- Session to label ---
# Set this to the session folder name you want to label
# e.g. "2026-04-01_22-05-18"
SESSION = "2026-04-01_23-35-35"

# --- Rep Phase Definitions ---
REP_PHASES = [
    {
        "label": "Down (Eccentric)",
        "start": 0.0,
        "end": 0.40,
        "color": "#e74c3c",  # red
    },
    {
        "label": "Bottom Pause",
        "start": 0.40,
        "end": 0.55,
        "color": "#f39c12",  # orange
    },
    {
        "label": "Up (Concentric)",
        "start": 0.55,
        "end": 1.0,
        "color": "#3498db",  # blue
    },
]

# --- Axis Config ---
AXIS_MAP = {
    "accel": {
        "vertical": "Az",
        "lateral": "Ax",
        "jcurve": "Ay",
    },
    "gyro": {
        "primary": "Gx",
        "secondary": ["Gy", "Gz"],
    },
}

# --- GUI Config ---
GUI_CONFIG = {
    "window_title": "Bench Press IMU Labeller",
    "window_width": 1200,
    "window_height": 800,
}