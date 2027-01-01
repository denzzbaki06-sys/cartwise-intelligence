import { useMemo, useState } from "react";
import {
    ArrowUpRight,
    BriefcaseBusiness,
    Check,
    CircleAlert,
    Coffee,
    Moon,
    RotateCw,
    Sparkles,
    Sun,
    WandSparkles,
} from "lucide-react";
import api from "../api/axios";
import WardrobeImage from "../components/WardrobeImage";

const seasons = [
    { value: "SPRING", label: "Spring", icon: Sun },
    { value: "SUMMER", label: "Summer", icon: Sun },
    { value: "AUTUMN", label: "Autumn", icon: Coffee },
    { value: "WINTER", label: "Winter", icon: Moon },
];

const occasions = [
    { value: "CASUAL", label: "Casual", icon: Coffee },
    { value: "FORMAL", label: "Formal", icon: BriefcaseBusiness },
    { value: "WORK", label: "Work", icon: BriefcaseBusiness },
    { value: "EVENING", label: "Evening", icon: Moon },
];

const signalMeta = [
    ["seasonCompatibility", "Season", 20, "The selected season is reflected in every eligible piece."],
    ["occasionCompatibility", "Occasion", 20, "The look is evaluated for the moment you selected."],
    ["categoryCompleteness", "Completeness", 20, "A complete outfit foundation is present."],
    ["colorCompatibility", "Color", 15, "Color harmony is measured from your item data."],
    ["wardrobeDiversity", "Diversity", 10, "The combination balances wardrobe categories."],
    ["wearHistory", "Utilization", 10, "Less-worn pieces receive meaningful rotation."],
    ["costEfficiency", "Cost efficiency", 5, "Available cost-per-wear data informs the selection."],
];

function formatMoney(value, currency = "TRY") {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
        return "—";
    }

    return new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: currency || "TRY",
        maximumFractionDigits: 0,
    }).format(Number(value));
}

function clamp(value, maximum) {
    return Math.max(0, Math.min(Number(value) || 0, maximum));
}

export default function AIStylist() {
    const [season, setSeason] = useState("SUMMER");
    const [occasion, setOccasion] = useState("CASUAL");
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [emptyMessage, setEmptyMessage] = useState("");

    const signals = useMemo(() => {
        if (!result?.scoreBreakdown) return [];

        return signalMeta.map(([key, label, maximum, description]) => ({
            key,
            label,
            maximum,
            description,
            score: clamp(result.scoreBreakdown[key], maximum),
        }));
    }, [result]);

    const insight = useMemo(() => {
        const items = result?.items || [];
        const breakdown = result?.scoreBreakdown || {};

        if (items.some((item) => Number(item.wearCount || 0) === 0)) {
            return "THIS LOOK BRINGS AN UNWORN PIECE BACK INTO ROTATION.";
        }
        if (Number(breakdown.wearHistory || 0) >= 8) {
            return "THIS LOOK PRIORITISES PIECES WITH LIGHTER WARDROBE ROTATION.";
        }
        if (Number(breakdown.costEfficiency || 0) > 0) {
            return "YOUR AVAILABLE COST-PER-WEAR DATA SUPPORTS THIS LOOK.";
        }
        if (Number(result?.score || 0) >= 80) {
            return "YOUR WARDROBE HAS A STRONG MATCH FOR THIS MOMENT.";
        }

        return "THIS LOOK IS BUILT FROM YOUR OWN WARDROBE SIGNALS.";
    }, [result]);

    async function styleMe() {
        setLoading(true);
        setError("");
        setEmptyMessage("");

        try {
            const response = await api.post("/stylist/recommend", {
                season,
                occasion,
            });
            setResult(response.data);
        } catch (requestError) {
            setResult(null);
            const message = requestError.response?.data?.message;

            if (requestError.response?.status === 404) {
                setEmptyMessage(
                    message ||
                        "Add a top and bottom, or a dress, plus shoes to create a complete look."
                );
            } else {
                setError(
                    message ||
                        "Your style engine is temporarily unavailable. Please try again."
                );
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="ai-stylist-page">
            <div className="ai-stylist-grid" />
            <div className="ai-stylist-glow ai-stylist-glow-one" />
            <div className="ai-stylist-glow ai-stylist-glow-two" />

            <section className="ai-stylist-hero">
                <div className="ai-stylist-copy">
                    <span className="ai-stylist-kicker"><i />CARTWISE / PERSONAL STYLIST</span>
                    <h1>MEET YOUR<br /><em>STYLE ENGINE.</em></h1>
                    <p>Your wardrobe.<br />Your data.<br />Your style.</p>
                </div>
                <StylistCore loading={loading} score={result?.score} />
            </section>

            <section className="ai-session">
                <div className="ai-session-heading">
                    <div>
                        <span>01 / STYLE SESSION</span>
                        <h2>Set the scene.</h2>
                    </div>
                    <p>Rule-based styling from the pieces you already own.</p>
                </div>

                <ChoiceGroup
                    label="Season"
                    options={seasons}
                    value={season}
                    onChange={setSeason}
                />
                <ChoiceGroup
                    label="Occasion"
                    options={occasions}
                    value={occasion}
                    onChange={setOccasion}
                />

                <div className="ai-session-action">
                    <div>
                        <span>YOUR PRIVATE WARDROBE</span>
                        <strong>{loading ? "Reading your wardrobe..." : "Ready when you are."}</strong>
                    </div>
                    <button type="button" onClick={styleMe} disabled={loading}>
                        {loading ? (
                            <><RotateCw size={17} className="spin" />READING YOUR WARDROBE...</>
                        ) : (
                            <><WandSparkles size={17} />STYLE ME<ArrowUpRight size={16} /></>
                        )}
                    </button>
                </div>
            </section>

            {error && (
                <section className="ai-stylist-error" role="alert">
                    <CircleAlert size={21} />
                    <div><span>STYLE SESSION INTERRUPTED</span><p>{error}</p></div>
                </section>
            )}

            {loading && (
                <section className="ai-stylist-loading">
                    <div className="ai-loading-core"><Sparkles size={25} /></div>
                    <div>
                        <span>READING YOUR WARDROBE...</span>
                        <p>Matching the season, occasion, color and rotation of your pieces.</p>
                    </div>
                </section>
            )}

            {!loading && result && (
                <>
                    <section className="ai-look">
                        <div className="ai-look-heading">
                            <div>
                                <span className="ai-stylist-kicker"><i />02 / YOUR LOOK</span>
                                <h2>A look, <em>made personal.</em></h2>
                            </div>
                            <ScoreRing score={result.score} />
                        </div>
                        <div className="ai-look-layout">
                            <div className="ai-look-items">
                                {(result.items || []).map((item) => (
                                    <StyleItem key={item.id} item={item} />
                                ))}
                            </div>
                            <aside className="ai-look-why">
                                <div className="ai-why-icon"><Sparkles size={17} /></div>
                                <span>WHY THIS LOOK?</span>
                                <h3>Chosen from your wardrobe, with every signal visible.</h3>
                                <div className="ai-reasons">
                                    {(result.reasons || []).map((reason, index) => (
                                        <p key={String(index) + reason}>
                                            <b>{String(index + 1).padStart(2, "0")}</b>{reason}
                                        </p>
                                    ))}
                                </div>
                                <div className="ai-context">
                                    <div><span>SEASON</span><strong>{result.season || season}</strong></div>
                                    <div><span>OCCASION</span><strong>{result.occasion || occasion}</strong></div>
                                </div>
                            </aside>
                        </div>
                    </section>

                    <section className="ai-signal">
                        <div className="ai-signal-heading">
                            <div><span>03 / YOUR STYLE SIGNAL</span><h2>The score, <em>unpacked.</em></h2></div>
                            <p>Every measure is rule-based and derived from your wardrobe records.</p>
                        </div>
                        <div className="ai-signal-grid">
                            {signals.map((signal) => <SignalCard key={signal.key} signal={signal} />)}
                        </div>
                    </section>

                    <section className="ai-insight">
                        <span>WARDROBE INSIGHT</span>
                        <p>{insight}</p>
                        <small>Generated from this recommendation&apos;s score breakdown and item wear history.</small>
                    </section>
                </>
            )}

            {!loading && !result && !error && (
                <section className="ai-stylist-empty">
                    <div><WandSparkles size={27} /></div>
                    <span>{emptyMessage ? "WARDROBE NOT READY" : "STYLE SESSION"}</span>
                    <h2>{emptyMessage ? <>Your closet needs<br />a little more.</> : <>What should<br />I style you for?</>}</h2>
                    <p>{emptyMessage || "Choose a season and occasion, then let your wardrobe speak."}</p>
                </section>
            )}
        </div>
    );
}

function ChoiceGroup({ label, options, value, onChange }) {
    return (
        <div className="ai-choice-group">
            <span>{label.toUpperCase()}</span>
            <div className="ai-choice-options">
                {options.map(({ value: optionValue, label: optionLabel, icon: Icon }) => (
                    <button
                        key={optionValue}
                        type="button"
                        onClick={() => onChange(optionValue)}
                        className={value === optionValue ? "active" : ""}
                    >
                        <Icon size={15} />{optionLabel}
                        {value === optionValue && <Check size={13} />}
                    </button>
                ))}
            </div>
        </div>
    );
}

function StylistCore({ loading, score }) {
    return (
        <div className={loading ? "ai-stylist-core is-loading" : "ai-stylist-core"}>
            <div className="ai-core-ring ai-core-ring-one" />
            <div className="ai-core-ring ai-core-ring-two" />
            <div className="ai-core-ring ai-core-ring-three" />
            <span className="ai-core-tag tag-wardrobe">WARDROBE</span>
            <span className="ai-core-tag tag-style">STYLE</span>
            <span className="ai-core-tag tag-occasion">OCCASION</span>
            <span className="ai-core-tag tag-season">SEASON</span>
            <div className="ai-core-center">
                {loading ? <RotateCw size={29} className="spin" /> : score !== undefined && score !== null ? <><b>{score}</b><small>STYLE SCORE</small></> : <WandSparkles size={31} />}
            </div>
        </div>
    );
}

function ScoreRing({ score }) {
    const safeScore = clamp(score, 100);
    return (
        <div className="ai-score-ring" style={{ "--score": String(safeScore) + "%" }}>
            <div><span>TOTAL SCORE</span><strong>{safeScore}</strong><small>/100</small></div>
        </div>
    );
}

function StyleItem({ item }) {
    const wearCount = Number(item.wearCount || 0);
    return (
        <article className="ai-style-item">
            <div className="ai-style-image">
                <WardrobeImage imageUrl={item.imageUrl} alt={item.name || "Wardrobe item"} fallback={<div className="ai-style-placeholder"><Sparkles size={19} /></div>} />
                <span>{item.category || "WARDROBE"}</span>
            </div>
            <div className="ai-style-copy">
                <span>{item.brand || "YOUR WARDROBE"}</span>
                <h3>{item.name || "Untitled piece"}</h3>
                <p>{item.color || "Color not recorded"}</p>
            </div>
            <div className="ai-style-data">
                <span>WORN <b>{wearCount}×</b></span>
                {item.costPerWear !== null && item.costPerWear !== undefined && (
                    <span>CPW <b>{formatMoney(item.costPerWear, item.currency)}</b></span>
                )}
            </div>
        </article>
    );
}

function SignalCard({ signal }) {
    const percent = signal.maximum ? Math.round((signal.score / signal.maximum) * 100) : 0;
    return (
        <article className="ai-signal-card">
            <div><span>{signal.label}</span><strong>{signal.score}<small>/{signal.maximum}</small></strong></div>
            <div className="ai-signal-meter"><i style={{ width: String(percent) + "%" }} /></div>
            <p>{signal.description}</p>
        </article>
    );
}
