import { useMemo, useState } from "react";
import {
    ArrowDownRight,
    ArrowUpRight,
    Check,
    CircleDollarSign,
    Clock3,
    RotateCw,
    Search,
    ShoppingBag,
    Sparkles,
    Target,
    TrendingDown,
    Wallet,
    X,
} from "lucide-react";
import api from "../api/axios";

const categories = ["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "SHOES"];
const currencies = ["TRY", "EUR", "USD"];

function formatMoney(value, currency = "TRY") {
    if (value === null || value === undefined) return "—";
    return new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: currency || "TRY",
        maximumFractionDigits: 0,
    }).format(Number(value));
}

function clamp(value) {
    return Math.min(100, Math.max(0, Number(value) || 0));
}

function decisionInfo(recommendation) {
    if (recommendation === "BUY_NOW") {
        return {
            label: "BUY",
            title: "A considered yes.",
            icon: Check,
            detail: "The rule-based signals support this purchase.",
        };
    }

    if (recommendation === "SKIP") {
        return {
            label: "SKIP",
            title: "Keep this one on the rail.",
            icon: X,
            detail: "Your wardrobe or budget signals point away from buying now.",
        };
    }

    return {
        label: "WAIT",
        title: recommendation === "WAIT_FOR_PRICE_DROP"
            ? "Wait for the right price."
            : "Give it a second look.",
        icon: Clock3,
        detail: "The purchase needs more favourable timing or a little more consideration.",
    };
}

function ShoppingIntelligence() {
    const [form, setForm] = useState({
        name: "",
        brand: "",
        category: "TOP",
        color: "",
        price: "",
        currency: "TRY",
    });
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const decision = decisionInfo(result?.recommendation);
    const DecisionIcon = decision.icon;
    const score = clamp(result?.purchaseScore);

    const purchaseInsights = useMemo(() => {
        if (!result) return [];
        const insights = [];

        if (result.sameCategoryItems >= 5) {
            insights.push(["REPEAT PURCHASE RISK", "You already own several pieces in this category.", TrendingDown]);
        } else if (result.sameCategoryItems === 0) {
            insights.push(["WARDROBE GAP", "This could fill a category gap in your wardrobe.", Sparkles]);
        }

        if (result.wishlistItem && result.targetPriceReached) {
            insights.push(["PRICE TARGET MET", "The current price has reached your saved wishlist target.", Target]);
        }

        if (Number(result.budgetUsagePercentage) >= 80) {
            insights.push(["BUDGET PRESSURE", "Your monthly budget is already close to its limit.", Wallet]);
        }

        if (result.compatibleWardrobeItems === 0) {
            insights.push(["STYLING RISK", "The current color signal found no compatible wardrobe pieces.", X]);
        } else if (result.compatibleWardrobeItems >= 3) {
            insights.push(["EASY TO WEAR", "This item has multiple compatible pieces in your wardrobe.", Check]);
        }

        return insights.slice(0, 3);
    }, [result]);

    function updateField(field, value) {
        setForm((current) => ({ ...current, [field]: value }));
    }

    async function analyzePurchase() {
        if (!form.name.trim() || !form.price) return;

        setLoading(true);
        setError("");

        try {
            const response = await api.post("/shopping/analyze", {
                ...form,
                name: form.name.trim(),
                brand: form.brand.trim() || null,
                color: form.color.trim() || null,
                price: Number(form.price),
            });
            setResult(response.data);
        } catch (requestError) {
            console.error("Shopping analysis failed:", requestError);
            setResult(null);
            setError(
                requestError.response?.data?.message ||
                "We could not analyze this purchase right now."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="purchase-page">
            <div className="purchase-noise" />
            <div className="purchase-grid-bg" />
            <div className="purchase-glow purchase-glow-one" />
            <div className="purchase-glow purchase-glow-two" />

            <section className="purchase-hero">
                <div>
                    <div className="purchase-eyebrow"><span />SHOPPING INTELLIGENCE</div>
                    <h1>SHOP<br /><em>SMARTER.</em></h1>
                    <p>Turn every potential purchase into an informed decision.</p>
                </div>

                <PurchaseOrbit loading={loading} score={result?.purchaseScore} />
            </section>

            <section className="purchase-input-panel">
                <div className="purchase-panel-heading">
                    <div><span>01 / PURCHASE CONTEXT</span><h2>Put it to the test.</h2></div>
                    <div className="purchase-rule-status"><span />RULE-BASED ENGINE</div>
                </div>

                <div className="purchase-form-grid">
                    <label className="purchase-field purchase-name-field">
                        <span>PRODUCT NAME</span>
                        <div><Search size={17} /><input value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="e.g. Oversized wool coat" /></div>
                    </label>

                    <label className="purchase-field">
                        <span>BRAND <small>OPTIONAL</small></span>
                        <input value={form.brand} onChange={(event) => updateField("brand", event.target.value)} placeholder="Brand" />
                    </label>

                    <label className="purchase-field">
                        <span>PRICE</span>
                        <input type="number" min="0" step="0.01" value={form.price} onChange={(event) => updateField("price", event.target.value)} placeholder="0" />
                    </label>

                    <label className="purchase-field">
                        <span>CURRENCY</span>
                        <select value={form.currency} onChange={(event) => updateField("currency", event.target.value)}>
                            {currencies.map((currency) => <option key={currency}>{currency}</option>)}
                        </select>
                    </label>

                    <label className="purchase-field">
                        <span>COLOR <small>OPTIONAL</small></span>
                        <input value={form.color} onChange={(event) => updateField("color", event.target.value)} placeholder="e.g. Black" />
                    </label>
                </div>

                <div className="purchase-category-row">
                    <span>CATEGORY</span>
                    <div>{categories.map((category) => <button type="button" key={category} className={form.category === category ? "purchase-category active" : "purchase-category"} onClick={() => updateField("category", category)}>{category}</button>)}</div>
                </div>

                <div className="purchase-cta-row">
                    <div><span>YOUR WARDROBE + BUDGET + WISHLIST</span><strong>{loading ? "Reviewing your purchase context..." : "A clear decision starts here."}</strong></div>
                    <button type="button" onClick={analyzePurchase} disabled={loading || !form.name.trim() || !form.price}>
                        {loading ? <><RotateCw size={17} className="spin" />ANALYZING PURCHASE...</> : <><Sparkles size={17} />ANALYZE PURCHASE<ArrowUpRight size={16} /></>}
                    </button>
                </div>
            </section>

            {error && <section className="purchase-error"><span>ANALYSIS UNAVAILABLE</span><p>{error}</p></section>}

            {loading && <section className="purchase-loading"><div><ShoppingBag size={24} /></div><span>ANALYZING PURCHASE...</span><p>Checking wardrobe overlap, budget impact and wishlist targets.</p></section>}

            {!loading && result && (
                <>
                    <section className="purchase-result">
                        <div className="purchase-result-heading">
                            <div><div className="purchase-eyebrow"><span />PURCHASE VERDICT</div><h2>The decision,<br /><em>made visible.</em></h2></div>
                            <ScoreRing score={score} />
                        </div>

                        <div className="purchase-editorial-grid">
                            <article className={"purchase-decision " + decision.label.toLowerCase()}>
                                <div className="decision-mark"><DecisionIcon size={24} /></div>
                                <span>RECOMMENDATION</span><strong>{decision.label}</strong><h3>{decision.title}</h3><p>{decision.detail}</p>
                                <div className="decision-product"><span>ANALYZED PRODUCT</span><strong>{form.name}</strong><small>{form.brand || "UNSPECIFIED BRAND"} · {form.category}</small></div>
                            </article>

                            <article className="purchase-why">
                                <span>WHY THIS DECISION?</span>
                                <h3>Built from your own wardrobe and financial context.</h3>
                                <div>{result.reasons?.length ? result.reasons.map((reason, index) => <p key={reason}><b>{String(index + 1).padStart(2, "0")}</b>{reason}</p>) : <p>No additional explanation was returned.</p>}</div>
                            </article>
                        </div>
                    </section>

                    <section className="purchase-data-grid">
                        <DataCard label="WARDROBE OVERLAP" icon={ShoppingBag} value={result.compatibleWardrobeItems ?? 0} detail="compatible pieces found" />
                        <DataCard label="SAME CATEGORY" icon={Target} value={result.sameCategoryItems ?? 0} detail="pieces already owned" />
                        <DataCard label="SAME COLOR" icon={Sparkles} value={result.sameColorItems ?? 0} detail="pieces in this color" />
                        <DataCard label="BUDGET USAGE" icon={Wallet} value={Math.round(Number(result.budgetUsagePercentage || 0)) + "%"} detail="before this purchase" />
                    </section>

                    <section className="purchase-detail-grid">
                        <article className="purchase-budget-card">
                            <CardHeader label="WHAT THIS PURCHASE DOES TO YOUR MONTH" icon={Wallet} />
                            <div className="purchase-budget-figures"><div><span>MONTHLY BUDGET</span><strong>{formatMoney(result.monthlyBudget)}</strong></div><div><span>SPENT SO FAR</span><strong>{formatMoney(result.monthlySpent)}</strong></div><div><span>THIS PURCHASE</span><strong>{formatMoney(form.price, form.currency)}</strong></div><div><span>REMAINING AFTER</span><strong>{formatMoney(result.projectedRemainingBudget)}</strong></div></div>
                            {result.monthlyBudget !== null && Number(result.monthlyBudget) > 0 && <div className="purchase-budget-progress"><span style={{ width: String(clamp(Number(result.budgetUsagePercentage || 0) + (Number(form.price) / Number(result.monthlyBudget) * 100))) + "%" }} /></div>}
                        </article>

                        {result.wishlistItem && (
                            <article className="purchase-price-card">
                                <CardHeader label="PRICE INTELLIGENCE" icon={CircleDollarSign} />
                                <div className="price-intelligence-main"><span>CURRENT PRICE</span><strong>{formatMoney(form.price, form.currency)}</strong></div>
                                <div className="price-intelligence-pair"><div><span>WISHLIST TARGET</span><strong>{formatMoney(result.wishlistTargetPrice, form.currency)}</strong></div><div><span>PRICE DIFFERENCE</span><strong>{formatMoney(Number(form.price) - Number(result.wishlistTargetPrice || 0), form.currency)}</strong></div></div>
                                <div className={result.targetPriceReached ? "price-status positive" : "price-status"}>{result.targetPriceReached ? <Check size={15} /> : <Clock3 size={15} />}{result.targetPriceReached ? "Target price reached" : "Current price is above your target"}</div>
                            </article>
                        )}

                        <article className="purchase-overlap-card">
                            <CardHeader label="WARDROBE RELATIONSHIP" icon={Sparkles} />
                            <strong>{result.compatibleWardrobeItems ?? 0}</strong><span>COMPATIBLE PIECES</span>
                            <p>{Number(result.compatibleWardrobeItems) > 0 ? "The color compatibility rule found pieces that can work with this item." : "No compatible color matches were found in your current wardrobe."}</p>
                        </article>
                    </section>

                    {purchaseInsights.length > 0 && <section className="purchase-smart-insights"><SectionHeading label="SMART INSIGHTS" title="A smarter way to decide." /><div>{purchaseInsights.map(([label, text, Icon]) => <article key={label}><Icon size={18} /><span>{label}</span><p>{text}</p></article>)}</div></section>}
                </>
            )}

            {!loading && !result && !error && <section className="purchase-empty"><div><Target size={26} /></div><span>PURCHASE DECISION ENGINE</span><h3>YOUR NEXT PURCHASE<br />DESERVES A SECOND LOOK.</h3><p>Enter a product above to compare it against your own wardrobe, budget and wishlist.</p></section>}
        </div>
    );
}

function PurchaseOrbit({ loading, score }) {
    return <div className={loading ? "purchase-orbit loading" : "purchase-orbit"}><div className="purchase-orbit-ring ring-one" /><div className="purchase-orbit-ring ring-two" /><div className="purchase-orbit-ring ring-three" /><div className="purchase-orbit-chip chip-a">VALUE</div><div className="purchase-orbit-chip chip-b">BUDGET</div><div className="purchase-orbit-chip chip-c">FIT</div><div className="purchase-orbit-core">{loading ? <RotateCw size={30} className="spin" /> : score !== undefined ? <><strong>{score}</strong><span>PURCHASE SCORE</span></> : <ShoppingBag size={30} />}</div></div>;
}

function ScoreRing({ score }) {
    return <div className="purchase-score-ring" style={{ "--score": String(score) + "%" }}><div><span>PURCHASE SCORE</span><strong>{score}</strong><small>/100</small></div></div>;
}

function DataCard({ label, value, detail, icon: Icon }) {
    return <article className="purchase-data-card"><div><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><small>{detail}</small></article>;
}

function CardHeader({ label, icon: Icon }) {
    return <div className="purchase-card-header"><span>{label}</span><Icon size={18} /></div>;
}

function SectionHeading({ label, title }) {
    return <div className="purchase-section-heading"><span>{label}</span><h2>{title}</h2></div>;
}

export default ShoppingIntelligence;
