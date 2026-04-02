from data_loader import DataLoader
from data_labeller import Labeller
from config import SESSION

loader = DataLoader(
    folder_path=f"../IMU Data Collection/reps/{SESSION}",
    labelled_path=f"labelled_reps/{SESSION}"
)
labeller = Labeller(loader)
labeller.run()