from pathlib import Path
from data_loader import DataLoader
from data_labeller import Labeller
from config import SESSION

BASE = Path(__file__).resolve().parent.parent  # → C3_RepSense/Data Analysis/

loader = DataLoader(
    folder_path=BASE / "IMU Data Collection" / "reps" / SESSION,
    labelled_path=BASE / "Data Labeller" / "labelled_reps" / SESSION
)
labeller = Labeller(loader)
labeller.run()
