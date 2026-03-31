'''
Loads data into the labeller, expecting fields Time (s), Ax, Ay, Az, Gx, Gy, Gz present in a csv file

'''

from pathlib import Path
import pandas as pd

class DataLoader:

    def __init__(self, file_path, dataset_name):

        self.file_path = Path(file_path)
        self.dataset_name = dataset_name
        self.current_file = 1
        self.max_files = len(list(self.file_path.glob("*.csv")))

    # Loads the specific rep requested, returns a list of lists, the latter being the list [Time (s), Ax, Ay, Az, Gx, Gy, Gz] for that datapoint 
    def load_data(self):

        file_name = f'{self.dataset_name}_{self.current_file}.csv'
        data_path = self.file_path / file_name
    
        try:
            df = pd.read_csv(data_path)
            print(f"Successfully loaded {file_name}")
            print(f"  Shape: {df.shape}")
            print(f"  Columns: {list(df.columns)}")
            return df
            
        except FileNotFoundError:
            print(f"File does not exist, check file name/path, requested file is {data_path}")
            return None
        
        except Exception as e:
            print(f"Error loading {file_name}: {e}")
            return None

    def load_next(self):
        if self.current_file < self.max_files:
            self.current_file += 1
            return self.load_data(self.current_file)
        else:
            print("You are at the end of this folder")
            return None

    def load_previous(self):
        if self.current_file > 1:
            self.current_file -= 1
            return self.load_data(self.current_file)
        else:
            print("You are at the start of this folder")
            return None