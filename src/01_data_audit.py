import pandas as pd

# 1. Chargement avec optimisation mémoire
FILE_PATH = "data/paysim.csv"
dtypes = {
    "step": "int32",
    "type": "category",
    "amount": "float32",
    "oldbalanceOrg": "float32",
    "newbalanceOrig": "float32",
    "oldbalanceDest": "float32",
    "newbalanceDest": "float32",
    "isFraud": "int8",
    "isFlaggedFraud": "int8",
}

print("Chargement du dataset en cours...")
df = pd.read_csv(FILE_PATH, usecols=list(dtypes.keys()), dtype=dtypes)

print(f"\n--- 1. DIMENSIONS & VALEURS MANQUANTES ---")
print(f"Shape: {df.shape[0]:,} lignes x {df.shape[1]} colonnes")
print("Valeurs nulles:\n", df.isnull().sum())

print(f"\n--- 2. DÉSÉQUILIBRE DES CLASSES (TARGET: isFraud) ---")
counts = df["isFraud"].value_counts()
pct = df["isFraud"].value_counts(normalize=True) * 100
for cls in counts.index:
    print(f"Classe {cls}: {counts[cls]:,} transactions ({pct[cls]:.4f}%)")

print(f"\n--- 3. FRAUDE PAR TYPE DE TRANSACTION ---")
fraud_by_type = df.groupby("type", observed=False)["isFraud"].agg(["count", "sum"])
fraud_by_type["fraud_rate_%"] = (fraud_by_type["sum"] / fraud_by_type["count"]) * 100
print(fraud_by_type)

print(f"\n--- 4. BASELINE (ANCIEN SYSTÈME SYMBOLIQUE isFlaggedFraud) ---")
caught_by_rules = df[(df["isFraud"] == 1) & (df["isFlaggedFraud"] == 1)].shape[0]
total_frauds = counts[1]
print(f"Fraudes réelles: {total_frauds:,} | Détectées par règles: {caught_by_rules} (Recall = {caught_by_rules/total_frauds*100:.2f}%)")