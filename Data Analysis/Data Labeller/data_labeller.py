"""
Interactive IMU data labeller using matplotlib.
Displays accel, gyro, and derived velocity plots with draggable phase boundary lines.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.widgets import Button
from scipy import integrate
from data_loader import DataLoader
from config import REP_PHASES, GUI_CONFIG, AXIS_MAP

ACCEL_SENS = 0.000244
GYRO_SENS  = 0.01750
G_TO_MS2   = 9.81

# Acceleration y-axis clamp — tighten this to zoom in on the motion signal
ACCEL_YLIM = (-2.5, 2.5)   # (min, max) in m/s²


class Labeller:

    def __init__(self, data_loader):
        self.loader = data_loader
        self.df = None

        # Phase boundaries: N-1 lines separating N phases
        self.boundaries = []

        # Dragging state
        self.dragging = None
        self.drag_pixel_threshold = 10

        # Matplotlib objects
        self.boundary_lines = {ax: [] for ax in ['acc', 'gyro', 'vel', 'pos']}
        self.region_texts   = {ax: [] for ax in ['acc', 'gyro', 'vel', 'pos']}

        self._setup_figure()
        self._load_and_plot()

    # ------------------------------------------------------------------ Setup

    def _setup_figure(self):
        self.fig, (self.ax_acc, self.ax_gyro, self.ax_vel, self.ax_pos) = plt.subplots(
            4, 1,
            figsize=(GUI_CONFIG["window_width"] / 100, GUI_CONFIG["window_height"] / 100),
            sharex=True
        )
        self.fig.canvas.manager.set_window_title(GUI_CONFIG["window_title"])
        self.fig.subplots_adjust(bottom=0.10, hspace=0.40)

        # Buttons
        ax_prev = self.fig.add_axes([0.10, 0.02, 0.15, 0.04])
        ax_save = self.fig.add_axes([0.42, 0.02, 0.15, 0.04])
        ax_next = self.fig.add_axes([0.74, 0.02, 0.15, 0.04])

        self.btn_prev = Button(ax_prev, '← Previous')
        self.btn_save = Button(ax_save, '💾 Save', color='#2ecc71', hovercolor='#27ae60')
        self.btn_next = Button(ax_next, 'Next →')

        self.btn_prev.on_clicked(self._on_prev)
        self.btn_save.on_clicked(self._on_save)
        self.btn_next.on_clicked(self._on_next)

        # Mouse events
        self.fig.canvas.mpl_connect('button_press_event',   self._on_click)
        self.fig.canvas.mpl_connect('motion_notify_event',  self._on_drag)
        self.fig.canvas.mpl_connect('button_release_event', self._on_release)

    # --------------------------------------------------------- Load and plot

    def _compute_velocity(self):
        t  = self.df['Time (s)'].values
        ax = self.df['Ax'].values * ACCEL_SENS * G_TO_MS2
        ay = self.df['Ay'].values * ACCEL_SENS * G_TO_MS2
        az = self.df['Az'].values * ACCEL_SENS * G_TO_MS2
        mag = np.sqrt(ax**2 + ay**2 + az**2)
        accel_linear = mag - G_TO_MS2
        vel = integrate.cumulative_trapezoid(accel_linear, t, initial=0)
        drift = np.linspace(vel[0], vel[-1], len(vel))
        return vel - drift

    def _compute_position(self, velocity):
        t = self.df['Time (s)'].values
        pos = integrate.cumulative_trapezoid(velocity, t, initial=0)
        drift = np.linspace(pos[0], pos[-1], len(pos))
        return pos - drift

    def _load_and_plot(self):
        if not self.loader.files:
            return
        self.df = self.loader.load_data()
        if self.df is None:
            return

        t = self.df['Time (s)']
        t_min, t_max = t.min(), t.max()
        duration = t_max - t_min

        # Try to read boundary positions from embedded flags
        pause_rows  = self.df[self.df['flag'] == 'pause']['Time (s)']
        ascent_rows = self.df[self.df['flag'] == 'ascent']['Time (s)']

        if not pause_rows.empty and not ascent_rows.empty:
            self.boundaries = [
                float(pause_rows.iloc[0]),
                float(ascent_rows.iloc[0])
            ]
        else:
            self.boundaries = [
                t_min + REP_PHASES[i]["end"] * duration
                for i in range(len(REP_PHASES) - 1)
            ]

        self._draw_plots()

    def _draw_plots(self):
        self.ax_acc.clear()
        self.ax_gyro.clear()
        self.ax_vel.clear()
        self.ax_pos.clear()

        t = self.df['Time (s)']

        # Convert counts to physical units for display only
        ax = self.df['Ax'] * ACCEL_SENS * G_TO_MS2
        ay = self.df['Ay'] * ACCEL_SENS * G_TO_MS2
        az = self.df['Az'] * ACCEL_SENS * G_TO_MS2
        gx = self.df['Gx'] * GYRO_SENS
        gy = self.df['Gy'] * GYRO_SENS
        gz = self.df['Gz'] * GYRO_SENS

        # Accel
        accel_primary = AXIS_MAP["accel"]["vertical"]
        colors = {'Ax': 'red', 'Ay': 'green', 'Az': 'blue'}
        for axis, series in zip(['Ax', 'Ay', 'Az'], [ax, ay, az]):
            primary = axis == accel_primary
            self.ax_acc.plot(t, series, color=colors[axis],
                             linewidth=2 if primary else 1,
                             alpha=1.0 if primary else 0.3, label=axis)

        mag = np.sqrt(ax**2 + ay**2 + az**2)
        self.ax_acc.plot(t, mag, color='black', linewidth=2, alpha=0.7, label='|A|', linestyle='--')
        self.ax_acc.axhline(y=9.81, color='gray', linestyle=':', linewidth=1, alpha=0.5, label='1g')
        self.ax_acc.set_ylabel('Acceleration (m/s²)')
        self.ax_acc.set_ylim(ACCEL_YLIM)   # tighter y-axis — adjust ACCEL_YLIM at top of file
        self.ax_acc.legend(loc='upper right')
        self.ax_acc.set_title(
            f'File {self.loader.current_file} / {self.loader.max_files}  —  '
            f'{self.loader.current_filename()}'
        )

        # Gyro
        gyro_primary = AXIS_MAP["gyro"]["primary"]
        colors_g = {'Gx': 'red', 'Gy': 'green', 'Gz': 'blue'}
        for axis, series in zip(['Gx', 'Gy', 'Gz'], [gx, gy, gz]):
            primary = axis == gyro_primary
            self.ax_gyro.plot(t, series, color=colors_g[axis],
                              linewidth=2 if primary else 1,
                              alpha=1.0 if primary else 0.3, label=axis)
        self.ax_gyro.set_ylabel('Gyroscope (deg/s)')
        self.ax_gyro.legend(loc='upper right')

        # Velocity
        velocity = self._compute_velocity()
        self.ax_vel.plot(t, velocity, color='purple', linewidth=2, label='Velocity')
        self.ax_vel.axhline(y=0, color='gray', linestyle='-', linewidth=0.5, alpha=0.5)
        self.ax_vel.set_ylabel('Velocity (m/s)')
        self.ax_vel.legend(loc='upper right')

        # Position (double-integrated, drift-corrected)
        position = self._compute_position(velocity)
        self.ax_pos.plot(t, position, color='darkorange', linewidth=2, label='Position')
        self.ax_pos.axhline(y=0, color='gray', linestyle='-', linewidth=0.5, alpha=0.5)
        self.ax_pos.set_ylabel('Position (m)')
        self.ax_pos.set_xlabel('Time (s)')
        self.ax_pos.legend(loc='upper right')

        self._draw_boundaries()
        self.fig.canvas.draw_idle()

    def _draw_boundaries(self):
        self.boundary_lines = {ax: [] for ax in ['acc', 'gyro', 'vel', 'pos']}
        self.region_texts   = {ax: [] for ax in ['acc', 'gyro', 'vel', 'pos']}

        t = self.df['Time (s)']
        t_min, t_max = t.min(), t.max()
        edges = [t_min] + self.boundaries + [t_max]

        all_axes = {
            'acc':  self.ax_acc,
            'gyro': self.ax_gyro,
            'vel':  self.ax_vel,
            'pos':  self.ax_pos,
        }

        for i, phase in enumerate(REP_PHASES):
            mid = (edges[i] + edges[i + 1]) / 2
            for key, ax in all_axes.items():
                ylim = ax.get_ylim()
                txt = ax.text(mid, ylim[1], phase["label"],
                              ha='center', va='top', fontsize=7,
                              color=phase["color"], fontweight='bold')
                self.region_texts[key].append(txt)

        for i, bx in enumerate(self.boundaries):
            color = REP_PHASES[i + 1]["color"]
            for key, ax in all_axes.items():
                line = ax.axvline(bx, color=color, linestyle='--', linewidth=1.5, alpha=0.8)
                self.boundary_lines[key].append(line)

    # ------------------------------------------------------------ Drag logic

    def _on_click(self, event):
        if event.inaxes not in (self.ax_acc, self.ax_gyro, self.ax_vel, self.ax_pos):
            return
        if event.xdata is None:
            return
        for i, bx in enumerate(self.boundaries):
            px_b = event.inaxes.transData.transform((bx, 0))[0]
            px_c = event.inaxes.transData.transform((event.xdata, 0))[0]
            if abs(px_c - px_b) < self.drag_pixel_threshold:
                self.dragging = i
                return

    def _on_drag(self, event):
        if self.dragging is None or event.xdata is None:
            return
        i = self.dragging
        t = self.df['Time (s)']
        t_min, t_max = t.min(), t.max()
        left  = self.boundaries[i - 1] if i > 0 else t_min
        right = self.boundaries[i + 1] if i < len(self.boundaries) - 1 else t_max
        new_x = max(left + 0.01, min(right - 0.01, event.xdata))
        self.boundaries[i] = new_x

        for key in self.boundary_lines:
            self.boundary_lines[key][i].set_xdata([new_x, new_x])

        edges = [t_min] + self.boundaries + [t_max]
        for j in range(len(REP_PHASES)):
            mid = (edges[j] + edges[j + 1]) / 2
            for key in self.region_texts:
                self.region_texts[key][j].set_x(mid)

        self.fig.canvas.draw_idle()

    def _on_release(self, event):
        self.dragging = None

    # ------------------------------------------------------------ Save logic

    def _on_save(self, event):
        t = self.df['Time (s)']
        t_min, t_max = t.min(), t.max()
        edges = [t_min] + self.boundaries + [t_max]

        labelled_df = self.df.copy()
        labelled_df['phase'] = ''

        for i, phase in enumerate(REP_PHASES):
            mask = (t >= edges[i]) & (t < edges[i + 1])
            labelled_df.loc[mask, 'phase'] = phase["label"]

        labelled_df.loc[t == t_max, 'phase'] = REP_PHASES[-1]["label"]

        self.loader.save_labelled(labelled_df)

        self.ax_acc.set_title(
            f'✅ Saved — File {self.loader.current_file} / {self.loader.max_files}  —  '
            f'{self.loader.current_filename()}'
        )
        self.fig.canvas.draw_idle()

    # ---------------------------------------------------------- Navigation

    def _on_prev(self, event):
        if self.loader.current_index > 0:
            self.loader.current_index -= 1
            self._load_and_plot()

    def _on_next(self, event):
        if self.loader.current_index < self.loader.max_files - 1:
            self.loader.current_index += 1
            self._load_and_plot()

    def run(self):
        plt.show()
        plt.close('all')