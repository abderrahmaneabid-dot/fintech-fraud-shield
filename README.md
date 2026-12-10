# FinTech Fraud Shield — Real-Time Mobile Money Anomaly Detection

Système Full-Stack de détection de fraude financière en temps réel entraîné sur **6,36 millions de transactions Mobile Money (PaySim)**, combinant un pipeline **Machine Learning (Scikit-Learn)**, une API **FastAPI** et un tableau de bord interactif **React + TailwindCSS**.

![Simulator Preview](docs/simulator.png)

---

## Problématique & Méthodologie

Les transactions financières souffrent d'un **déséquilibre de classes extrême** : sur **6 362 620 transactions**, seules **8 213 (0,1291 %)** sont frauduleuses. Dans ce contexte, l'**Accuracy** est trompeuse (un modèle naïf prédisant toujours `0` obtient 99,87 % d'Accuracy tout en ratant 100 % des fraudes).

### Découvertes Clés (Data Audit & EDA)

1. **Isolation du périmètre à risque :** 100 % des fraudes se produisent exclusivement sur les opérations **`TRANSFER`** et **`CASH_OUT`** (0 fraude sur `PAYMENT`, `CASH_IN` et `DEBIT`). Le filtrage sur ces deux canaux réduit le dataset à **2 770 409 lignes** sans perte de signal.
2. **Limites de l'IA Symbolique :** L'ancien système basé sur des règles fixes (`isFlaggedFraud`) ne détecte que **16 fraudes sur 8 213** (**Recall = 0,19 %**).
3. **Feature Engineering Métier :** Création de variables d'incohérence comptable (`errorBalanceOrig`, `errorBalanceDest`), détection de vidage intégral de compte (`emptied_account`), ratio montant/solde et extraction cyclique de l'heure (`hour_of_day`).

---

## Benchmark des Modèles (Test Set : 831 123 transactions)

Découpage stratifié **70 % Train / 30 % Test** (`stratify=y`) et standardisation via `StandardScaler` ajusté uniquement sur l'ensemble d'entraînement :

| Algorithme                         |  Precision  |   Recall    |  F1-Score   |   PR-AUC   |  Temps  |
| :--------------------------------- | :---------: | :---------: | :---------: | :--------: | :-----: |
| **Baseline Symbolique (Règles)**   |      —      |   0,19 %    |      —      |     —      |    —    |
| **Logistic Regression (Sigmoïde)** |   6,60 %    |   97,04 %   |   12,36 %   |   0,5983   | 10.47s  |
| **MLP Neural Network**             |   98,29 %   |   74,68 %   |   84,87 %   |   0,9203   | 29.02s  |
| **Decision Tree**                  |   86,78 %   |   99,59 %   |   92,74 %   |   0,9950   | 29.59s  |
| **Random Forest (Champion)**       | **99,96 %** | **99,59 %** | **99,78 %** | **0,9972** | 136.68s |

![Benchmark Preview](docs/benchmark.png)

---

## Architecture du Projet

````text
fintech-fraud-shield/
├── api/
│   └── main.py                 # Microservice REST FastAPI (/predict, /metrics)
├── docs/                       # Captures d'écran du Dashboard
├── frontend/                   # Application React + Vite + TailwindCSS
├── models/                     # Modèles sérialisés (.joblib) & métriques JSON
├── src/
│   ├── 01_data_audit.py        # Audit qualité, déséquilibre & baseline symbolique
│   └── 02_train_models.py      # Feature Engineering, Benchmark & Threshold Tuning
├── requirements.txt
└── README.md


 Installation & Démarrage
1. Entraîner les modèles (Optionnel — artefacts déjà générés dans models/)
Placez le fichier Kaggle PS_20174392719_1491204439457_log.csv sous data/paysim.csv, puis :

Bash
pip install -r requirements.txt
python src/01_data_audit.py
python src/02_train_models.py
2. Lancer l'API Backend (FastAPI)
Bash
python -m uvicorn api.main:app --reload --port 8000
Documentation interactive Swagger disponible sur http://127.0.0.1:8000/docs.

3. Lancer l'Interface Web (React + TailwindCSS)
Bash
cd frontend
npm install
npm run dev
Accédez au tableau de bord sur http://localhost:5173.


---

### 4. Push l-GitHub
Créer repository jdid f GitHub smito **`fintech-fraud-shield`**, o lansi had les commandes f terminal mn l-racine dyal l-projet:

```bash
git init
git add .
git commit -m "feat: full-stack real-time fraud detection system (ML + FastAPI + React)"
git branch -M main
git remote add origin https://github.com/abderrahmaneabid-dot/fintech-fraud-shield.git
git push -u origin main
````
