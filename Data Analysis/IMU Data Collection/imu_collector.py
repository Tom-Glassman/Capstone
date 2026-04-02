import serial
import csv
import os
from datetime import datetime
import threading
import sys
import tty
import termios
import signal

PORT = "/dev/tty.usbserial-2120"
BAUD = 115200

# --- Flag state ---
flag = ""
flag_lock = threading.Lock()

# --- File handles (global so signal handler can close them) ---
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

signal.signal(signal.SIGINT, cleanup)   # Ctrl+C
signal.signal(signal.SIGTERM, cleanup)  # kill

def get_key():
    fd = sys.stdin.fileno()
    old = termios.tcgetattr(fd)
    try:
        tty.setraw(fd)
        return sys.stdin.read(1)
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old)

def key_listener():
    global flag
    print("  [SPACE] = rep start   [ENTER] = rep end   [q] = quit")
    while True:
        key = get_key()
        with flag_lock:
            if key == " ":
                flag = "rep_start"
                print("\n>> Rep START marked")
            elif key in ("\r", "\n"):
                flag = "rep_end"
                print("\n>> Rep END marked")
            elif key == "q":
                cleanup()

listener = threading.Thread(target=key_listener, daemon=True)
listener.start()

os.makedirs("raw_imu_csvs", exist_ok=True)
filename = f"raw_imu_csvs/{datetime.now().strftime('%Y-%m-%d_%H-%M-%S')}.csv"

ser = serial.Serial(PORT, BAUD, timeout=1)
csv_file = open(filename, "w", newline="")
writer = csv.writer(csv_file)
writer.writerow(["tick", "ax", "ay", "az", "gx", "gy", "gz", "flag"])

print(f"Logging to {filename}")
while True:
    line = ser.readline().decode("utf-8", errors="ignore").strip()
    if line.startswith("tick:"):
        parts = dict(p.split(":") for p in line.split())

        with flag_lock:
            current_flag = flag
            flag = ""

        writer.writerow([
            parts["tick"], parts["ax"], parts["ay"], parts["az"],
            parts["gx"], parts["gy"], parts["gz"],
            current_flag
        ])
        csv_file.flush()