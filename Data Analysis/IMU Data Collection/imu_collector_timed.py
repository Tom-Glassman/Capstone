import serial
import csv
import os
from datetime import datetime
import threading
import sys
import signal
import time

# Windows compatibility
if sys.platform == 'win32':
    import msvcrt
    import winsound
else:
    import tty
    import termios

# ─── CONFIGURABLE PARAMETERS ───────────────────────────────────────────────────

PORT              = "COM4"
BAUD              = 115200

# Rep timing
REP_DURATION      = 2.0   # Total seconds for one rep cycle (all 4 phases fit within this window)
NUM_REPS          = 50     # Number of reps to collect; set to 0 for unlimited
COUNTDOWN_SECS    = 3      # Countdown (seconds) shown before the first rep begins

# Tone settings (rep_start beep)
TONE_FREQ_HZ      = 880    # Frequency of the beep in Hz
TONE_DURATION_MS  = 200    # Duration of the beep in milliseconds

# ───────────────────────────────────────────────────────────────────────────────
# Phase layout
# Phases are spaced evenly across REP_DURATION.
# With 4 phases and REP_DURATION=2.0s the default layout is:
#
#   t=0.00s  →  rep_start  (tone plays here)
#   t=0.50s  →  pause
#   t=1.00s  →  ascent
#   t=1.50s  →  rep_end
#   t=2.00s  →  next rep_start  (tone plays here)
#
# "pause" and "ascent" labels are approximate placeholders; the data_labeller
# script can refine their exact positions after collection.
# ───────────────────────────────────────────────────────────────────────────────

PHASES = ["rep_start", "pause", "ascent", "rep_end"]
PHASE_OFFSETS = [i * (REP_DURATION / len(PHASES)) for i in range(len(PHASES))]

# Shared state
flag = ""
flag_lock = threading.Lock()
stop_event = threading.Event()

csv_file = None
ser = None


# ─── Tone ──────────────────────────────────────────────────────────────────────

def play_tone():
    """Play the rep-start beep in a background thread (non-blocking)."""
    def _beep():
        if sys.platform == 'win32':
            winsound.Beep(TONE_FREQ_HZ, TONE_DURATION_MS)
        else:
            # Requires 'sox' to be installed on Linux/macOS
            os.system(
                f"play -nq -t alsa synth {TONE_DURATION_MS / 1000:.3f} "
                f"sine {TONE_FREQ_HZ} 2>/dev/null"
            )
    threading.Thread(target=_beep, daemon=True).start()


# ─── Phase flag ────────────────────────────────────────────────────────────────

def set_flag(label):
    """Set the shared flag that will be written to the next CSV row."""
    global flag
    with flag_lock:
        flag = label
    print(f"\n>> {label}")


# ─── Cleanup ───────────────────────────────────────────────────────────────────

def cleanup(sig=None, frame=None):
    print("\nCleaning up...")
    stop_event.set()
    if csv_file:
        try:
            csv_file.flush()
            csv_file.close()
        except Exception:
            pass
    if ser and ser.is_open:
        ser.close()
    sys.exit(0)

signal.signal(signal.SIGINT, cleanup)
signal.signal(signal.SIGTERM, cleanup)


# ─── Key listener (manual quit) ────────────────────────────────────────────────

def get_key():
    if sys.platform == 'win32':
        return msvcrt.getwch()
    else:
        fd = sys.stdin.fileno()
        old = termios.tcgetattr(fd)
        try:
            tty.setraw(fd)
            return sys.stdin.read(1)
        finally:
            termios.tcsetattr(fd, termios.TCSADRAIN, old)


def key_listener():
    """Listen for 'q' to quit at any time."""
    print("  [q] = quit early\n")
    while not stop_event.is_set():
        key = get_key()
        if key == "q":
            cleanup()


# ─── Rep timer ─────────────────────────────────────────────────────────────────

def rep_timer():
    """
    Background thread that drives the timed phase sequence.

    For each rep:
      - At offset 0          : play tone, log 'rep_start'
      - At offset 1/4 cycle  : log 'pause'
      - At offset 2/4 cycle  : log 'ascent'
      - At offset 3/4 cycle  : log 'rep_end'
      - Wait until end of cycle, then repeat.
    """
    # Countdown
    for i in range(COUNTDOWN_SECS, 0, -1):
        if stop_event.is_set():
            return
        print(f"Starting in {i}...")
        time.sleep(1)

    rep_count = 0

    while not stop_event.is_set():
        if NUM_REPS > 0 and rep_count >= NUM_REPS:
            print(f"\nAll {NUM_REPS} reps complete. Press Ctrl+C or 'q' to exit.")
            stop_event.wait()   # Idle; serial collection continues until user quits
            return

        rep_start_wall = time.perf_counter()
        rep_count += 1
        print(f"\n=== Rep {rep_count} / {NUM_REPS if NUM_REPS > 0 else '∞'} ===")

        for phase, offset in zip(PHASES, PHASE_OFFSETS):
            # Sleep precisely until this phase's target time
            target = rep_start_wall + offset
            wait = target - time.perf_counter()
            if wait > 0:
                time.sleep(wait)

            if stop_event.is_set():
                return

            if phase == "rep_start":
                play_tone()

            set_flag(phase)

        # Wait out the remainder of the rep cycle before the next rep_start
        end_of_cycle = rep_start_wall + REP_DURATION
        remaining = end_of_cycle - time.perf_counter()
        if remaining > 0:
            time.sleep(remaining)


# ─── Main ──────────────────────────────────────────────────────────────────────

os.makedirs("raw_imu_csvs", exist_ok=True)
filename = f"raw_imu_csvs/{datetime.now().strftime('%Y-%m-%d_%H-%M-%S')}.csv"

print(f"Connecting to {PORT} @ {BAUD} baud...")
ser = serial.Serial(PORT, BAUD, timeout=1)

csv_file = open(filename, "w", newline="")
writer = csv.writer(csv_file)
writer.writerow(["Time (s)", "Ax", "Ay", "Az", "Gx", "Gy", "Gz", "flag"])

print(f"Logging to {filename}")
print(f"Rep duration: {REP_DURATION}s  |  Reps: {NUM_REPS if NUM_REPS > 0 else 'unlimited'}")
print(f"Phase offsets: { {p: f'{o:.2f}s' for p, o in zip(PHASES, PHASE_OFFSETS)} }")

# Start background threads
threading.Thread(target=key_listener, daemon=True).start()
threading.Thread(target=rep_timer, daemon=True).start()

# Main loop: read IMU data and stamp with the current phase flag
while True:
    line = ser.readline().decode("utf-8", errors="ignore").strip()
    if line.startswith("tick:"):
        parts = dict(p.split(":") for p in line.split())
        tick_val = int(parts["tick"])
        time_s = tick_val / 52.0

        with flag_lock:
            current_flag = flag
            flag = ""           # Consume the flag so only one row is marked per phase

        writer.writerow([
            time_s,
            parts["ax"], parts["ay"], parts["az"],
            parts["gx"], parts["gy"], parts["gz"],
            current_flag
        ])
        csv_file.flush()
