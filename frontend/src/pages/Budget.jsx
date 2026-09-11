import { useEffect, useState } from "react";
import {
    Wallet,
    ArrowUpRight,
    TrendingUp,
    Target,
    CalendarDays,
    Check,
} from "lucide-react";
import api from "../api/axios";

function Budget() {
    const now = new Date();

    const [year, setYear] = useState(now.getFullYear());
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [amount, setAmount] = useState("");
    const [currency, setCurrency] = useState("TRY");

    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        loadAnalytics();
    }, []);

    async function loadAnalytics() {
        try {
            const response = await api.get("/analytics/spending");
            setAnalytics(response.data);

            if (response.data?.monthlyBudget) {
                setAmount(response.data.monthlyBudget);
            }
        } catch (error) {
            console.error("Budget analytics failed:", error);
        } finally {
            setLoading(false);
        }
    }

    async function saveBudget(event) {
        event.preventDefault();
        setSaving(true);
        setSaved(false);

        try {
            await api.put("/budgets", {
                year: Number(year),
                month: Number(month),
                amount: Number(amount),
                currency,
            });

            await loadAnalytics();
            setSaved(true);

            setTimeout(() => setSaved(false), 2500);
        } catch (error) {
            console.error("Budget save failed:", error);
        } finally {
            setSaving(false);
        }
    }

    const budget = Number(analytics?.monthlyBudget || amount || 0);
    const spent = Number(analytics?.totalSpent || 0);
    const remaining = Math.max(budget - spent, 0);

    const usage = budget > 0
        ? Math.min((spent / budget) * 100, 100)
        : 0;

    return (
        <div className="budget-page">
            <section className="budget-hero">
                <div>
                    <div className="eyebrow">
                        <Wallet size={14} />
                        FINANCIAL INTELLIGENCE
                    </div>

                    <h1>
                        Spend with
                        <br />
                        <span>intention.</span>
                    </h1>

                    <p>
                        Give every month a limit. CartWise keeps
                        your wardrobe ambitions connected to reality.
                    </p>
                </div>

                <div className="budget-month">
                    <CalendarDays size={17} />
                    <span>
                        {new Date(year, month - 1).toLocaleString(
                            "en-US",
                            { month: "long" }
                        )}
                    </span>
                    <strong>{year}</strong>
                </div>
            </section>

            <section className="budget-overview">
                <div className="budget-main-card">
                    <div className="budget-card-label">
                        MONTHLY BUDGET
                    </div>

                    <div className="budget-big-number">
                        {budget.toLocaleString("tr-TR")}{" "}
                        <small>{currency}</small>
                    </div>

                    <div className="budget-progress">
                        <div
                            style={{
                                width: `${usage}%`,
                            }}
                        />
                    </div>

                    <div className="budget-progress-info">
                        <span>
                            {spent.toLocaleString("tr-TR")} {currency} spent
                        </span>

                        <strong>
                            {Math.round(usage)}%
                        </strong>
                    </div>
                </div>

                <div className="budget-stat-card">
                    <span>REMAINING</span>

                    <strong>
                        {remaining.toLocaleString("tr-TR")}
                    </strong>

                    <small>{currency}</small>

                    <div className="stat-icon">
                        <ArrowUpRight size={17} />
                    </div>
                </div>

                <div className="budget-stat-card">
                    <span>MONTHLY SPEND</span>

                    <strong>
                        {spent.toLocaleString("tr-TR")}
                    </strong>

                    <small>{currency}</small>

                    <div className="stat-icon">
                        <TrendingUp size={17} />
                    </div>
                </div>
            </section>

            <section className="budget-editor">
                <div className="budget-editor-copy">
                    <div className="eyebrow">
                        <Target size={13} />
                        SET YOUR LIMIT
                    </div>

                    <h2>
                        Make your budget
                        <br />
                        work for you.
                    </h2>

                    <p>
                        Your shopping recommendations will use this
                        number when evaluating future purchases.
                    </p>
                </div>

                <form onSubmit={saveBudget}>
                    <div className="budget-form-row">
                        <div>
                            <label>Year</label>
                            <input
                                type="number"
                                value={year}
                                onChange={(e) =>
                                    setYear(e.target.value)
                                }
                            />
                        </div>

                        <div>
                            <label>Month</label>
                            <select
                                value={month}
                                onChange={(e) =>
                                    setMonth(e.target.value)
                                }
                            >
                                {Array.from(
                                    { length: 12 },
                                    (_, index) => (
                                        <option
                                            key={index + 1}
                                            value={index + 1}
                                        >
                                            {new Date(
                                                2000,
                                                index
                                            ).toLocaleString(
                                                "en-US",
                                                { month: "long" }
                                            )}
                                        </option>
                                    )
                                )}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label>Budget amount</label>

                        <div className="budget-input">
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={amount}
                                onChange={(e) =>
                                    setAmount(e.target.value)
                                }
                                placeholder="15000"
                                required
                            />

                            <select
                                value={currency}
                                onChange={(e) =>
                                    setCurrency(e.target.value)
                                }
                            >
                                <option>TRY</option>
                                <option>EUR</option>
                                <option>USD</option>
                            </select>
                        </div>
                    </div>

                    <button
                        className="budget-save-button"
                        disabled={saving}
                    >
                        {saved ? (
                            <>
                                <Check size={16} />
                                Budget saved
                            </>
                        ) : saving ? (
                            "Saving..."
                        ) : (
                            <>
                                Save monthly budget
                                <ArrowUpRight size={16} />
                            </>
                        )}
                    </button>
                </form>
            </section>

            {!loading && analytics && (
                <section className="budget-insight">
                    <div className="insight-number">
                        {Math.round(
                            Number(
                                analytics.budgetUsagePercentage || usage
                            )
                        )}
                        <span>%</span>
                    </div>

                    <div>
                        <span>BUDGET HEALTH</span>
                        <h3>
                            {analytics.budgetHealth ||
                                "On track"}
                        </h3>

                        <p>
                            Your top spending category is{" "}
                            <strong>
                                {analytics.topSpendingCategory ||
                                    "—"}
                            </strong>
                            .
                        </p>
                    </div>
                </section>
            )}
        </div>
    );
}

export default Budget;