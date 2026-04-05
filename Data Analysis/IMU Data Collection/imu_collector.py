import serial
import csv
import os
from datetime import datetime
import threading
import sys
import signal

# Windows compatibility
if sys.platform == 'win32':
    import msvcrt
else:
    import tty
    import termios

PORT = "COM4"
BAUD = 115200

PHASES = ["rep_start", "pause", "ascent", "rep_end"]
phase_index = 0
flag = ""
flag_lock = threading.Lock()

csv_file = None
ser = None

def cleanup(sig=None, frame=None):
    print("\nCleaning up...")
    if csv_file:
        csv_file.flush()
        csv_file.close()
    if ser and ser.is_open:
        ser.close()
    sys.exit(0)

signal.signal(signal.SIGINT, cleanup)
signal.signal(signal.SIGTERM, cleanup)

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
    global flag, phase_index
    print("  [e] = log phase   [q] = quit")
    while True:
        key = get_key()
        if key == "q":
            cleanup()
        elif key == "e":
            with flag_lock:
                label = PHASES[phase_index]
                flag = label
                phase_index = (phase_index + 1) % len(PHASES)
            print(f"\n>> {label}")

listener = threading.Thread(target=key_listener, daemon=True)
listener.start()

os.makedirs("raw_imu_csvs", exist_ok=True)
filename = f"raw_imu_csvs/{datetime.now().strftime('%Y-%m-%d_%H-%M-%S')}.csv"

ser = serial.Serial(PORT, BAUD, timeout=1)
csv_file = open(filename, "w", newline="")
writer = csv.writer(csv_file)
writer.writerow(["Time (s)", "Ax", "Ay", "Az", "Gx", "Gy", "Gz", "flag"])

print(f"Logging to {filename}")
while True:
    line = ser.readline().decode("utf-8", errors="ignore").strip()
    if line.startswith("tick:"):
        parts = dict(p.split(":") for p in line.split())
        tick_val = int(parts["tick"])
        time_s = tick_val / 52.0
        with flag_lock:
            current_flag = flag
            flag = ""
        writer.writerow([
            time_s, parts["ax"], parts["ay"], parts["az"],
            parts["gx"], parts["gy"], parts["gz"],
            current_flag
        ])
        csv_file.flush()