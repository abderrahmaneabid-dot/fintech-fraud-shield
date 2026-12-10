import os
import json
import joblib
import pandas as pd
from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="FinTech Fraud Shield API",
    description="API de détection de fraude financière en temps réel (Random Forest & Logistic Regression)",
    version="1.0.0",
)

# Autoriser le frontend React (Vite) à communiquer avec l'API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODELS_DIR = "models"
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

# Chargement des artefacts entraînés
try:
    rf_model = joblib.load(os.path.join(MODELS_DIR, "random_forest.joblib"))
    lr_model = joblib.load(os.path.join(MODELS_DIR, "logistic_regression.joblib"))
    scaler = joblib.load(os.path.join(MODELS_DIR, "scaler.joblib"))
    with open(os.path.join(MODELS_DIR, "benchmark_metrics.json"), "r", encoding="utf-8") as f:
        benchmark_data = json.load(f)
except Exception as e:
    raise RuntimeError(f"Erreur lors du chargement des modèles : {e}")


class TransactionRequest(BaseModel):
    step: int = Field(default=14, ge=1, description="Heure cumulée de la simulation (1 step = 1h)")
    type: Literal["TRANSFER", "CASH_OUT", "PAYMENT", "CASH_IN", "DEBIT"] = "TRANSFER"
    amount: float = Field(gt=0, example=250000.0)
    oldbalanceOrg: float = Field(ge=0, example=250000.0)
    newbalanceOrig: float = Field(ge=0, example=0.0)
    oldbalanceDest: float = Field(ge=0, example=0.0)
    newbalanceDest: float = Field(ge=0, example=0.0)
    threshold: float = Field(default=0.50, ge=0.05, le=0.95)
    model_name: Literal["random_forest", "logistic_regression"] = "random_forest"


def build_features(tx: TransactionRequest) -> pd.DataFrame:
    type_transfer = 1 if tx.type == "TRANSFER" else 0
    hour_of_day = tx.step % 24
    error_balance_orig = tx.newbalanceOrig + tx.amount - tx.oldbalanceOrg
    error_balance_dest = tx.oldbalanceDest + tx.amount - tx.newbalanceDest
    emptied_account = 1 if (tx.oldbalanceOrg > 0 and tx.newbalanceOrig == 0) else 0
    amount_ratio = tx.amount / (tx.oldbalanceOrg + 1.0)

    row = {
        "type_TRANSFER": type_transfer,
        "hour_of_day": hour_of_day,
        "amount": tx.amount,
        "oldbalanceOrg": tx.oldbalanceOrg,
        "newbalanceOrig": tx.newbalanceOrig,
        "oldbalanceDest": tx.oldbalanceDest,
        "newbalanceDest": tx.newbalanceDest,
        "errorBalanceOrig": error_balance_orig,
        "errorBalanceDest": error_balance_dest,
        "emptied_account": emptied_account,
        "amount_to_oldbalance_ratio": amount_ratio,
    }
    return pd.DataFrame([row])[FEATURE_COLS]


def extract_risk_factors(tx: TransactionRequest, features_df: pd.DataFrame) -> list[str]:
    reasons = []
    if tx.type in ["PAYMENT", "CASH_IN", "DEBIT"]:
        reasons.append(f"Type '{tx.type}' : 0% de fraude historique observée sur ce canal.")
    if tx.type in ["TRANSFER", "CASH_OUT"]:
        reasons.append(f"Canal à risque élevé ({tx.type}) : 100% des fraudes PaySim ciblent TRANSFER/CASH_OUT.")
    if int(features_df["emptied_account"].iloc[0]) == 1:
        reasons.append("Compte émetteur intégralement vidé (oldbalanceOrg > 0 → newbalanceOrig = 0).")
    if abs(float(features_df["errorBalanceDest"].iloc[0])) > 1.0 and tx.amount > 0:
        reasons.append("Anomalie comptable destinataire : le solde cible n'a pas été crédité du montant attendu.")
    if tx.amount >= 200000:
        reasons.append("Montant élevé (≥ 200 000) dépassant le seuil de vigilance réglementaire.")
    if not reasons:
        reasons.append("Cohérence comptable normale entre les soldes avant et après transaction.")
    return reasons


@app.get("/")
def health_check():
    return {"status": "online", "service": "FinTech Fraud Shield API"}


@app.get("/api/v1/metrics")
def get_benchmark_metrics():
    return benchmark_data


@app.post("/api/v1/predict")
def predict_transaction(tx: TransactionRequest):
    try:
        X_input = build_features(tx)

        if tx.model_name == "logistic_regression":
            X_scaled = scaler.transform(X_input)
            fraud_prob = float(lr_model.predict_proba(X_scaled)[0][1])
        else:
            # Random Forest a été entraîné sur les variables non standardisées
            fraud_prob = float(rf_model.predict_proba(X_input)[0][1])

        is_fraud = fraud_prob >= tx.threshold
        risk_level = (
            "CRITICAL" if fraud_prob >= 0.80
            else "HIGH" if fraud_prob >= tx.threshold
            else "MEDIUM" if fraud_prob >= 0.25
            else "LOW"
        )

        return {
            "decision": "BLOCK" if is_fraud else "APPROVE",
            "is_fraud": is_fraud,
            "fraud_probability": round(fraud_prob, 4),
            "fraud_percentage": round(fraud_prob * 100, 2),
            "threshold_used": tx.threshold,
            "model_used": tx.model_name,
            "risk_level": risk_level,
            "risk_factors": extract_risk_factors(tx, X_input),
            "engineered_features": {
                "hour_of_day": int(X_input["hour_of_day"].iloc[0]),
                "errorBalanceOrig": round(float(X_input["errorBalanceOrig"].iloc[0]), 2),
                "errorBalanceDest": round(float(X_input["errorBalanceDest"].iloc[0]), 2),
                "emptied_account": bool(X_input["emptied_account"].iloc[0]),
            },
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))