"""
Interactive IMU data labeller using matplotlib.
Displays accel, gyro, and derived velocity plots with draggable phase boundary lines.
"""

import numpy as np
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.widgets import Button
from scipy import integrate
from data_loader import DataLoader
from config import REP_PHASES, GUI_CONFIG, AXIS_MAP


class Labeller:

    def __init__(self, data_loader):
        self.loader = data_loader
        self.df = None

        # Phase boundaries: 4 lines separating 5 phases
        self.boundaries = []

        # Dragging state
        self.dragging = None
        self.drag_pixel_threshold = 10

        # Matplotlib objects we need to track
        self.boundary_lines = {ax: [] for ax in ['acc', 'gyro', 'vel']}
        self.region_texts = {ax: [] for ax in ['acc', 'gyro', 'vel']}

        self._setup_figure()
        self._load_and_plot()

    # Setup

    def _setup_figure(self):
        """Create the figure, axes, and buttons."""
        self.fig, (self.ax_acc, self.ax_gyro, self.ax_vel) = plt.subplots(
            3, 1,
            figsize=(GUI_CONFIG["window_width"] / 100, GUI_CONFIG["window_height"] / 100),
            sharex=True
        )
        self.fig.canvas.manager.set_window_title(GUI_CONFIG["window_title"])
        self.fig.subplots_adjust(bottom=0.10, hspace=0.35)

        # button events
        ax_prev = self.fig.add_axes([0.2, 0.02, 0.15, 0.04])
        ax_next = self.fig.add_axes([0.6, 0.02, 0.15, 0.04])

        self.btn_prev = Button(ax_prev, 'Previous')
        self.btn_next = Button(ax_next, 'Next')

        self.btn_prev.on_clicked(self._on_prev)
        self.btn_next.on_clicked(self._on_next)

        # --- Connect mouse events for dragging ---
        self.fig.canvas.mpl_connect('button_press_event', self._on_click)
        self.fig.canvas.mpl_connect('motion_notify_event', self._on_drag)
        self.fig.canvas.mpl_connect('button_release_event', self._on_release)

    # Load and plot data

    def _compute_velocity(self):
        """Integrate vertical acceleration to get estimated velocity."""
        t = self.df['Time (s)'].values
        vert_axis = AXIS_MAP["accel"]["vertical"]
        accel_g = self.df[vert_axis].values
        accel_ms2 = accel_g * 9.81  # convert g to m/s²
        velocity = integrate.cumulative_trapezoid(accel_ms2, t, initial=0)
        return velocity

    def _load_and_plot(self):
        """Load current file and draw everything."""
        self.df = self.loader.load_data()
        if self.df is None:
            return

        t = self.df['Time (s)']
        t_min, t_max = t.min(), t.max()
        duration = t_max - t_min

        # Compute default boundary positions from config percentages
        self.boundaries = [
            t_min + REP_PHASES[i]["end"] * duration
            for i in range(len(REP_PHASES) - 1)
        ]

        self._draw_plots()

    def _draw_plots(self):
        """Clear and redraw all three plots with current data and boundaries."""
        self.ax_acc.clear()
        self.ax_gyro.clear()
        self.ax_vel.clear()

        t = self.df['Time (s)']

        # Accel plot
        accel_primary = AXIS_MAP["accel"]["vertical"]
        accel_axes = ['Ax', 'Ay', 'Az']
        colors = {'Ax': 'red', 'Ay': 'green', 'Az': 'blue'}
        for axis in accel_axes:
            is_primary = (axis == accel_primary)
            self.ax_acc.plot(t, self.df[axis], color=colors[axis],
                            linewidth=2 if is_primary else 1,
                            alpha=1.0 if is_primary else 0.3,
                            label=axis)
        self.ax_acc.set_ylabel('Acceleration (g)')
        self.ax_acc.legend(loc='upper right')
        self.ax_acc.set_title(
            f'File {self.loader.current_file} / {self.loader.max_files}  —  '
            f'{self.loader.dataset_name}_{self.loader.current_file}.csv'
        )

        # Gyro plot
        gyro_primary = AXIS_MAP["gyro"]["primary"]
        gyro_axes = ['Gx', 'Gy', 'Gz']
        colors_g = {'Gx': 'red', 'Gy': 'green', 'Gz': 'blue'}
        for axis in gyro_axes:
            is_primary = (axis == gyro_primary)
            self.ax_gyro.plot(t, self.df[axis], color=colors_g[axis],
                             linewidth=2 if is_primary else 1,
                             alpha=1.0 if is_primary else 0.3,
                             label=axis)
        self.ax_gyro.set_ylabel('Gyroscope (deg/s)')
        self.ax_gyro.legend(loc='upper right')

        # Velocity plot (easier to label than accel)
        velocity = self._compute_velocity()
        vert_axis = AXIS_MAP["accel"]["vertical"]
        self.ax_vel.plot(t, velocity, color='purple', linewidth=2,
                        label=f'Velocity (from {vert_axis})')
        self.ax_vel.axhline(y=0, color='gray', linestyle='-', linewidth=0.5, alpha=0.5)
        self.ax_vel.set_ylabel('Velocity (m/s)')
        self.ax_vel.set_xlabel('Time (s)')
        self.ax_vel.legend(loc='upper right')

        # Draw boundary lines and region labels
        self._draw_boundaries()

        self.fig.canvas.draw_idle()

    def _draw_boundaries(self):
        """Draw vertical boundary lines and phase labels on all three axes."""
        self.boundary_lines = {ax: [] for ax in ['acc', 'gyro', 'vel']}
        self.region_texts = {ax: [] for ax in ['acc', 'gyro', 'vel']}

        t = self.df['Time (s)']
        t_min, t_max = t.min(), t.max()
        edges = [t_min] + self.boundaries + [t_max]

        all_axes = {
            'acc': self.ax_acc,
            'gyro': self.ax_gyro,
            'vel': self.ax_vel,
        }

        for i, phase in enumerate(REP_PHASES):
            color = phase["color"]
            mid = (edges[i] + edges[i + 1]) / 2

            for key, ax in all_axes.items():
                txt = ax.text(
                    mid, ax.get_ylim()[1] if ax.get_ylim()[1] != 0 else 1,
                    phase["label"], ha='center', va='top', fontsize=7,
                    color=color, fontweight='bold'
                )
                self.region_texts[key].append(txt)

        for i, bx in enumerate(self.boundaries):
            color = REP_PHASES[i + 1]["color"]
            for key, ax in all_axes.items():
                line = ax.axvline(bx, color=color, linestyle='--', linewidth=1.5, alpha=0.8)
                self.boundary_lines[key].append(line)

    # Dragging evebt

    def _on_click(self, event):
        """Check if click is near a boundary line and start dragging."""
        if event.inaxes not in (self.ax_acc, self.ax_gyro, self.ax_vel):
            return
        if event.xdata is None:
            return

        ax = event.inaxes
        for i, bx in enumerate(self.boundaries):
            px_boundary = ax.transData.transform((bx, 0))[0]
            px_click = ax.transData.transform((event.xdata, 0))[0]
            if abs(px_click - px_boundary) < self.drag_pixel_threshold:
                self.dragging = i
                return

    def _on_drag(self, event):
        """Move the dragged boundary line."""
        if self.dragging is None:
            return
        if event.xdata is None:
            return

        i = self.dragging
        t = self.df['Time (s)']
        t_min, t_max = t.min(), t.max()

        left = self.boundaries[i - 1] if i > 0 else t_min
        right = self.boundaries[i + 1] if i < len(self.boundaries) - 1 else t_max
        new_x = max(left + 0.01, min(right - 0.01, event.xdata))

        self.boundaries[i] = new_x

        # Update line positions on all three plots
        for key in self.boundary_lines:
            self.boundary_lines[key][i].set_xdata([new_x, new_x])

        # Update region label positions
        edges = [t_min] + self.boundaries + [t_max]
        for j in range(len(REP_PHASES)):
            mid = (edges[j] + edges[j + 1]) / 2
            for key in self.region_texts:
                self.region_texts[key][j].set_x(mid)

        self.fig.canvas.draw_idle()

    def _on_release(self, event):
        """Stop dragging."""
        self.dragging = None

    # Nav

    def _on_prev(self, event):
        if self.loader.current_file > 1:
            self.loader.current_file -= 1
            self._load_and_plot()

    def _on_next(self, event):
        if self.loader.current_file < self.loader.max_files:
            self.loader.current_file += 1
            self._load_and_plot()


    def run(self):
        plt.show()


# --- Entry point ---
if __name__ == "__main__":
    loader = DataLoader("bench_press_data", "bench_press")
    labeller = Labeller(loader)
    labeller.run()