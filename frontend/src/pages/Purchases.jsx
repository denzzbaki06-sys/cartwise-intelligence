import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Receipt, RefreshCw, ShoppingBag, TrendingUp, WalletCards } from "lucide-react";
import api from "../api/axios";

function formatMoney(value, currency = "TRY") { return new Intl.NumberFormat("tr-TR", { style: "currency", currency: currency || "TRY", maximumFractionDigits: 0 }).format(Number(value || 0)); }
function formatDate(value) { return value ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`)) : "—"; }

function Purchases() {
    const [purchases, setPurchases] = useState([]);
    const [monthly, setMonthly] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const now = useMemo(() => new Date(), []);

    const loadPurchases = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const [purchasesResponse, monthlyResponse] = await Promise.all([
                api.get("/purchases"),
                api.get("/purchases/monthly-spending", { params: { year: now.getFullYear(), month: now.getMonth() + 1 } }),
            ]);
            setPurchases(purchasesResponse.data);
            setMonthly(monthlyResponse.data);
        } catch (requestError) {
            console.error("Purchases loading failed:", requestError);
            setError("Your purchase history could not be loaded. Please try again.");
        } finally { setLoading(false); }
    }, [now]);

    useEffect(() => {
        void Promise.resolve().then(loadPurchases);
    }, [loadPurchases]);

    const totalSpent = purchases.reduce((sum, purchase) => sum + Number(purchase.price || 0), 0);
    const averagePurchase = purchases.length ? totalSpent / purchases.length : 0;
    const currency = monthly?.currency || purchases.find((purchase) => purchase.currency)?.currency || "TRY";

    return (
        <div className="purchases-page">
            <div className="purchases-grid-bg" /><div className="purchases-glow purchases-glow-one" /><div className="purchases-glow purchases-glow-two" />
            <section className="purchases-hero">
                <div><span className="purchases-eyebrow"><i />SPENDING INTELLIGENCE</span><h1>See where your<br /><em>money goes.</em></h1><p>Trace your wardrobe investment and understand the decisions behind every purchase.</p></div>
                <div className="purchases-hero-orbit" aria-hidden="true"><div className="purchases-orbit-ring purchases-orbit-ring-one" /><div className="purchases-orbit-ring purchases-orbit-ring-two" /><div className="purchases-orbit-core"><Receipt size={28} strokeWidth={1.2} /><span>SPEND</span></div><span className="purchases-orbit-chip purchases-orbit-chip-one">{purchases.length} PURCHASES</span><span className="purchases-orbit-chip purchases-orbit-chip-two">THIS MONTH</span></div>
            </section>

            <section className="purchases-metrics">
                <article><Receipt size={18} /><span>TOTAL PURCHASES</span><strong>{purchases.length}</strong><small>recorded transactions</small></article>
                <article className="purchases-metric-featured"><TrendingUp size={18} /><span>MONTHLY SPENDING</span><strong>{formatMoney(monthly?.totalSpent, currency)}</strong><small>{monthly?.purchaseCount || 0} purchases this month</small></article>
                <article><WalletCards size={18} /><span>AVERAGE PURCHASE</span><strong>{formatMoney(averagePurchase, currency)}</strong><small>across your history</small></article>
            </section>

            <section className="purchases-list-section">
                <div className="purchases-list-heading"><div><span>TRANSACTION HISTORY</span><h2>Every investment, in context.</h2></div><button type="button" onClick={loadPurchases}><RefreshCw size={14} />REFRESH</button></div>
                {error && <div className="purchases-error" role="alert">{error}<button type="button" onClick={loadPurchases}>TRY AGAIN</button></div>}
                {loading ? <div className="purchases-state"><Receipt size={25} /><span>READING YOUR PURCHASE HISTORY...</span></div> : purchases.length === 0 ? <div className="purchases-state purchases-empty"><div><ShoppingBag size={29} /></div><span>NO PURCHASES YET</span><h3>Your history starts with intention.</h3><p>Every recorded purchase will become part of your spending intelligence.</p></div> : <div className="purchase-list">
                    {purchases.map((purchase, index) => <article className="purchase-row" key={purchase.id}>
                        <div className="purchase-row-index">{String(index + 1).padStart(2, "0")}</div>
                        <div className="purchase-row-icon"><ShoppingBag size={17} /></div>
                        <div className="purchase-info"><strong>{purchase.name}</strong><span>{purchase.brand || "Independent piece"}</span></div>
                        <div className="purchase-category"><span>CATEGORY</span><strong>{purchase.category || "—"}</strong></div>
                        <div className="purchase-date"><CalendarDays size={14} /><span>{formatDate(purchase.purchasedAt)}</span></div>
                        <div className="purchase-price"><span>AMOUNT</span><strong>{formatMoney(purchase.price, purchase.currency)}</strong></div>
                        <ArrowUpRight className="purchase-row-arrow" size={16} />
                    </article>)}
                </div>}
            </section>
        </div>
    );
}

export default Purchases;
