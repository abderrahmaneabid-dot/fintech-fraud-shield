import { useState, useEffect } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Activity,
  Sliders,
  BarChart3,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Zap,
  ArrowRightLeft,
} from "lucide-react";

const API_BASE = "http://127.0.0.1:8000";

const PRESETS = [
  {
    name: "Fraude : Vidage de Compte",
    badge: "Risque Critique",
    color: "red",
    data: {
      step: 3,
      type: "TRANSFER",
      amount: 350000,
      oldbalanceOrg: 350000,
      newbalanceOrig: 0,
      oldbalanceDest: 0,
      newbalanceDest: 0,
    },
  },
  {
    name: "Transaction Légitime",
    badge: "Normal",
    color: "emerald",
    data: {
      step: 14,
      type: "CASH_OUT",
      amount: 1200,
      oldbalanceOrg: 15000,
      newbalanceOrig: 13800,
      oldbalanceDest: 5000,
      newbalanceDest: 6200,
    },
  },
  {
    name: "Cas Limite (Test Seuil)",
    badge: "Zone Grise",
    color: "amber",
    data: {
      step: 22,
      type: "TRANSFER",
      amount: 95000,
      oldbalanceOrg: 120000,
      newbalanceOrig: 25000,
      oldbalanceDest: 10000,
      newbalanceDest: 10000,
    },
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("simulator");
  const [metrics, setMetrics] = useState(null);
  const [apiError, setApiError] = useState(null);

  const [form, setForm] = useState(PRESETS[0].data);
  const [threshold, setThreshold] = useState(0.5);
  const [modelName, setModelName] = useState("random_forest");
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);

  // Charger les métriques du benchmark au démarrage
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/metrics`)
      .then((res) => {
        if (!res.ok) throw new Error("API inaccessible");
        return res.json();
      })
      .then((data) => {
        setMetrics(data);
        setApiError(null);
      })
      .catch(() =>
        setApiError(
          "Impossible de joindre FastAPI sur http://127.0.0.1:8000. Vérifie que uvicorn tourne.",
        ),
      );
  }, []);

  // Lancer une prédiction
  const analyzeTransaction = async (
    txData = form,
    th = threshold,
    mdl = modelName,
  ) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...txData,
          step: Number(txData.step),
          amount: Number(txData.amount),
          oldbalanceOrg: Number(txData.oldbalanceOrg),
          newbalanceOrig: Number(txData.newbalanceOrig),
          oldbalanceDest: Number(txData.oldbalanceDest),
          newbalanceDest: Number(txData.newbalanceDest),
          threshold: Number(th),
          model_name: mdl,
        }),
      });
      const result = await res.json();
      setPrediction(result);
    } catch {
      setApiError("Erreur lors de l'appel à /api/v1/predict");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    analyzeTransaction();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePreset = (presetData) => {
    setForm(presetData);
    analyzeTransaction(presetData, threshold, modelName);
  };

  const handleThresholdChange = (newTh) => {
    setThreshold(newTh);
    analyzeTransaction(form, newTh, modelName);
  };

  const handleModelChange = (newModel) => {
    setModelName(newModel);
    analyzeTransaction(form, threshold, newModel);
  };

  // Trouver les métriques exactes correspondant au seuil actuel
  const currentThresholdStats = metrics?.threshold_curve?.reduce(
    (prev, curr) =>
      Math.abs(curr.threshold - threshold) <
      Math.abs(prev.threshold - threshold)
        ? curr
        : prev,
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600/20 border border-indigo-500/40 rounded-xl">
              <ShieldAlert className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                FinTech Fraud Shield
              </h1>
              <p className="text-xs text-slate-400">
                Real-Time Mobile Money Anomaly Detection • PaySim 6.36M Logs
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex bg-slate-800/80 p-1 rounded-xl border border-slate-700">
            <button
              onClick={() => setActiveTab("simulator")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                activeTab === "simulator"
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Zap className="w-4 h-4" />
              Simulateur Temps Réel
            </button>
            <button
              onClick={() => setActiveTab("benchmark")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                activeTab === "benchmark"
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Benchmark & Cours ML
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {apiError && (
          <div className="bg-red-950/60 border border-red-500/50 text-red-200 px-4 py-3 rounded-xl flex items-center gap-3 text-sm">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <p className="text-xs text-slate-400 uppercase">Dataset Brut</p>
            <p className="text-2xl font-bold text-white mt-1">6,362,620</p>
            <p className="text-xs text-slate-500 mt-1">
              0.13% fraude (Déséquilibré)
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <p className="text-xs text-slate-400 uppercase">
              Baseline Symbolique
            </p>
            <p className="text-2xl font-bold text-amber-400 mt-1">0.19%</p>
            <p className="text-xs text-slate-500 mt-1">
              Recall des règles fixes (16/8213)
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <p className="text-xs text-slate-400 uppercase">
              Random Forest Recall
            </p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">99.59%</p>
            <p className="text-xs text-slate-500 mt-1">
              Fraudes détectées sur Test Set
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <p className="text-xs text-slate-400 uppercase">
              Random Forest Precision
            </p>
            <p className="text-2xl font-bold text-indigo-400 mt-1">99.96%</p>
            <p className="text-xs text-slate-500 mt-1">
              Quasi-zéro faux positifs
            </p>
          </div>
        </div>

        {activeTab === "simulator" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Form & Threshold Controls */}
            <div className="lg:col-span-7 space-y-6">
              {/* Presets */}
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Scénarios de Test Rapides
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => handlePreset(p.data)}
                      className="text-left p-3 rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 transition"
                    >
                      <span
                        className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full mb-1.5 ${
                          p.color === "red"
                            ? "bg-red-500/20 text-red-300"
                            : p.color === "emerald"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {p.badge}
                      </span>
                      <p className="text-sm font-medium text-white">{p.name}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Transaction Parameters */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  analyzeTransaction();
                }}
                className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <ArrowRightLeft className="w-4 h-4 text-indigo-400" />
                    Paramètres de la Transaction
                  </h2>
                  <select
                    value={modelName}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-xs rounded-lg px-3 py-1.5 text-slate-200"
                  >
                    <option value="random_forest">
                      Modèle : Random Forest (Champion)
                    </option>
                    <option value="logistic_regression">
                      Modèle : Logistic Regression (Sigmoïde)
                    </option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Type d&apos;opération
                    </label>
                    <select
                      value={form.type}
                      onChange={(e) =>
                        setForm({ ...form, type: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="TRANSFER">TRANSFER (Risqué)</option>
                      <option value="CASH_OUT">CASH_OUT (Risqué)</option>
                      <option value="PAYMENT">PAYMENT (Sûr)</option>
                      <option value="CASH_IN">CASH_IN (Sûr)</option>
                      <option value="DEBIT">DEBIT (Sûr)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Montant (MAD)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.amount}
                      onChange={(e) =>
                        setForm({ ...form, amount: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Heure (Step 1-744)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={form.step}
                      onChange={(e) =>
                        setForm({ ...form, step: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Solde Émetteur AVANT (oldbalanceOrg)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.oldbalanceOrg}
                      onChange={(e) =>
                        setForm({ ...form, oldbalanceOrg: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Solde Émetteur APRÈS (newbalanceOrig)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.newbalanceOrig}
                      onChange={(e) =>
                        setForm({ ...form, newbalanceOrig: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Solde Destinataire AVANT (oldbalanceDest)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.oldbalanceDest}
                      onChange={(e) =>
                        setForm({ ...form, oldbalanceDest: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Solde Destinataire APRÈS (newbalanceDest)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.newbalanceDest}
                      onChange={(e) =>
                        setForm({ ...form, newbalanceDest: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                      required
                    />
                  </div>
                </div>

                {/* Threshold Tuning Slider */}
                <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                      <Sliders className="w-4 h-4 text-indigo-400" />
                      Seuil de Décision (Threshold)
                    </span>
                    <span className="text-sm font-bold text-indigo-400">
                      {(threshold * 100).toFixed(0)}% ({threshold.toFixed(2)})
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.90"
                    step="0.05"
                    value={threshold}
                    onChange={(e) =>
                      handleThresholdChange(parseFloat(e.target.value))
                    }
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                  {currentThresholdStats && (
                    <div className="flex flex-wrap justify-between text-xs text-slate-400 pt-1">
                      <span>
                        Precision:{" "}
                        <strong className="text-slate-200">
                          {(currentThresholdStats.precision * 100).toFixed(2)}%
                        </strong>{" "}
                        (FP: {currentThresholdStats.fp})
                      </span>
                      <span>
                        Recall:{" "}
                        <strong className="text-slate-200">
                          {(currentThresholdStats.recall * 100).toFixed(2)}%
                        </strong>{" "}
                        (FN: {currentThresholdStats.fn})
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-xl transition cursor-pointer"
                >
                  {loading ? "Analyse en cours..." : "Analyser la Transaction"}
                </button>
              </form>
            </div>

            {/* Right Column: Live Inference Result */}
            <div className="lg:col-span-5 space-y-6">
              {prediction && (
                <div
                  className={`border rounded-2xl p-6 space-y-5 transition ${
                    prediction.is_fraud
                      ? "bg-red-950/30 border-red-500/40"
                      : "bg-emerald-950/20 border-emerald-500/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {prediction.is_fraud ? (
                        <ShieldAlert className="w-10 h-10 text-red-400" />
                      ) : (
                        <ShieldCheck className="w-10 h-10 text-emerald-400" />
                      )}
                      <div>
                        <p className="text-xs uppercase tracking-wider text-slate-400">
                          Décision Moteur IA
                        </p>
                        <h3
                          className={`text-2xl font-extrabold ${
                            prediction.is_fraud
                              ? "text-red-400"
                              : "text-emerald-400"
                          }`}
                        >
                          {prediction.decision === "BLOCK"
                            ? "BLOQUER (FRAUDE)"
                            : "APPROUVER (LÉGITIME)"}
                        </h3>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-900 border border-slate-700">
                      Risque : {prediction.risk_level}
                    </span>
                  </div>

                  {/* Probability Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-300">
                        Probabilité estimée P(Fraude)
                      </span>
                      <span className="font-bold text-white">
                        {prediction.fraud_percentage}%
                      </span>
                    </div>
                    <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          prediction.is_fraud ? "bg-red-500" : "bg-emerald-500"
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(3, prediction.fraud_percentage),
                          )}%`,
                        }}
                      />
                    </div>
                    <p className="text-xs text-slate-400">
                      Seuil actif :{" "}
                      {(prediction.threshold_used * 100).toFixed(0)}% •
                      Algorithme :{" "}
                      {prediction.model_used === "random_forest"
                        ? "Random Forest"
                        : "Logistic Regression (Sigmoïde)"}
                    </p>
                  </div>

                  {/* Engineered Features */}
                  <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-2">
                    <p className="text-xs font-semibold uppercase text-slate-400 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                      Variables Calculées (Feature Engineering)
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-slate-950 p-2.5 rounded-lg">
                        <span className="text-slate-400 block">
                          Erreur Solde Émetteur
                        </span>
                        <span className="font-mono font-semibold text-slate-100">
                          {prediction.engineered_features.errorBalanceOrig}
                        </span>
                      </div>
                      <div className="bg-slate-950 p-2.5 rounded-lg">
                        <span className="text-slate-400 block">
                          Erreur Solde Dest.
                        </span>
                        <span className="font-mono font-semibold text-slate-100">
                          {prediction.engineered_features.errorBalanceDest}
                        </span>
                      </div>
                      <div className="bg-slate-950 p-2.5 rounded-lg">
                        <span className="text-slate-400 block">
                          Compte Vidé ?
                        </span>
                        <span className="font-mono font-semibold text-slate-100">
                          {prediction.engineered_features.emptied_account
                            ? "OUI (1)"
                            : "NON (0)"}
                        </span>
                      </div>
                      <div className="bg-slate-950 p-2.5 rounded-lg">
                        <span className="text-slate-400 block">
                          Heure du jour
                        </span>
                        <span className="font-mono font-semibold text-slate-100">
                          {prediction.engineered_features.hour_of_day}h00
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Risk Factors */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase text-slate-400">
                      Explication de la Décision
                    </p>
                    <ul className="space-y-2">
                      {prediction.risk_factors.map((reason, idx) => (
                        <li
                          key={idx}
                          className="text-xs bg-slate-900/80 border border-slate-800 p-2.5 rounded-lg flex items-start gap-2 text-slate-200"
                        >
                          <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Benchmark & Course Analytics Tab */
          <div className="space-y-6">
            {/* Models Comparison Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 overflow-x-auto">
              <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
                <Activity className="w-5 h-5 text-indigo-400" />
                Benchmark des Modèles (Test Set : 831,123 transactions)
              </h2>
              <p className="text-xs text-slate-400 mb-4">
                Comparaison des algorithmes étudiés en cours sur données
                fortement déséquilibrées
              </p>

              {metrics && (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase">
                      <th className="py-3 px-3">Algorithme</th>
                      <th className="py-3 px-3">Precision</th>
                      <th className="py-3 px-3">Recall</th>
                      <th className="py-3 px-3">F1-Score</th>
                      <th className="py-3 px-3">PR-AUC</th>
                      <th className="py-3 px-3">Matrice (TP / FP / FN)</th>
                      <th className="py-3 px-3">Temps</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {Object.entries(metrics.models).map(([name, m]) => (
                      <tr key={name} className="hover:bg-slate-800/40">
                        <td className="py-3 px-3 font-semibold text-white">
                          {name}
                        </td>
                        <td className="py-3 px-3 text-indigo-300 font-mono">
                          {(m.precision * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-emerald-300 font-mono">
                          {(m.recall * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 font-bold text-white font-mono">
                          {(m.f1_score * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-slate-300 font-mono">
                          {m.pr_auc.toFixed(4)}
                        </td>
                        <td className="py-3 px-3 text-xs font-mono text-slate-300">
                          TP:{m.confusion_matrix.tp} | FP:
                          {m.confusion_matrix.fp} | FN:{m.confusion_matrix.fn}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-400">
                          {m.train_time_sec}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Feature Importance & Threshold Curve */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-base font-bold text-white mb-4">
                  Importance des Variables (Random Forest)
                </h3>
                <div className="space-y-3">
                  {metrics?.feature_importances?.slice(0, 7).map((item) => (
                    <div key={item.feature} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-mono text-slate-300">
                          {item.feature}
                        </span>
                        <span className="font-bold text-indigo-400">
                          {(item.importance * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{
                            width: `${Math.min(100, item.importance * 220)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-base font-bold text-white mb-1">
                  Compromis Precision vs Recall (Threshold Tuning)
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Impact du seuil de décision sur les faux positifs et faux
                  négatifs
                </p>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {metrics?.threshold_curve?.map((pt) => (
                    <div
                      key={pt.threshold}
                      className="flex items-center justify-between text-xs bg-slate-950/80 px-3 py-2 rounded-lg border border-slate-800/80"
                    >
                      <span className="font-mono font-bold text-indigo-400">
                        Seuil {pt.threshold.toFixed(2)}
                      </span>
                      <span className="text-slate-300">
                        Prec:{" "}
                        <strong>{(pt.precision * 100).toFixed(1)}%</strong>
                      </span>
                      <span className="text-emerald-300">
                        Rec: <strong>{(pt.recall * 100).toFixed(1)}%</strong>
                      </span>
                      <span className="text-slate-400 font-mono">
                        FP:{pt.fp} / FN:{pt.fn}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
