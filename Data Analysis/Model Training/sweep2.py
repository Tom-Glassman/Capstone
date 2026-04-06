"""
sweep2.py — Focused second sweep based on round 1 results.

Round 1 findings:
  - batch_size=128 won (lowest gap, highest val)
  - dropout 0.15-0.25 sweet spot
  - wide kernels (k=7/5/3) competitive
  - lr=5e-4 consistently best
  - Option E (824 params) right capacity

This sweep mixes and matches the best traits.

Usage:
    python sweep2.py combined
"""

import os
import sys
import json
import numpy as np
import matplotlib.pyplot as plt
from pathlib import Path

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

from sklearn.model_selection import GroupShuffleSplit
from sklearn.utils.class_weight import compute_class_weight
from sklearn.metrics import confusion_matrix, classification_report


LABEL_NAMES = {0: "idle", 1: "descent", 2: "pause", 3: "ascent"}
NUM_CLASSES = 4

SWEEP_CONFIGS = [
    # --- Best from round 1 + tweaks ---
    {
        "name": "bs128_lr5e-4_drop15",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },
    {
        "name": "bs128_lr5e-4_drop10",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.10,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },
    {
        "name": "bs128_lr5e-4_drop20",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.20,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },
    {
        "name": "bs128_lr8e-4_drop15",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.15,
        "lr": 8e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },
    {
        "name": "bs128_lr8e-4_drop20",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.20,
        "lr": 8e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },

    # --- Larger batch ---
    {
        "name": "bs256_lr5e-4_drop15",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 256,
        "val_fraction": 0.2,
    },
    {
        "name": "bs256_lr1e-3_drop15",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.15,
        "lr": 1e-3,
        "batch_size": 256,
        "val_fraction": 0.2,
    },

    # --- Wide kernels + best hyperparams ---
    {
        "name": "k753_bs128_lr5e-4_drop15",
        "filters": [16, 8, 4],
        "kernels": [7, 5, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },
    {
        "name": "k753_bs128_lr5e-4_drop20",
        "filters": [16, 8, 4],
        "kernels": [7, 5, 3],
        "dropout": 0.20,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },
    {
        "name": "k753_bs128_lr8e-4_drop15",
        "filters": [16, 8, 4],
        "kernels": [7, 5, 3],
        "dropout": 0.15,
        "lr": 8e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
    },

    # --- More training data (smaller val split) + best params ---
    {
        "name": "bs128_lr5e-4_drop15_val10",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.10,
    },
    {
        "name": "k753_bs128_lr5e-4_drop15_val10",
        "filters": [16, 8, 4],
        "kernels": [7, 5, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.10,
    },

    # --- Random seed variations of the top configs to check stability ---
    {
        "name": "bs128_lr5e-4_drop15_seed7",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
        "seed": 7,
    },
    {
        "name": "bs128_lr5e-4_drop15_seed123",
        "filters": [16, 8, 4],
        "kernels": [5, 3, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
        "seed": 123,
    },
    {
        "name": "k753_bs128_lr5e-4_drop15_seed7",
        "filters": [16, 8, 4],
        "kernels": [7, 5, 3],
        "dropout": 0.15,
        "lr": 5e-4,
        "batch_size": 128,
        "val_fraction": 0.2,
        "seed": 7,
    },
]


def build_model(window_size, num_channels, config):
    model_layers = []
    for i, (filters, kernel) in enumerate(zip(config["filters"], config["kernels"])):
        kwargs = {
            "filters": filters,
            "kernel_size": kernel,
            "activation": "relu",
            "padding": "same",
            "name": f"conv{i+1}",
        }
        if i == 0:
            kwargs["input_shape"] = (window_size, num_channels)
        model_layers.append(layers.Conv1D(**kwargs))
        model_layers.append(layers.BatchNormalization(name=f"bn{i+1}"))
        model_layers.append(layers.Dropout(config["dropout"], name=f"drop{i+1}"))

    model_layers.append(layers.GlobalAveragePooling1D(name="gap"))
    model_layers.append(layers.Dense(NUM_CLASSES, activation="softmax", name="output"))

    model = keras.Sequential(model_layers)
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=config["lr"]),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def split_by_rep(X, y, rep_ids, val_fraction, random_state=42):
    splitter = GroupShuffleSplit(n_splits=1, test_size=val_fraction, random_state=random_state)
    train_idx, val_idx = next(splitter.split(X, y, groups=rep_ids))
    return X[train_idx], y[train_idx], X[val_idx], y[val_idx]


def get_class_weights(y_train):
    classes = np.unique(y_train)
    weights = compute_class_weight("balanced", classes=classes, y=y_train)
    return {int(c): float(w) for c, w in zip(classes, weights)}


def save_confusion_matrix(model, X_val, y_val, output_dir):
    y_pred = model.predict(X_val, verbose=0).argmax(axis=1)
    all_labels = list(range(NUM_CLASSES))
    label_names = [LABEL_NAMES[i] for i in range(NUM_CLASSES)]

    report = classification_report(y_val, y_pred, labels=all_labels,
                                   target_names=label_names, zero_division=0)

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
    for i in range(NUM_CLASSES):
        for j in range(NUM_CLASSES):
            color = "white" if cm[i, j] > cm.max() / 2 else "black"
            ax.text(j, i, str(cm[i, j]), ha="center", va="center", color=color, fontsize=14)
    plt.colorbar(im)
    plt.tight_layout()
    plt.savefig(Path(output_dir) / "confusion_matrix.png", dpi=150)
    plt.close()
    return report


def save_training_curves(history, output_dir):
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))
    axes[0].plot(history.history["loss"], label="Train")
    axes[0].plot(history.history["val_loss"], label="Validation")
    axes[0].set_title("Loss")
    axes[0].set_xlabel("Epoch")
    axes[0].legend()
    axes[0].grid(True, alpha=0.3)
    axes[1].plot(history.history["accuracy"], label="Train")
    axes[1].plot(history.history["val_accuracy"], label="Validation")
    axes[1].set_title("Accuracy")
    axes[1].set_xlabel("Epoch")
    axes[1].legend()
    axes[1].grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(Path(output_dir) / "training_curves.png", dpi=150)
    plt.close()


def main():
    if len(sys.argv) != 2:
        print("Usage: python sweep2.py <dataset_folder_name>")
        sys.exit(1)

    dataset_name = sys.argv[1]
    script_dir = Path(__file__).resolve().parent
    data_dir = script_dir / "processed data" / dataset_name
    sweep_dir = script_dir / "model output" / dataset_name / "sweep2"

    if not data_dir.is_dir():
        print(f"Error: '{data_dir}' not found. Run preprocess.py first.")
        sys.exit(1)

    print("Loading preprocessed data...")
    X = np.load(data_dir / "X.npy")
    y = np.load(data_dir / "y.npy")
    rep_ids = np.load(data_dir / "rep_ids.npy")
    print(f"X: {X.shape}, y: {y.shape}, reps: {len(np.unique(rep_ids))}")

    window_size = X.shape[1]
    num_channels = X.shape[2]

    results = []

    for i, config in enumerate(SWEEP_CONFIGS):
        name = config["name"]
        run_dir = sweep_dir / name
        os.makedirs(run_dir, exist_ok=True)

        seed = config.get("seed", 42)

        print(f"\n{'='*60}")
        print(f"RUN {i+1}/{len(SWEEP_CONFIGS)}: {name}")
        print(f"{'='*60}")
        print(f"  filters={config['filters']}, kernels={config['kernels']}")
        print(f"  dropout={config['dropout']}, lr={config['lr']}, bs={config['batch_size']}")
        print(f"  val_fraction={config['val_fraction']}, seed={seed}")

        X_train, y_train, X_val, y_val = split_by_rep(
            X, y, rep_ids, val_fraction=config["val_fraction"], random_state=seed
        )
        class_weights = get_class_weights(y_train)

        model = build_model(window_size, num_channels, config)
        trainable_params = sum(
            tf.keras.backend.count_params(w) for w in model.trainable_weights
        )
        print(f"  params: {int(trainable_params)} trainable")

        callbacks = [
            keras.callbacks.EarlyStopping(
                monitor="val_loss",
                patience=30,
                restore_best_weights=True,
                verbose=0,
            ),
        ]
        history = model.fit(
            X_train, y_train,
            validation_data=(X_val, y_val),
            epochs=250,
            batch_size=config["batch_size"],
            class_weight=class_weights,
            callbacks=callbacks,
            verbose=0,
        )

        val_loss, val_acc = model.evaluate(X_val, y_val, verbose=0)
        train_loss, train_acc = model.evaluate(X_train, y_train, verbose=0)

        best_epoch = len(history.history["val_loss"])

        report = save_confusion_matrix(model, X_val, y_val, run_dir)
        save_training_curves(history, run_dir)
        model.save(run_dir / "bench_cnn.keras")

        run_result = {
            "name": name,
            "config": {k: v for k, v in config.items() if k != "name"},
            "trainable_params": int(trainable_params),
            "train_acc": float(train_acc),
            "val_acc": float(val_acc),
            "train_loss": float(train_loss),
            "val_loss": float(val_loss),
            "epochs_trained": best_epoch,
            "overfit_gap": float(train_acc - val_acc),
        }
        results.append(run_result)

        with open(run_dir / "results.json", "w") as f:
            json.dump(run_result, f, indent=2)

        print(f"  → train={train_acc:.3f}, val={val_acc:.3f}, "
              f"gap={train_acc-val_acc:.3f}, epochs={best_epoch}")

    print(f"\n{'='*90}")
    print("SWEEP 2 RESULTS (sorted by val_acc)")
    print(f"{'='*90}")
    print(f"{'Rank':<5} {'Name':<45} {'Params':<8} {'Train':<8} {'Val':<8} {'Gap':<8} {'Epochs':<8}")
    print("-" * 90)

    results.sort(key=lambda r: r["val_acc"], reverse=True)
    for rank, r in enumerate(results, 1):
        print(f"{rank:<5} {r['name']:<45} {r['trainable_params']:<8} "
              f"{r['train_acc']:<8.3f} {r['val_acc']:<8.3f} {r['overfit_gap']:<8.3f} "
              f"{r['epochs_trained']:<8}")

    with open(sweep_dir / "summary.json", "w") as f:
        json.dump(results, f, indent=2)

    print(f"\nAll results saved to {sweep_dir}/")
    print(f"Best: {results[0]['name']} (val_acc={results[0]['val_acc']:.3f})")


if __name__ == "__main__":
    main()
