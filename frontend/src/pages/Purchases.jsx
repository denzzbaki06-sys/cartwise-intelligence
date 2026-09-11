import { useEffect, useState } from "react";
import {
    Receipt,
    TrendingUp,
    ShoppingBag,
    ArrowUpRight,
} from "lucide-react";
import api from "../api/axios";

function Purchases() {
    const [purchases, setPurchases] = useState([]);
    const [monthly, setMonthly] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadPurchases();
    }, []);

    async function loadPurchases() {
        try {
            setLoading(true);

            const [purchasesResponse, monthlyResponse] =
                await Promise.all([
                    api.get("/purchases"),
                    api.get("/purchases/monthly-spending"),
                ]);

            setPurchases(purchasesResponse.data);
            setMonthly(monthlyResponse.data);
        } catch (error) {
            console.error("Purchases loading failed:", error);
        } finally {
            setLoading(false);
        }
    }

    const totalSpent = purchases.reduce(
        (sum, purchase) =>
            sum + Number(purchase.price || 0),
        0
    );

    return (
        <div className="purchases-page">

            <section className="purchases-hero">

                <div>
                    <span className="premium-eyebrow">
                        PURCHASE INTELLIGENCE
                    </span>

                    <h1>
                        Every purchase
                        <br />
                        <span>tells a story.</span>
                    </h1>

                    <p>
                        Understand your spending habits and see
                        where your wardrobe investment goes.
                    </p>
                </div>

                <div className="purchases-hero-icon">
                    <Receipt
                        size={48}
                        strokeWidth={1}
                    />
                </div>

            </section>

            <section className="purchase-summary">

                <div className="purchase-summary-card">
                    <div className="summary-icon">
                        <Receipt size={18} />
                    </div>

                    <span>TOTAL PURCHASES</span>

                    <strong>
                        {purchases.length}
                    </strong>

                    <small>
                        recorded transactions
                    </small>
                </div>

                <div className="purchase-summary-card featured">
                    <div className="summary-icon">
                        <TrendingUp size={18} />
                    </div>

                    <span>TOTAL INVESTMENT</span>

                    <strong>
                        {totalSpent.toLocaleString("tr-TR")}
                    </strong>

                    <small>
                        {monthly?.currency || "TRY"}
                    </small>
                </div>

                <div className="purchase-summary-card">
                    <div className="summary-icon">
                        <ShoppingBag size={18} />
                    </div>

                    <span>THIS MONTH</span>

                    <strong>
                        {monthly?.purchaseCount || 0}
                    </strong>

                    <small>
                        purchases
                    </small>
                </div>

            </section>

            <section className="purchases-list-section">

                <div className="section-heading">
                    <div>
                        <span>TRANSACTION HISTORY</span>
                        <h2>Recent purchases.</h2>
                    </div>

                    <button
                        className="refresh-link"
                        onClick={loadPurchases}
                    >
                        Refresh
                        <ArrowUpRight size={14} />
                    </button>
                </div>

                {loading ? (
                    <div className="purchases-state">
                        <Receipt size={25} />
                        <span>Loading purchase history...</span>
                    </div>
                ) : purchases.length === 0 ? (
                    <div className="purchases-state">
                        <Receipt size={30} />

                        <h3>
                            No purchases yet
                        </h3>

                        <p>
                            Your purchase history will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="purchase-list">

                        {purchases.map((purchase) => (
                            <article
                                className="purchase-row"
                                key={purchase.id}
                            >
                                <div className="purchase-row-icon">
                                    <ShoppingBag size={17} />
                                </div>

                                <div className="purchase-info">
                                    <strong>
                                        {purchase.name}
                                    </strong>

                                    <span>
                                        {purchase.brand ||
                                            "Independent"}
                                    </span>
                                </div>

                                <div className="purchase-category">
                                    {purchase.category}
                                </div>

                                <div className="purchase-date">
                                    {purchase.purchasedAt ||
                                        "—"}
                                </div>

                                <div className="purchase-price">
                                    {Number(
                                        purchase.price || 0
                                    ).toLocaleString("tr-TR")}
                                    {" "}
                                    {purchase.currency}
                                </div>

                            </article>
                        ))}

                    </div>
                )}

            </section>

        </div>
    );
}

export default Purchases;