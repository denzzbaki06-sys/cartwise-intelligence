import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowUpRight,
    Heart,
    ShoppingBag,
    Shirt,
    Sparkles,
    TrendingUp,
    Wallet,
    Zap,
    ChevronRight,
} from "lucide-react";
import api from "../api/axios";

function formatMoney(value) {
    if (value === null || value === undefined) return "₺0";

    return new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: "TRY",
        maximumFractionDigits: 0,
    }).format(value);
}

function getUser() {
    try {
        return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
        return {};
    }
}

export default function Dashboard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const user = getUser();
    const firstName = user.firstName || user.name || "Deniz";

    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            try {
                const response = await api.get("/dashboard");

                if (active) {
                    setData(response.data);
                }
            } catch (error) {
                console.error("Dashboard error:", error);
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadDashboard();

        return () => {
            active = false;
        };
    }, []);

    if (loading) {
        return (
            <div className="dashboard-loading">
                <div className="loading-orbit">
                    <div className="loading-core">
                        <Shirt size={30} />
                    </div>
                </div>

                <p>CURATING YOUR WORLD</p>
                <span>Preparing your style intelligence...</span>
            </div>
        );
    }

    const wardrobeCount = data?.wardrobeItemCount ?? 0;
    const wishlistCount = data?.wishlistItemCount ?? 0;
    const purchaseCount = data?.purchaseCount ?? 0;

    const budget = Number(data?.monthlyBudget ?? 0);
    const spent = Number(data?.monthlySpent ?? 0);
    const remaining = Number(data?.remainingBudget ?? 0);
    const usage = Number(data?.budgetUsagePercentage ?? 0);

    return (
        <div className="dashboard">
            <div className="dashboard-noise" />
            <div className="dashboard-grid-bg" />
            <div className="dashboard-glow dashboard-glow-one" />
            <div className="dashboard-glow dashboard-glow-two" />

            <section className="dashboard-hero">
                <div className="hero-copy">
                    <div className="eyebrow">
                        <span className="eyebrow-dot" />
                        CARTWISE INTELLIGENCE
                    </div>

                    <h1>
                        Good to see you,
                        <br />
                        <em>{firstName}.</em>
                    </h1>

                    <p className="hero-description">
                        Your wardrobe, spending and style intelligence
                        are waiting for you.
                    </p>

                    <div className="hero-actions">
                        <Link to="/outfits" className="primary-button">
                            <Sparkles size={17} />
                            Discover my style
                            <ArrowUpRight size={17} />
                        </Link>

                        <Link to="/wardrobe" className="secondary-button">
                            Explore wardrobe
                            <ChevronRight size={16} />
                        </Link>
                    </div>
                </div>

                <div className="fashion-stage">
                    <div className="fashion-ring ring-one" />
                    <div className="fashion-ring ring-two" />
                    <div className="fashion-ring ring-three" />
                    <div className="fashion-pulse" />

                    <div className="fashion-card">
                        <div className="fashion-card-top">
                            <span>01 / STYLE</span>
                            <span>LIVE</span>
                        </div>

                        <div className="fashion-model">
                            <div className="model-head" />
                            <div className="model-neck" />

                            <div className="model-body">
                                <div className="model-left-arm" />
                                <div className="model-right-arm" />
                            </div>

                            <div className="model-waist" />
                            <div className="model-leg left-leg" />
                            <div className="model-leg right-leg" />
                        </div>

                        <div className="fashion-card-bottom">
                            <div>
                                <small>STYLE SIGNAL</small>
                                <strong>CURATED</strong>
                            </div>

                            <Sparkles size={18} />
                        </div>
                    </div>

                    <div className="floating-label label-style">
                        <Sparkles size={14} />

                        <div>
                            <small>STYLE ENGINE</small>
                            <strong>ACTIVE</strong>
                        </div>
                    </div>

                    <div className="floating-label label-score">
                        <span className="score-number">94</span>

                        <div>
                            <small>WARDROBE</small>
                            <strong>SCORE</strong>
                        </div>
                    </div>

                    <div className="orbit-dot dot-one" />
                    <div className="orbit-dot dot-two" />
                    <div className="orbit-dot dot-three" />
                </div>
            </section>

            <section className="dashboard-stats">
                <div className="stat-card">
                    <div className="stat-icon">
                        <Shirt size={19} />
                    </div>

                    <div>
                        <span>WARDROBE</span>
                        <strong>{wardrobeCount}</strong>
                    </div>

                    <div className="stat-arrow">
                        <ArrowUpRight size={16} />
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon">
                        <Heart size={19} />
                    </div>

                    <div>
                        <span>WISHLIST</span>
                        <strong>{wishlistCount}</strong>
                    </div>

                    <div className="stat-arrow">
                        <ArrowUpRight size={16} />
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon">
                        <ShoppingBag size={19} />
                    </div>

                    <div>
                        <span>PURCHASES</span>
                        <strong>{purchaseCount}</strong>
                    </div>

                    <div className="stat-arrow">
                        <ArrowUpRight size={16} />
                    </div>
                </div>

                <div className="stat-card stat-card-highlight">
                    <div className="stat-icon">
                        <Wallet size={19} />
                    </div>

                    <div>
                        <span>MONTHLY SPEND</span>
                        <strong>{formatMoney(spent)}</strong>
                    </div>

                    <div className="stat-trend">
                        <TrendingUp size={15} />
                    </div>
                </div>
            </section>

            <section className="intelligence-section">
                <div className="section-heading">
                    <div>
                        <span>YOUR DATA</span>
                        <h2>Intelligence at a glance.</h2>
                    </div>

                    <Link to="/analytics">
                        View analytics
                        <ArrowUpRight size={15} />
                    </Link>
                </div>

                <div className="intelligence-grid">
                    <div className="intelligence-card budget-card">
                        <div className="card-header">
                            <div>
                                <span>MONTHLY BUDGET</span>
                                <h3>{formatMoney(budget)}</h3>
                            </div>

                            <Wallet size={21} />
                        </div>

                        <div className="budget-visual">
                            <div
                                className="budget-circle"
                                style={{
                                    "--usage": `${Math.max(
                                        0,
                                        Math.min(usage, 100)
                                    )}%`,
                                }}
                            >
                                <div>
                                    <strong>{Math.round(usage)}%</strong>
                                    <span>USED</span>
                                </div>
                            </div>

                            <div className="budget-info">
                                <span>SPENT</span>
                                <strong>{formatMoney(spent)}</strong>

                                <span>REMAINING</span>
                                <strong className="remaining">
                                    {formatMoney(remaining)}
                                </strong>
                            </div>
                        </div>

                        <Link to="/budget" className="card-link">
                            Manage budget
                            <ArrowUpRight size={15} />
                        </Link>
                    </div>

                    <div className="intelligence-card wardrobe-card">
                        <div className="card-header">
                            <div>
                                <span>WARDROBE SIGNAL</span>
                                <h3>Smart insights</h3>
                            </div>

                            <Zap size={21} />
                        </div>

                        <div className="wardrobe-visual">
                            <div className="big-number">
                                {wardrobeCount}
                            </div>

                            <div className="wardrobe-copy">
                                <strong>pieces</strong>

                                <span>
                                    {data?.neverWornItems ??
                                        Math.max(
                                            0,
                                            Math.floor(wardrobeCount * 0.2)
                                        )}
                                    {" "}items haven't been worn recently.
                                </span>
                            </div>
                        </div>

                        <div className="mini-progress">
                            <div />
                        </div>

                        <Link to="/analytics" className="card-link">
                            Analyze wardrobe
                            <ArrowUpRight size={15} />
                        </Link>
                    </div>

                    <div className="intelligence-card ai-card">
                        <div className="ai-background-orbit" />
                        <div className="ai-background-orbit orbit-two" />

                        <div className="ai-content">
                            <div className="ai-badge">
                                <span />
                                AI STYLE ENGINE
                            </div>

                            <h3>
                                What should
                                <br />
                                you wear today?
                            </h3>

                            <p>
                                Let CartWise analyze your wardrobe
                                and build a look for you.
                            </p>

                            <Link to="/outfits" className="ai-button">
                                <Sparkles size={17} />
                                Generate outfit
                            </Link>
                        </div>

                        <div className="ai-symbol">
                            <Sparkles size={28} />
                        </div>
                    </div>
                </div>
            </section>

            <section className="quick-section">
                <div className="section-heading">
                    <div>
                        <span>SHORTCUTS</span>
                        <h2>Make it happen.</h2>
                    </div>
                </div>

                <div className="quick-grid">
                    <Link to="/wardrobe" className="quick-card">
                        <Shirt size={21} />

                        <div>
                            <strong>Add to wardrobe</strong>
                            <span>Keep your closet up to date</span>
                        </div>

                        <ArrowUpRight size={17} />
                    </Link>

                    <Link to="/wishlist" className="quick-card">
                        <Heart size={21} />

                        <div>
                            <strong>Update wishlist</strong>
                            <span>Save your next purchases</span>
                        </div>

                        <ArrowUpRight size={17} />
                    </Link>

                    <Link to="/shopping" className="quick-card">
                        <Zap size={21} />

                        <div>
                            <strong>Shopping intelligence</strong>
                            <span>Find smarter ways to shop</span>
                        </div>

                        <ArrowUpRight size={17} />
                    </Link>

                    <Link to="/analytics" className="quick-card">
                        <TrendingUp size={21} />

                        <div>
                            <strong>View analytics</strong>
                            <span>Understand your patterns</span>
                        </div>

                        <ArrowUpRight size={17} />
                    </Link>
                </div>
            </section>
        </div>
    );
}