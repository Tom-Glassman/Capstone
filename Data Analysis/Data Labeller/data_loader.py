"""
Loads rep CSVs from a folder, skipping any already labelled.
"""

from pathlib import Path
import pandas as pd


class DataLoader:

    def __init__(self, folder_path, labelled_path="labelled_reps"):
        self.folder_path   = Path(folder_path)
        self.labelled_path = Path(labelled_path)
        self.labelled_path.mkdir(exist_ok=True)

        # Grab all CSVs not already in labelled_reps
        already_labelled = {f.name for f in self.labelled_path.glob("*.csv")}
        all_files = sorted(self.folder_path.glob("*.csv"))
        self.files = [f for f in all_files if f.name not in already_labelled]

        if not self.files:
            print("No unlabelled files found.")
        else:
            print(f"Found {len(self.files)} unlabelled file(s) in '{folder_path}'")

        self.current_index = 0

    @property
    def current_file(self):
        return self.current_index + 1

    @property
    def max_files(self):
        return len(self.files)

    @property
    def dataset_name(self):
        return self.files[self.current_index].stem if self.files else ""

    def load_data(self):
        if not self.files:
            return None

        path = self.files[self.current_index]
        try:
            df = pd.read_csv(path)
            print(f"Loaded: {path.name}  ({df.shape[0]} rows)")
            return df
        except Exception as e:
            print(f"Error loading {path.name}: {e}")
            return None

    def load_next(self):
        if self.current_index < len(self.files) - 1:
            self.current_index += 1
            return self.load_data()
        else:
            print("You are at the end of this folder")
            return None

    def load_previous(self):
        if self.current_index > 0:
            self.current_index -= 1
            return self.load_data()
        else:
            print("You are at the start of this folder")
            return None

    def current_filename(self):
        return self.files[self.current_index].name if self.files else ""

    def save_labelled(self, df):
        """Save a labelled dataframe to labelled_reps/, using the same filename."""
        out_path = self.labelled_path / self.current_filename()
        df.to_csv(out_path, index=False)
        print(f"Saved labelled file: {out_path}")
        return out_path