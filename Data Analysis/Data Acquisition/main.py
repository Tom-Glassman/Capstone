from data_loader import DataLoader
from data_labeller import Labeller

loader = DataLoader("bench_press_data", "bench_press")
labeller = Labeller(loader)
labeller.run()