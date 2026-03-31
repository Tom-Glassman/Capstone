"""
Configuration for the bench press IMU data labeller.
"""

# --- Rep Phase Definitions ---
# Each phase has:
#   label:      display name for the region
#   start:      expected start as % of total rep duration (0.0 - 1.0)
#   end:        expected end as % of total rep duration (0.0 - 1.0)
#   color:      color of the vertical boundary line

REP_PHASES = [
    {
        "label": "Hold at Top",
        "start": 0.0,
        "end": 0.125,
        "color": "#2ecc71",  # green
    },
    {
        "label": "Eccentric (Lowering)",
        "start": 0.125,
        "end": 0.375,
        "color": "#e74c3c",  # red
    },
    {
        "label": "Bottom Pause",
        "start": 0.375,
        "end": 0.45,
        "color": "#f39c12",  # orange
    },
    {
        "label": "Concentric (Pressing)",
        "start": 0.45,
        "end": 0.70,
        "color": "#3498db",  # blue
    },
    {
        "label": "Lockout",
        "start": 0.70,
        "end": 1.0,
        "color": "#9b59b6",  # purple
    },
]

# --- Axis Config ---
# Maps sensor roles to column names. Change these when you know your IMU mounting.
# "vertical": main movement axis (bold in plot)
# "lateral": along the bar (small signal)
# "jcurve": forward/back bar path drift

AXIS_MAP = {
    "accel": {
        "vertical": "Az",
        "lateral": "Ax",
        "jcurve": "Ay",
    },
    "gyro": {
        "primary": "Gx",   # most active rotational axis
        "secondary": ["Gy", "Gz"],
    },
}

# --- GUI Config ---
GUI_CONFIG = {
    "window_title": "Bench Press IMU Labeller",
    "window_width": 1200,
    "window_height": 800,
}