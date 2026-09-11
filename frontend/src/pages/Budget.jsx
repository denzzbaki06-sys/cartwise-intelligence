import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Check, CircleAlert, Gauge, Target, Wallet } from "lucide-react";
import api from "../api/axios";

function formatMoney(value, currency = "TRY") {
    return new Intl.NumberFormat("tr-TR", { style: "currency", currency: currency || "TRY", maximumFractionDigits: 0 }).format(Number(value || 0));
}

function Budget() {
    const now = useMemo(() => new Date(), []);
    const [year, setYear] = useState(now.getFullYear());
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [amount, setAmount] = useState("");
    const [currency, setCurrency] = useState("TRY");
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => { loadAnalytics(); }, []);

    async function loadAnalytics(targetYear = year, targetMonth = month) {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/analytics/spending", { params: { year: Number(targetYear), month: Number(targetMonth) } });
            setAnalytics(response.data);
            if (response.data?.monthlyBudget !== null && response.data?.monthlyBudget !== undefined) setAmount(String(response.data.monthlyBudget));
            if (response.data?.currency) setCurrency(response.data.currency);
        } catch (requestError) {
            console.error("Budget analytics failed:", requestError);
            setError("Your budget intelligence could not be loaded. Please try again.");
        } finally { setLoading(false); }
    }

    async function saveBudget(event) {
        event.preventDefault();
        setSaving(true);
        setSaved(false);
        setError("");
        try {
            await api.put("/budgets", { year: Number(year), month: Number(month), amount: Number(amount), currency });
            await loadAnalytics(year, month);
            setSaved(true);
            setTimeout(() => setSaved(false), 2500);
        } catch (requestError) {
            console.error("Budget save failed:", requestError);
            setError("Your budget could not be updated. Please try again.");
        } finally { setSaving(false); }
    }

    const budget = Number(analytics?.monthlyBudget ?? amount ?? 0);
    const spent = Number(analytics?.totalSpent ?? 0);
    const remaining = Math.max(Number(analytics?.remainingBudget ?? budget - spent), 0);
    const actualUsage = budget > 0 ? (spent / budget) * 100 : 0;
    const usage = Number(analytics?.budgetUsagePercentage ?? actualUsage);
    const visualUsage = Math.max(0, Math.min(usage, 100));
    const hasBudget = budget > 0;
    const health = analytics?.budgetHealth || (hasBudget ? (spent > budget ? "Over budget" : "On track") : "Budget not set");
    const monthLabel = new Date(Number(year), Number(month) - 1).toLocaleString("en-US", { month: "long" });

    return <div className="budget-page">
        <div className="budget-grid-bg" /><div className="budget-glow budget-glow-one" /><div className="budget-glow budget-glow-two" />
        <section className="budget-header">
            <div><span className="budget-eyebrow"><Wallet size={14} />BUDGET INTELLIGENCE</span><h1>Spend with<br /><em>intention.</em></h1><p>Set your monthly limit, understand your spending pace and keep every purchase aligned with your priorities.</p></div>
            <div className="budget-period"><CalendarDays size={16} /><div><span>ACTIVE PERIOD</span><strong>{monthLabel} {year}</strong></div></div>
        </section>

        <section className="budget-metrics">
            <article className="budget-metric-card"><span>MONTHLY BUDGET</span><strong>{formatMoney(budget, currency)}</strong><small>{hasBudget ? "your selected limit" : "set a limit to begin"}</small></article>
            <article className="budget-metric-card budget-metric-featured"><span>SPENT THIS MONTH</span><strong>{formatMoney(spent, currency)}</strong><small>{analytics?.purchaseCount ?? 0} recorded purchases</small></article>
            <article className="budget-metric-card"><span>REMAINING</span><strong>{formatMoney(remaining, currency)}</strong><small>{hasBudget ? "available to spend" : "budget not set"}</small></article>
            <article className="budget-metric-card"><span>BUDGET USAGE</span><strong>{hasBudget ? `${Math.round(usage)}%` : "—"}</strong><small>{health}</small></article>
        </section>

        {error && <div className="budget-error" role="alert"><CircleAlert size={18} /><span>{error}</span><button type="button" onClick={() => loadAnalytics()}>TRY AGAIN</button></div>}

        <section className="budget-visual-section">
            <div className="budget-visual">
                <div className="budget-progress-ring" style={{ "--budget-progress": `${visualUsage}%` }}><div><span>USED</span><strong>{hasBudget ? `${Math.round(usage)}%` : "—"}</strong><small>OF LIMIT</small></div></div>
                <div className="budget-visual-copy"><span>MONTHLY PACE</span><h2>{hasBudget ? `${Math.round(usage)}% of your monthly budget used.` : "Your monthly budget is not set yet."}</h2><p>{hasBudget ? `${formatMoney(remaining, currency)} remains available this month.` : "Set a monthly limit to see your spending pace and remaining budget."}</p><div className="budget-progress-track"><span style={{ width: `${visualUsage}%` }} /></div><div className="budget-progress-labels"><span>{formatMoney(spent, currency)} spent</span><span>{hasBudget ? formatMoney(budget, currency) : "No limit set"}</span></div></div>
            </div>
        </section>

        <section className="budget-editor">
            <div className="budget-editor-copy"><span className="budget-eyebrow"><Target size={13} />ADJUST MONTHLY BUDGET</span><h2>Set a limit that<br /><em>works for you.</em></h2><p>Choose a budget that reflects how you want to spend this month. Your shopping intelligence uses this limit when evaluating purchases.</p></div>
            <form className="budget-form" onSubmit={saveBudget}>
                <div className="budget-form-period"><label><span>YEAR</span><input type="number" value={year} onChange={(event) => setYear(event.target.value)} /></label><label><span>MONTH</span><select value={month} onChange={(event) => setMonth(event.target.value)}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2000, index).toLocaleString("en-US", { month: "long" })}</option>)}</select></label></div>
                <label className="budget-amount-field"><span>MONTHLY LIMIT</span><div className="budget-input"><input type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="15000" required /><select value={currency} onChange={(event) => setCurrency(event.target.value)}><option>TRY</option><option>EUR</option><option>USD</option></select></div></label>
                <button className="budget-submit" disabled={saving}>{saved ? <><Check size={16} />BUDGET UPDATED</> : saving ? "UPDATING BUDGET..." : <>UPDATE BUDGET <ArrowUpRight size={16} /></>}</button>
            </form>
        </section>

        {!loading && <section className="budget-insights"><div className="budget-insights-heading"><div><span>SPENDING SIGNALS</span><h2>Your budget, in context.</h2></div><Gauge size={20} /></div><div className="budget-insight-grid"><article><span>REMAINING TO SPEND</span><strong>{formatMoney(remaining, currency)}</strong><small>{hasBudget ? "within your current limit" : "set a budget to calculate"}</small></article><article><span>CURRENT STATUS</span><strong>{health}</strong><small>{hasBudget ? `${Math.round(usage)}% of budget used` : "no monthly limit yet"}</small></article>{analytics?.topSpendingCategory && <article><span>TOP SPENDING CATEGORY</span><strong>{analytics.topSpendingCategory}</strong><small>{formatMoney(analytics.topCategoryAmount, currency)} spent</small></article>}</div></section>}
    </div>;
}

export default Budget;
