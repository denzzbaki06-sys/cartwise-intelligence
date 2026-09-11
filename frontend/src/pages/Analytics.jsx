import { useEffect, useMemo, useState } from "react";
import {
    ArrowUpRight,
    BarChart3,
    CircleDollarSign,
    Crown,
    RotateCw,
    Shirt,
    Sparkles,
    TrendingDown,
    TrendingUp,
    Wallet,
} from "lucide-react";
import api from "../api/axios";

const today = new Date();

function money(value) {
    if (value === null || value === undefined) return "—";
    return new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: "TRY",
        maximumFractionDigits: 0,
    }).format(Number(value));
}

function clamp(value) {
    return Math.min(100, Math.max(0, Number(value) || 0));
}

function Analytics() {
    const [spending, setSpending] = useState(null);
    const [wardrobe, setWardrobe] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        async function initialLoad() {
            await loadAnalytics(active);
        }

        initialLoad();

        return () => {
            active = false;
        };
    }, []);

    async function loadAnalytics(active = true) {
        setLoading(true);
        setError("");

        try {
            const responses = await Promise.all([
                api.get("/analytics/spending", {
                    params: {
                        year: today.getFullYear(),
                        month: today.getMonth() + 1,
                    },
                }),
                api.get("/analytics/wardrobe"),
            ]);

            if (active) {
                setSpending(responses[0].data);
                setWardrobe(responses[1].data);
            }
        } catch (requestError) {
            console.error("Analytics loading failed:", requestError);

            if (active) {
                setError(
                    requestError.response?.data?.message ||
                    "Your fashion intelligence could not be loaded right now."
                );
            }
        } finally {
            if (active) {
                setLoading(false);
            }
        }
    }

    const data = useMemo(() => {
        const totalItems = Number(wardrobe?.totalItems || 0);
        const totalValue = Number(wardrobe?.totalWardrobeValue || 0);
        const totalWears = Number(wardrobe?.totalWearCount || 0);
        const costPerWear = Number(wardrobe?.averageCostPerWear || 0);
        const neverWorn = Number(wardrobe?.neverWornItems || 0);
        const spent = Number(spending?.totalSpent || 0);
        const budget = Number(spending?.monthlyBudget || 0);
        const remaining = Number(spending?.remainingBudget || 0);
        const budgetUsage = clamp(spending?.budgetUsagePercentage);
        const utilization = totalItems ? ((totalItems - neverWorn) / totalItems) * 100 : 0;
        const unwornRatio = totalItems ? neverWorn / totalItems : 0;
        const utilizationScore = Math.round(utilization * 0.3);
        const costScore = costPerWear <= 0 ? 0 : costPerWear <= 250 ? 25 : costPerWear <= 500 ? 20 : costPerWear <= 1000 ? 12 : 6;
        const budgetScore = budget <= 0 ? 0 : budgetUsage <= 60 ? 25 : budgetUsage <= 80 ? 18 : budgetUsage <= 100 ? 10 : 0;
        const unwornScore = totalItems === 0 ? 0 : unwornRatio <= 0.1 ? 20 : unwornRatio <= 0.25 ? 14 : unwornRatio <= 0.4 ? 8 : 3;

        return {
            totalItems, totalValue, totalWears, costPerWear, neverWorn,
            spent, budget, remaining, budgetUsage, utilization,
            score: utilizationScore + costScore + budgetScore + unwornScore,
            scoreParts: [
                ["Wardrobe utilization", utilizationScore, 30, "Worn pieces as a share of your collection."],
                ["Cost efficiency", costScore, 25, "Average cost per wear across your wardrobe."],
                ["Budget health", budgetScore, 25, "Current monthly budget usage."],
                ["Unworn ratio", unwornScore, 20, "How much of your wardrobe is waiting to be worn."],
            ],
            categories: Object.entries(wardrobe?.categoryDistribution || {}),
            seasons: Object.entries(wardrobe?.seasonDistribution || {}),
            spendingCategories: Object.entries(spending?.categorySpending || {}),
        };
    }, [spending, wardrobe]);

    const insights = useMemo(() => {
        const items = [];

        if (data.totalItems && data.neverWorn) {
            items.push(["UNDERUSED PIECES", String(data.neverWorn) + " piece" + (data.neverWorn === 1 ? " has" : "s have") + " not been worn yet.", TrendingDown]);
        }
        if (data.costPerWear > 0) {
            items.push(["COST EFFICIENCY", data.costPerWear <= 500 ? "Your wardrobe is being used efficiently." : "Your average cost per wear has room to improve.", CircleDollarSign]);
        }
        if (data.budget > 0) {
            items.push(["BUDGET HEALTH", data.budgetUsage >= 80 ? "Your monthly fashion budget is approaching its limit." : "Your monthly spending remains within a considered range.", Wallet]);
        }
        if (spending?.topSpendingCategory) {
            items.push(["SPENDING FOCUS", spending.topSpendingCategory + " represents your highest spending category this month.", TrendingUp]);
        }

        return items.slice(0, 4);
    }, [data, spending]);

    if (loading) return <AnalyticsLoading />;

    if (error) {
        return (
            <div className="intelligence-page">
                <div className="intelligence-grid-bg" />
                <section className="intelligence-error">
                    <div><BarChart3 size={28} /></div>
                    <span>INTELLIGENCE UNAVAILABLE</span>
                    <h1>Your data is<br />taking a moment.</h1>
                    <p>{error}</p>
                    <button type="button" onClick={() => loadAnalytics()}><RotateCw size={16} />Try again</button>
                </section>
            </div>
        );
    }

    const categoryMaximum = Math.max(...data.categories.map(([, value]) => Number(value)), 1);
    const seasonMaximum = Math.max(...data.seasons.map(([, value]) => Number(value)), 1);
    const spendingMaximum = Math.max(...data.spendingCategories.map(([, value]) => Number(value)), 1);

    return (
        <div className="intelligence-page">
            <div className="intelligence-noise" />
            <div className="intelligence-grid-bg" />
            <div className="intelligence-glow intelligence-glow-one" />
            <div className="intelligence-glow intelligence-glow-two" />

            <section className="intelligence-hero">
                <div>
                    <div className="intelligence-eyebrow"><span />FASHION INTELLIGENCE CENTER</div>
                    <h1>KNOW YOUR<br /><em>WARDROBE.</em></h1>
                    <p>Your wardrobe is data.<br />We turn it into intelligence.</p>
                </div>
                <div className="intelligence-hero-right">
                    <IntelligenceRing score={data.score} />
                    <button type="button" className="intelligence-refresh" onClick={() => loadAnalytics()}><RotateCw size={15} />Refresh intelligence</button>
                </div>
            </section>

            <section className="intelligence-metrics">
                <Metric label="TOTAL PIECES" value={data.totalItems} detail="Your curated collection" icon={Shirt} />
                <Metric label="WARDROBE VALUE" value={money(data.totalValue)} detail="Purchase value on record" icon={Crown} />
                <Metric label="TOTAL WEARS" value={data.totalWears} detail="Times your wardrobe lived" icon={Sparkles} />
                <Metric label="COST / WEAR" value={money(data.costPerWear)} detail="Average value per outing" icon={CircleDollarSign} />
                <Metric label="MONTHLY SPENDING" value={money(data.spent)} detail={Math.round(data.budgetUsage) + "% of your budget"} icon={Wallet} />
                <Metric label="NEVER WORN" value={data.neverWorn} detail="Pieces ready for their first look" icon={TrendingDown} />
            </section>

            <section className="intelligence-section">
                <SectionHeading eyebrow="01 / WARDROBE SIGNAL" title="What your closet says." />
                <div className="signal-grid">
                    <article className="signal-card signal-card-large">
                        <CardHeading label="WARDROBE COMPOSITION" icon={Shirt} />
                        <div className="editorial-number"><strong>{data.totalItems}</strong><span>PIECES IN ROTATION</span></div>
                        <DistributionBars entries={data.categories} maximum={categoryMaximum} empty="No wardrobe categories yet." />
                    </article>
                    <article className="signal-card utilization-card">
                        <CardHeading label="WARDROBE UTILIZATION" icon={TrendingUp} />
                        <div className="utilization-ring" style={{ "--value": String(clamp(data.utilization)) + "%" }}><div><strong>{Math.round(data.utilization)}%</strong><span>ACTIVE</span></div></div>
                        <div className="utilization-copy"><span>WORN PIECES</span><strong>{Math.max(0, data.totalItems - data.neverWorn)}</strong><span>NEVER WORN</span><strong>{data.neverWorn}</strong></div>
                    </article>
                    <article className="signal-card season-card">
                        <CardHeading label="SEASONAL BALANCE" icon={Sparkles} />
                        <DistributionBars entries={data.seasons} maximum={seasonMaximum} empty="No season data yet." compact />
                    </article>
                </div>
            </section>

            <section className="intelligence-section">
                <SectionHeading eyebrow="02 / COST PER WEAR" title="Value, made visible." />
                <div className="cost-grid">
                    <article className="cost-feature">
                        <span>AVERAGE COST / WEAR</span><strong>{money(data.costPerWear)}</strong>
                        <p>A lower number means more value from every piece you own.</p>
                        <div className="cost-feature-line"><span style={{ width: String(Math.min(data.costPerWear > 0 ? 1000 / data.costPerWear * 100 : 0, 100)) + "%" }} /></div>
                    </article>
                    <ItemInsight title="MOST WORN" item={wardrobe?.mostWornItem} />
                    <ItemInsight title="LEAST WORN" item={wardrobe?.leastWornItem} />
                </div>
            </section>

            <section className="intelligence-section">
                <SectionHeading eyebrow="03 / SPENDING INTELLIGENCE" title="Where your money goes." />
                <div className="spending-intelligence-grid">
                    <article className="spending-overview">
                        <CardHeading label="MONTHLY BUDGET" icon={Wallet} />
                        <div className="budget-ring" style={{ "--value": String(data.budgetUsage) + "%" }}><div><strong>{Math.round(data.budgetUsage)}%</strong><span>USED</span></div></div>
                        <div className="budget-figures"><div><span>SPENT</span><strong>{money(data.spent)}</strong></div><div><span>REMAINING</span><strong>{money(data.remaining)}</strong></div><div><span>PURCHASES</span><strong>{spending?.purchaseCount ?? 0}</strong></div></div>
                    </article>
                    <article className="spending-categories-card">
                        <CardHeading label="CATEGORY SPENDING" icon={ArrowUpRight} />
                        <div className="top-spend"><span>TOP CATEGORY</span><strong>{spending?.topSpendingCategory || "—"}</strong><small>{money(spending?.topCategoryAmount)}</small></div>
                        <DistributionBars entries={data.spendingCategories} maximum={spendingMaximum} empty="No spending categories this month." money />
                    </article>
                </div>
            </section>

            <section className="intelligence-section intelligence-score-section">
                <div className="score-section-intro"><div><div className="intelligence-eyebrow"><span />FASHION INTELLIGENCE SCORE</div><h2>Measured,<br /><em>not imagined.</em></h2></div><p>This 0–100 score is rule-based. It combines usage, cost per wear, budget health and the share of unworn pieces.</p></div>
                <div className="intelligence-score-grid"><IntelligenceRing score={data.score} detailed /><div className="score-calculation"><span>HOW THIS SCORE IS CALCULATED</span>{data.scoreParts.map(([label, score, maximum, description]) => <ScoreRule key={label} label={label} score={score} maximum={maximum} description={description} />)}</div></div>
            </section>

            <section className="intelligence-section smart-insights">
                <SectionHeading eyebrow="04 / SMART INSIGHTS" title="The story in your data." />
                <div className="smart-insight-grid">{insights.length ? insights.map(([label, text, Icon]) => <article key={label}><Icon size={18} /><span>{label}</span><p>{text}</p></article>) : <div className="intelligence-empty-data">Add wardrobe pieces or purchases to reveal your fashion intelligence.</div>}</div>
            </section>
        </div>
    );
}

function AnalyticsLoading() {
    return <div className="intelligence-page analytics-loading-page"><div className="intelligence-grid-bg" /><div className="analytics-loader-orbit"><Sparkles size={24} /></div><span>READING YOUR WARDROBE SIGNAL...</span><p>Calculating the patterns behind your personal style.</p></div>;
}

function Metric({ label, value, detail, icon: Icon }) {
    return <article className="intelligence-metric"><div><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><small>{detail}</small></article>;
}

function SectionHeading({ eyebrow, title }) {
    return <div className="intelligence-section-heading"><span>{eyebrow}</span><h2>{title}</h2></div>;
}

function CardHeading({ label, icon: Icon }) {
    return <div className="signal-card-heading"><span>{label}</span><Icon size={18} /></div>;
}

function IntelligenceRing({ score, detailed = false }) {
    return <div className={detailed ? "intelligence-score-ring detailed" : "intelligence-score-ring"} style={{ "--value": String(clamp(score)) + "%" }}><div><span>{detailed ? "YOUR SCORE" : "FASHION IQ"}</span><strong>{score}</strong><small>/100</small></div></div>;
}

function DistributionBars({ entries, maximum, empty, money: showMoney = false, compact = false }) {
    if (!entries.length) return <div className="intelligence-empty-data">{empty}</div>;
    return <div className={compact ? "distribution-bars compact" : "distribution-bars"}>{entries.map(([label, rawValue]) => { const value = Number(rawValue || 0); return <div className="distribution-row" key={label}><div><span>{label}</span><strong>{showMoney ? money(value) : value}</strong></div><div className="distribution-track"><span style={{ width: String(maximum ? value / maximum * 100 : 0) + "%" }} /></div></div>; })}</div>;
}

function ItemInsight({ title, item }) {
    return <article className="item-insight-card"><span>{title}</span>{item ? <><h3>{item.name}</h3><small>{item.brand || "YOUR WARDROBE"}</small><div><span>WORN {item.wearCount}×</span><strong>{money(item.purchasePrice)}</strong></div>{item.costPerWear !== null && item.costPerWear !== undefined && <p>COST / WEAR {money(item.costPerWear)}</p>}</> : <p>Not enough wardrobe data yet.</p>}</article>;
}

function ScoreRule({ label, score, maximum, description }) {
    return <div className="score-rule"><div><span>{label}</span><strong>{score}<small>/{maximum}</small></strong></div><div className="score-rule-track"><span style={{ width: String(maximum ? score / maximum * 100 : 0) + "%" }} /></div><p>{description}</p></div>;
}

export default Analytics;
