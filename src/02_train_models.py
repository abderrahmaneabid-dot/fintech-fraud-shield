import os
import json
import time
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    confusion_matrix,
)

FILE_PATH = "data/paysim.csv"
MODELS_DIR = "models"
os.makedirs(MODELS_DIR, exist_ok=True)

FEATURE_COLS = [
    "type_TRANSFER",
    "hour_of_day",
    "amount",
    "oldbalanceOrg",
    "newbalanceOrig",
    "oldbalanceDest",
    "newbalanceDest",
    "errorBalanceOrig",
    "errorBalanceDest",
    "emptied_account",
    "amount_to_oldbalance_ratio",
]


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Transforme les variables brutes en variables métier explicatives."""
    data = df.copy()
    data["type_TRANSFER"] = (data["type"] == "TRANSFER").astype("int8")
    data["hour_of_day"] = (data["step"] % 24).astype("int8")
    data["errorBalanceOrig"] = (
        data["newbalanceOrig"] + data["amount"] - data["oldbalanceOrg"]
    ).astype("float32")
    data["errorBalanceDest"] = (
        data["oldbalanceDest"] + data["amount"] - data["newbalanceDest"]
    ).astype("float32")
    data["emptied_account"] = (
        (data["oldbalanceOrg"] > 0) & (data["newbalanceOrig"] == 0)
    ).astype("int8")
    data["amount_to_oldbalance_ratio"] = (
        data["amount"] / (data["oldbalanceOrg"] + 1.0)
    ).astype("float32")
    return data[FEATURE_COLS]


def evaluate_predictions(y_true, y_pred, y_proba):
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_proba)), 4),
        "confusion_matrix": {
            "tn": int(tn),
            "fp": int(fp),
            "fn": int(fn),
            "tp": int(tp),
        },
    }


def main():
    print("1. Chargement et filtrage (TRANSFER & CASH_OUT uniquement)...")
    dtypes = {
        "step": "int32",
        "type": "category",
        "amount": "float32",
        "oldbalanceOrg": "float32",
        "newbalanceOrig": "float32",
        "oldbalanceDest": "float32",
        "newbalanceDest": "float32",
        "isFraud": "int8",
    }
    df = pd.read_csv(FILE_PATH, usecols=list(dtypes.keys()), dtype=dtypes)
    df = df[df["type"].isin(["TRANSFER", "CASH_OUT"])].copy()
    print(f"Dataset filtré : {df.shape[0]:,} transactions | Fraudes : {df['isFraud'].sum():,}")

    print("2. Feature Engineering & Split stratifié (70% Train / 30% Test)...")
    X = engineer_features(df)
    y = df["isFraud"].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.30, random_state=42, stratify=y
    )

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # Sous-échantillon stratifié de 300k lignes pour accélérer l'entraînement du MLP sur CPU
    X_mlp, _, y_mlp, _ = train_test_split(
        X_train_scaled, y_train, train_size=300_000, random_state=42, stratify=y_train
    )

    models = {
        "Logistic Regression": (
            LogisticRegression(class_weight="balanced", max_iter=500, random_state=42),
            X_train_scaled,
            y_train,
            X_test_scaled,
        ),
        "Decision Tree": (
            DecisionTreeClassifier(max_depth=10, class_weight="balanced", random_state=42),
            X_train,
            y_train,
            X_test,
        ),
        "Random Forest": (
            RandomForestClassifier(
                n_estimators=80,
                max_depth=12,
                class_weight="balanced",
                n_jobs=-1,
                random_state=42,
            ),
            X_train,
            y_train,
            X_test,
        ),
        "MLP Neural Network": (
            MLPClassifier(
                hidden_layer_sizes=(32, 16),
                max_iter=30,
                early_stopping=True,
                random_state=42,
            ),
            X_mlp,
            y_mlp,
            X_test_scaled,
        ),
    }

    benchmark_results = {}
    trained_objects = {}

    print("\n3. Entraînement et évaluation sur X_test (831,123 transactions)...")
    for name, (clf, X_tr, y_tr, X_te) in models.items():
        t0 = time.time()
        clf.fit(X_tr, y_tr)
        train_time = round(time.time() - t0, 2)

        y_proba = clf.predict_proba(X_te)[:, 1]
        y_pred = (y_proba >= 0.5).astype(int)

        metrics = evaluate_predictions(y_test, y_pred, y_proba)
        metrics["train_time_sec"] = train_time
        benchmark_results[name] = metrics
        trained_objects[name] = clf

        print(
            f"[{name}] Precision: {metrics['precision']:.4f} | "
            f"Recall: {metrics['recall']:.4f} | F1: {metrics['f1_score']:.4f} | "
            f"PR-AUC: {metrics['pr_auc']:.4f} ({train_time}s)"
        )

    # Courbe Precision-Recall selon le seuil (Threshold Tuning) pour Random Forest
    rf_model = trained_objects["Random Forest"]
    rf_probas = rf_model.predict_proba(X_test)[:, 1]
    threshold_curve = []
    for th in np.round(np.arange(0.10, 0.95, 0.05), 2):
        preds_th = (rf_probas >= th).astype(int)
        m_th = evaluate_predictions(y_test, preds_th, rf_probas)
        threshold_curve.append(
            {
                "threshold": float(th),
                "precision": m_th["precision"],
                "recall": m_th["recall"],
                "f1_score": m_th["f1_score"],
                "fp": m_th["confusion_matrix"]["fp"],
                "fn": m_th["confusion_matrix"]["fn"],
            }
        )

    # Importance des variables (Random Forest)
    feature_importances = [
        {"feature": col, "importance": round(float(imp), 4)}
        for col, imp in sorted(
            zip(FEATURE_COLS, rf_model.feature_importances_),
            key=lambda x: x[1],
            reverse=True,
        )
    ]

    # Sauvegarde des artefacts
    joblib.dump(rf_model, os.path.join(MODELS_DIR, "random_forest.joblib"))
    joblib.dump(trained_objects["Logistic Regression"], os.path.join(MODELS_DIR, "logistic_regression.joblib"))
    joblib.dump(scaler, os.path.join(MODELS_DIR, "scaler.joblib"))

    report = {
        "dataset_summary": {
            "total_raw_rows": 6362620,
            "filtered_rows": int(df.shape[0]),
            "total_frauds": int(df["isFraud"].sum()),
            "symbolic_baseline_recall": 0.0019,
        },
        "models": benchmark_results,
        "threshold_curve": threshold_curve,
        "feature_importances": feature_importances,
    }

    with open(os.path.join(MODELS_DIR, "benchmark_metrics.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("\nArtefacts sauvegardés dans le dossier 'models/'.")


if __name__ == "__main__":
    main()