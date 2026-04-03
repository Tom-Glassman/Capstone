"""
Loads rep CSVs from reps/<session>/ for label modification.
Saves modified files to labelled_reps/<session>/.
"""

from pathlib import Path
import pandas as pd


class DataLoader:

    def __init__(self, folder_path, labelled_path="labelled_reps"):
        self.folder_path   = Path(folder_path)
        self.labelled_path = Path(labelled_path)
        self.labelled_path.mkdir(parents=True, exist_ok=True)

        self.files = sorted(self.folder_path.glob("*.csv"))

        if not self.files:
            print(f"No files found in '{self.folder_path}'")
        else:
            print(f"Found {len(self.files)} file(s) in '{self.folder_path}'")

        self.current_index = 0

    def is_labelled(self):
        """Returns True if the current file has already been saved to labelled_reps/."""
        return (self.labelled_path / self.current_filename()).exists()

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

        # Prefer labelled version if it exists
        labelled_version = self.labelled_path / self.current_filename()
        path = labelled_version if labelled_version.exists() else self.files[self.current_index]

        try:
            df = pd.read_csv(path)
            status = "✓ labelled" if labelled_version.exists() else "unlabelled"
            print(f"[{status}] Loaded: {path.name}  ({df.shape[0]} rows)")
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
        """Save modified dataframe to labelled_reps/, using the same filename."""
        out_path = self.labelled_path / self.current_filename()
        df.to_csv(out_path, index=False)
        print(f"Saved to labelled: {out_path}")
        return out_path