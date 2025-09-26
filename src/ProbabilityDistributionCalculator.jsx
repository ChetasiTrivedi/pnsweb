import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

// ProbabilityDistributionCalculator
// React component that supports Binomial, Negative Binomial, Geometric, Poisson
// Computes PMF/CDF, mean, variance and plots P(x)

export default function ProbabilityDistributionCalculator() {
  // UI state
  const [dist, setDist] = useState("binomial");
  const [p, setP] = useState(0.5);
  const [n, setN] = useState(10);
  const [r, setR] = useState(3);
  const [lambda, setLambda] = useState(2);
  const [xValue, setXValue] = useState(2);
  const [queryType, setQueryType] = useState("exact");
  const [plotMax, setPlotMax] = useState(20);

  const parse = (v) => (v === "" || v === null ? NaN : Number(v));

  // Helpers
  function nCk(nVal, kVal) {
    if (kVal < 0 || kVal > nVal) return 0;
    kVal = Math.min(kVal, nVal - kVal);
    let res = 1;
    for (let i = 1; i <= kVal; i++) {
      res = (res * (nVal - (kVal - i))) / i;
    }
    return res;
  }

  function binomialPMF(k, nVal, pVal) {
    if (k < 0 || k > nVal) return 0;
    return nCk(nVal, k) * Math.pow(pVal, k) * Math.pow(1 - pVal, nVal - k);
  }

  function negBinomialPMF(k, rVal, pVal) {
    if (k < 0) return 0;
    return nCk(k + rVal - 1, k) * Math.pow(1 - pVal, k) * Math.pow(pVal, rVal);
  }

  function geometricPMF(k, pVal) {
    if (k < 1) return 0;
    return pVal * Math.pow(1 - pVal, k - 1);
  }

  function factorial(num) {
    if (num < 0) return NaN;
    if (num === 0) return 1;
    let f = 1;
    for (let i = 1; i <= num; i++) f *= i;
    return f;
  }

  function poissonPMF(k, lambdaVal) {
    if (k < 0) return 0;
    return (Math.exp(-lambdaVal) * Math.pow(lambdaVal, k)) / factorial(k);
  }

  const computePMF = (x, distribution, params) => {
    const { p: pp, n: nn, r: rr, lambda: lam } = params;
    switch (distribution) {
      case "binomial":
        return binomialPMF(x, nn, pp);
      case "negbin":
        return negBinomialPMF(x, rr, pp);
      case "geometric":
        return geometricPMF(x, pp);
      case "poisson":
        return poissonPMF(x, lam);
      default:
        return 0;
    }
  };

  const { dataSeries, requestedProbability, mean, variance, xlabel } = useMemo(() => {
    const pp = parse(p);
    const nn = Math.round(parse(n));
    const rr = Math.round(parse(r));
    const lam = parse(lambda);
    const xv = Math.round(parse(xValue));

    let maxX = Math.max(10, Math.round(plotMax));
    if (dist === "binomial") maxX = Math.max(0, nn);
    else if (dist === "geometric") maxX = Math.max(20, Math.round(plotMax));
    else if (dist === "poisson") {
      if (!isNaN(lam) && lam > 0) maxX = Math.min(200, Math.round(lam + 5 * Math.sqrt(lam)));
      else maxX = Math.round(plotMax);
    }

    const series = [];
    const params = { p: pp, n: nn, r: rr, lambda: lam };

    const xStart = dist === "geometric" ? 1 : 0;
    const upper = dist === "binomial" ? maxX : Math.max(maxX, xv + 20);

    for (let xi = xStart; xi <= upper; xi++) {
      const py = computePMF(xi, dist, params);
      series.push({ x: xi, p: py });
    }

    let reqProb = 0;
    if (queryType === "exact") {
      reqProb = computePMF(xv, dist, params);
    } else if (queryType === "leq") {
      const from = dist === "geometric" ? 1 : 0;
      for (let k = from; k <= xv; k++) {
        reqProb += computePMF(k, dist, params);
      }
    } else if (queryType === "geq") {
      const from = dist === "geometric" ? 1 : 0;
      for (let k = xv; k <= upper; k++) {
        reqProb += computePMF(k, dist, params);
      }
    }

    let meanVal = NaN;
    let varVal = NaN;
    switch (dist) {
      case "binomial":
        meanVal = nn * pp;
        varVal = nn * pp * (1 - pp);
        break;
      case "negbin":
        meanVal = rr * (1 - pp) / pp;
        varVal = rr * (1 - pp) / (pp * pp);
        break;
      case "geometric":
        meanVal = 1 / pp;
        varVal = (1 - pp) / (pp * pp);
        break;
      case "poisson":
        meanVal = lam;
        varVal = lam;
        break;
      default:
        break;
    }

    const xLabel = dist === "geometric" ? "k (trials)" : dist === "negbin" ? "k (failures)" : "k";

    return {
      dataSeries: series,
      requestedProbability: reqProb,
      mean: meanVal,
      variance: varVal,
      xlabel: xLabel,
    };
  }, [dist, p, n, r, lambda, xValue, queryType, plotMax]);

  const fmt = (v) => {
    if (!isFinite(v) || isNaN(v)) return "—";
    if (Math.abs(v) < 1e-6) return v.toExponential(2);
    return Number(v.toFixed(6)).toString();
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Probability Distribution Calculator</h1>
      <p className="mb-4 text-sm text-gray-600">
        Select a distribution, supply parameters, and compute probabilities (exact / ≤ / ≥). The plot shows x vs P(x).
      </p>

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <div className="p-4 border rounded-lg">
          <label className="block font-medium mb-2">Distribution</label>
          <select value={dist} onChange={(e) => setDist(e.target.value)} className="w-full p-2 border rounded">
            <option value="binomial">Binomial (X ~ Bin(n, p))</option>
            <option value="negbin">Negative Binomial (failures before r-th success)</option>
            <option value="geometric">Geometric (trials until 1st success)</option>
            <option value="poisson">Poisson (λ)</option>
          </select>

          <div className="mt-4 space-y-3">
            {dist !== "poisson" && (
              <div>
                <label className="block text-sm">Probability p (0 ≤ p ≤ 1)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1"
                  value={p}
                  onChange={(e) => setP(e.target.value)}
                  className="w-full p-2 border rounded"
                />
              </div>
            )}

            {dist === "binomial" && (
              <div>
                <label className="block text-sm">Number of trials n</label>
                <input type="number" min="0" value={n} onChange={(e) => setN(e.target.value)} className="w-full p-2 border rounded" />
              </div>
            )}

            {(dist === "negbin" || dist === "geometric") && (
              <div>
                <label className="block text-sm">r (successes for negative binomial; for geometric r=1)</label>
                <input type="number" min="1" value={r} onChange={(e) => setR(e.target.value)} className="w-full p-2 border rounded" />
              </div>
            )}

            {dist === "poisson" && (
              <div>
                <label className="block text-sm">Lambda (λ)</label>
                <input type="number" min="0" step="0.1" value={lambda} onChange={(e) => setLambda(e.target.value)} className="w-full p-2 border rounded" />
              </div>
            )}

            <div>
              <label className="block text-sm">Number (x) to evaluate</label>
              <input type="number" value={xValue} onChange={(e) => setXValue(e.target.value)} className="w-full p-2 border rounded" />
            </div>

            <div>
              <label className="block text-sm">Query type</label>
              <select value={queryType} onChange={(e) => setQueryType(e.target.value)} className="w-full p-2 border rounded">
                <option value="exact">Exact (P(X = x))</option>
                <option value="leq">Less than or equal (P(X ≤ x))</option>
                <option value="geq">Greater than or equal (P(X ≥ x))</option>
              </select>
            </div>

            <div>
              <label className="block text-sm">Plot range max</label>
              <input type="number" min="1" value={plotMax} onChange={(e) => setPlotMax(e.target.value)} className="w-full p-2 border rounded" />
            </div>
          </div>
        </div>

        <div className="p-4 border rounded-lg">
          <h2 className="font-semibold mb-2">Results</h2>
          <div className="space-y-2">
            <div>
              Requested probability (
              {queryType === "exact" ? `P(X = ${xValue})` : queryType === "leq" ? `P(X ≤ ${xValue})` : `P(X ≥ ${xValue})`}
              ): <strong>{fmt(requestedProbability)}</strong>
            </div>
            <div>Mean: <strong>{fmt(mean)}</strong></div>
            <div>Variance: <strong>{fmt(variance)}</strong></div>
          </div>
        </div>
      </div>

      <div className="h-96 border rounded-lg p-4">
        <h3 className="font-medium mb-2">Plot: x vs P(x)</h3>
        <ResponsiveContainer width="100%" height="85%">
          <BarChart data={dataSeries} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="x" />
            <YAxis />
            <Tooltip formatter={(value) => (isFinite(value) ? Number(value).toExponential(3) : value)} />
            <Bar dataKey="p" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-6 p-4 border rounded-lg text-sm">
        <h3 className="font-semibold mb-2">Formulas used</h3>
        <ul className="list-disc ml-5">
          <li>Binomial: P(X=k) = C(n,k) p^k (1-p)^(n-k)</li>
          <li>Negative Binomial: P(K=k) = C(k+r-1,k)(1-p)^k p^r</li>
          <li>Geometric: P(X=k) = p(1-p)^(k-1)</li>
          <li>Poisson: P(X=k) = e^(-λ) λ^k / k!</li>
        </ul>
      </div>
    </div>
  );
}
