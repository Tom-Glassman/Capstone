"""
model.py — Define, train, and evaluate the tiny CNN for bench press phase detection.

Usage:
    python model.py 2026-04-02_13-44-05

Takes the dataset name, reads from: ./processed data/<name>/
Saves model and plots to:           ./model output/<name>/

This script:
    1. Loads preprocessed windows from preprocess.py
    2. Splits by REP (not by window) to prevent data leakage
    3. Computes class weights to handle imbalance
    4. Trains a tiny 1D CNN suitable for ISPU deployment
    5. Evaluates with confusion matrix and per-class metrics
    6. Saves the Keras model for export.py
"""

import os
import sys
import json
import numpy as np
import matplotlib.pyplot as plt
from pathlib import Path

# ─── TensorFlow / Keras imports ─────────────────────────────────────────────
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

# ─── Scikit-learn imports ────────────────────────────────────────────────────
from sklearn.model_selection import GroupShuffleSplit
from sklearn.utils.class_weight import compute_class_weight
from sklearn.metrics import confusion_matrix, classification_report


# ─── CONFIGURATION ───────────────────────────────────────────────────────────

LABEL_NAMES = {0: "idle", 1: "descent", 2: "pause", 3: "ascent"}
NUM_CLASSES = 4

# Training hyperparameters — starting points, tune as needed
LEARNING_RATE = 5e-4       # lower LR for more stable training with bigger model
BATCH_SIZE = 32
EPOCHS = 150               # more epochs — early stopping will catch it
PATIENCE = 25              # more patience to let the model explore
VAL_FRACTION = 0.2         # 20% of reps held out for validation


# ─── MODEL DEFINITION ───────────────────────────────────────────────────────

def build_model(window_size: int, num_channels: int) -> keras.Model:
    """
    1D CNN for ISPU deployment — Option E architecture.

    Architecture rationale:
        - 3 Conv1D layers (16 → 8 → 4 filters) with ~824 trainable parameters,
          well within the ISPU budget of <2000
        - Layer 1 uses kernel_size=5 for a wider receptive field (~96 ms at 52 Hz),
          capturing the shape of phase transitions rather than just instantaneous
          direction. Layers 2–3 use kernel_size=3 to combine extracted features.
        - Combined receptive field: 9 samples (~173 ms), nearly double the old
          architecture — critical for distinguishing phases that unfold over time
        - BatchNormalization → stabilizes training with small batches, acts as
          mild regularization (helpful with limited data)
        - GlobalAveragePooling1D → reduces each filter to a single number by
          averaging across time. This avoids a huge Dense layer and makes the
          model robust to slight timing variations
        - Dropout → randomly disables neurons during training to prevent
          overfitting (the model can't rely on any single feature)
    """
    model = keras.Sequential([
        # --- Layer 1: detect local motion patterns with wide receptive field ---
        layers.Conv1D(
            filters=16,            # 16 different patterns to look for
            kernel_size=5,         # each looks at 5 consecutive samples (~96 ms)
            activation="relu",     # zero out negative values → sparse activation
            padding="same",        # output same length as input
            input_shape=(window_size, num_channels),
            name="conv1"
        ),
        layers.BatchNormalization(name="bn1"),
        layers.Dropout(0.25, name="drop1"),

        # --- Layer 2: combine simple patterns into complex ones ---
        layers.Conv1D(
            filters=8,             # compress to 8 features
            kernel_size=3,
            activation="relu",
            padding="same",
            name="conv2"
        ),
        layers.BatchNormalization(name="bn2"),
        layers.Dropout(0.25, name="drop2"),

        # --- Layer 3: higher-level phase signatures ---
        layers.Conv1D(
            filters=4,             # compress to 4 features
            kernel_size=3,
            activation="relu",
            padding="same",
            name="conv3"
        ),
        layers.BatchNormalization(name="bn3"),
        layers.Dropout(0.25, name="drop3"),

        # --- Pooling: summarize the whole window into 4 numbers ---
        layers.GlobalAveragePooling1D(name="gap"),

        # --- Output: probability for each class ---
        layers.Dense(NUM_CLASSES, activation="softmax", name="output"),
    ])

    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=LEARNING_RATE),
        loss="sparse_categorical_crossentropy",   # works with integer labels
        metrics=["accuracy"],
    )

    return model


# ─── DATA SPLITTING ──────────────────────────────────────────────────────────

def split_by_rep(X, y, rep_ids, val_fraction=VAL_FRACTION, random_state=123):
    """
    Split data so that all windows from a given rep are in EITHER train or val.

    Why this matters:
        Windows overlap (by design), so neighboring windows share most of their
        data. If windows from the same rep end up in both train and val, the
        model has essentially "seen" the val data. Your val accuracy would look
        great but mean nothing — the model would fail on genuinely new reps.

    GroupShuffleSplit handles this: it treats each unique rep_id as a group
    and ensures groups don't leak across splits.
    """
    splitter = GroupShuffleSplit(
        n_splits=1,
        test_size=val_fraction,
        random_state=random_state
    )

    train_idx, val_idx = next(splitter.split(X, y, groups=rep_ids))

    # Report which reps ended up where
    train_reps = np.unique(rep_ids[train_idx])
    val_reps = np.unique(rep_ids[val_idx])
    print(f"Train: {len(train_reps)} reps, {len(train_idx)} windows")
    print(f"Val:   {len(val_reps)} reps, {len(val_idx)} windows")

    return X[train_idx], y[train_idx], X[val_idx], y[val_idx]


# ─── CLASS WEIGHTS ───────────────────────────────────────────────────────────

def get_class_weights(y_train):
    """
    Compute weights inversely proportional to class frequency.

    If 'idle' is 50% of the data and 'pause' is 5%, the model naturally
    optimizes for idle (since getting idle right improves overall accuracy
    the most). Class weights counteract this by making each pause mistake
    ~10x more costly than each idle mistake.
    """
    classes = np.unique(y_train)
    weights = compute_class_weight("balanced", classes=classes, y=y_train)
    weight_dict = {int(c): float(w) for c, w in zip(classes, weights)}

    print("\nClass weights:")
    for cls, w in weight_dict.items():
        print(f"  {LABEL_NAMES[cls]:>10s}: {w:.3f}")

    return weight_dict


# ─── TRAINING ────────────────────────────────────────────────────────────────

def train_model(model, X_train, y_train, X_val, y_val, class_weights, output_dir):
    """
    Train with early stopping and save the best model.

    Early stopping monitors val_loss and restores the best weights.
    This prevents overfitting: you train for many epochs but keep the
    version that performed best on held-out data.
    """
    callbacks = [
        keras.callbacks.EarlyStopping(
            monitor="val_loss",
            patience=PATIENCE,
            restore_best_weights=True,    # go back to best epoch
            verbose=1,
        ),
    ]

    history = model.fit(
        X_train, y_train,
        validation_data=(X_val, y_val),
        epochs=EPOCHS,
        batch_size=BATCH_SIZE,
        class_weight=class_weights,
        callbacks=callbacks,
        verbose=1,
    )

    return history


# ─── EVALUATION ──────────────────────────────────────────────────────────────

def evaluate_model(model, X_val, y_val, output_dir):
    """
    Generate confusion matrix and classification report.

    The confusion matrix shows you EXACTLY what the model confuses:
        - Rows = true label
        - Columns = predicted label
        - Diagonal = correct predictions
        - Off-diagonal = mistakes

    For your problem, you'll likely see some confusion at phase boundaries
    (descent↔pause, pause↔ascent). This is expected and normal since the
    transition point is inherently ambiguous.
    """
    y_pred = model.predict(X_val, verbose=0).argmax(axis=1)

    # Text report — specify all labels explicitly in case val split is missing a class
    all_labels = list(range(NUM_CLASSES))
    label_names = [LABEL_NAMES[i] for i in range(NUM_CLASSES)]
    report = classification_report(y_val, y_pred, labels=all_labels,
                                   target_names=label_names, zero_division=0)
    print("\nClassification Report:")
    print(report)

    # Confusion matrix plot
    cm = confusion_matrix(y_val, y_pred, labels=all_labels)
    fig, ax = plt.subplots(figsize=(7, 6))
    im = ax.imshow(cm, cmap="Blues")

    ax.set_xticks(range(NUM_CLASSES))
    ax.set_yticks(range(NUM_CLASSES))
    ax.set_xticklabels(label_names, rotation=45)
    ax.set_yticklabels(label_names)
    ax.set_xlabel("Predicted")
    ax.set_ylabel("True")
    ax.set_title("Confusion Matrix")

    # Annotate cells with counts
    for i in range(NUM_CLASSES):
        for j in range(NUM_CLASSES):
            color = "white" if cm[i, j] > cm.max() / 2 else "black"
            ax.text(j, i, str(cm[i, j]), ha="center", va="center", color=color,
                    fontsize=14)

    plt.colorbar(im)
    plt.tight_layout()
    plt.savefig(Path(output_dir) / "confusion_matrix.png", dpi=150)
    plt.close()
    print(f"Saved confusion matrix to {output_dir}/confusion_matrix.png")

    return report


def plot_training_history(history, output_dir):
    """
    Plot training vs validation loss and accuracy.

    What to look for:
        - Both curves decreasing together = good, model is learning
        - Val loss starts rising while train loss keeps dropping = overfitting
          (early stopping should catch this)
        - Both curves plateau at a high loss = model too small or data too noisy
    """
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))

    # Loss
    axes[0].plot(history.history["loss"], label="Train")
    axes[0].plot(history.history["val_loss"], label="Validation")
    axes[0].set_title("Loss")
    axes[0].set_xlabel("Epoch")
    axes[0].legend()
    axes[0].grid(True, alpha=0.3)

    # Accuracy
    axes[1].plot(history.history["accuracy"], label="Train")
    axes[1].plot(history.history["val_accuracy"], label="Validation")
    axes[1].set_title("Accuracy")
    axes[1].set_xlabel("Epoch")
    axes[1].legend()
    axes[1].grid(True, alpha=0.3)

    plt.tight_layout()
    plt.savefig(Path(output_dir) / "training_curves.png", dpi=150)
    plt.close()
    print(f"Saved training curves to {output_dir}/training_curves.png")


# ─── MAIN ────────────────────────────────────────────────────────────────────

def main():
    if len(sys.argv) != 2:
        print("Usage: python model.py <dataset_folder_name>")
        print("Example: python model.py 2026-04-02_13-44-05")
        sys.exit(1)

    dataset_name = sys.argv[1]

    # Paths relative to this script's location (Data Analysis/Model Training/)
    script_dir = Path(__file__).resolve().parent
    data_dir = script_dir / "processed data" / dataset_name
    output_dir = script_dir / "model output" / dataset_name

    if not data_dir.is_dir():
        print(f"Error: '{data_dir}' not found. Run preprocess.py first.")
        sys.exit(1)

    os.makedirs(output_dir, exist_ok=True)

    # 1. Load preprocessed data
    print("=" * 60)
    print("STEP 1: Loading preprocessed data")
    print("=" * 60)
    X = np.load(data_dir / "X.npy")
    y = np.load(data_dir / "y.npy")
    rep_ids = np.load(data_dir / "rep_ids.npy")

    with open(data_dir / "config.json") as f:
        config = json.load(f)

    print(f"X shape: {X.shape}")
    print(f"y shape: {y.shape}")
    print(f"Unique reps: {len(np.unique(rep_ids))}")

    window_size = X.shape[1]
    num_channels = X.shape[2]

    # 2. Split by rep
    print("\n" + "=" * 60)
    print("STEP 2: Splitting by rep (no data leakage)")
    print("=" * 60)
    X_train, y_train, X_val, y_val = split_by_rep(X, y, rep_ids)

    # 3. Compute class weights
    print("\n" + "=" * 60)
    print("STEP 3: Computing class weights for imbalance")
    print("=" * 60)
    class_weights = get_class_weights(y_train)

    # 4. Build model
    print("\n" + "=" * 60)
    print("STEP 4: Building model")
    print("=" * 60)
    model = build_model(window_size, num_channels)
    model.summary()

    # Print total parameter count (important for ISPU sizing)
    total_params = model.count_params()
    print(f"\nTotal parameters: {total_params}")
    print(f"Estimated size at float32: {total_params * 4 / 1024:.1f} KB")
    print(f"Estimated size at int8:    {total_params * 1 / 1024:.1f} KB")

    # 5. Train
    print("\n" + "=" * 60)
    print("STEP 5: Training")
    print("=" * 60)
    history = train_model(model, X_train, y_train, X_val, y_val,
                          class_weights, output_dir)

    # 6. Evaluate
    print("\n" + "=" * 60)
    print("STEP 6: Evaluation")
    print("=" * 60)
    evaluate_model(model, X_val, y_val, output_dir)
    plot_training_history(history, output_dir)

    # 7. Save model
    print("\n" + "=" * 60)
    print("STEP 7: Saving model")
    print("=" * 60)
    model_path = output_dir / "bench_cnn.keras"
    model.save(model_path)
    print(f"Saved Keras model to {model_path}")
    print(f"\nNext step: python export.py {dataset_name}")


if __name__ == "__main__":
    main()