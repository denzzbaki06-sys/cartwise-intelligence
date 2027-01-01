import { useMemo, useState } from "react";
import {
    ArrowUpRight, BriefcaseBusiness, Check, Circle, Coffee, Footprints,
    Moon, RotateCw, Shirt, Sparkles, Sun, WandSparkles,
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

const scoreComponentMeta = [
    ["seasonCompatibility", "Season compatibility", 20, "How well each piece suits the selected season."],
    ["occasionCompatibility", "Occasion compatibility", 20, "How naturally the look fits your planned setting."],
    ["categoryCompleteness", "Category completeness", 20, "Whether the outfit has a complete foundation."],
    ["colorCompatibility", "Color compatibility", 15, "The harmony between the colors in this look."],
    ["wardrobeDiversity", "Wardrobe diversity", 10, "A balanced mix of wardrobe categories."],
    ["wearHistory", "Wear history", 10, "Gives less-worn pieces a chance to be styled."],
    ["costEfficiency", "Cost efficiency", 5, "Value based on available cost-per-wear data."],
];

function formatMoney(value, currency = "TRY") {
    if (value === null || value === undefined) return "—";
    return new Intl.NumberFormat("tr-TR", {
        style: "currency", currency: currency || "TRY", maximumFractionDigits: 0,
    }).format(Number(value));
}

function OutfitRecommendations() {
    const [season, setSeason] = useState("SUMMER");
    const [occasion, setOccasion] = useState("CASUAL");
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [emptyMessage, setEmptyMessage] = useState("");

    const scoreComponents = useMemo(() => {
        if (!result?.scoreBreakdown) return [];
        return scoreComponentMeta.map(([key, label, maximum, description]) => ({
            key, label, maximum, description,
            score: Number(result.scoreBreakdown[key] || 0),
        }));
    }, [result]);

    async function generateOutfit() {
        setLoading(true);
        setError("");
        setEmptyMessage("");
        try {
            const response = await api.post("/outfits/recommend", { season, occasion });
            setResult(response.data);
        } catch (requestError) {
            console.error("Outfit recommendation failed:", requestError);
            setResult(null);
            const message = requestError.response?.data?.message;

            if (requestError.response?.status === 404) {
                setEmptyMessage(
                    message ||
                    "Add a top and bottom, or a dress, plus shoes to create a look."
                );
            } else {
                setError(
                    message ||
                    "We could not create a look right now. Please try again."
                );
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="stylist-page">
            <div className="stylist-noise" />
            <div className="stylist-grid-background" />
            <div className="stylist-glow stylist-glow-one" />
            <div className="stylist-glow stylist-glow-two" />

            <section className="stylist-hero">
                <div className="stylist-hero-copy">
                    <div className="stylist-eyebrow"><span />CARTWISE AI STYLIST</div>
                    <h1>YOUR PERSONAL<br /><em>STYLE ENGINE</em></h1>
                    <p>An outfit recommendation built from your own wardrobe.</p>
                </div>
                <StyleOrbit loading={loading} score={result?.score} />
            </section>

            <section className="stylist-controls">
                <div className="stylist-controls-heading">
                    <div>
                        <span>01 / SET THE CONTEXT</span>
                        <h2>Dress for the moment.</h2>
                    </div>
                    <div className="stylist-live-status"><span />ENGINE READY</div>
                </div>

                <ControlGroup label="Season" options={seasons} value={season} onChange={setSeason} />
                <ControlGroup label="Occasion" options={occasions} value={occasion} onChange={setOccasion} />

                <div className="stylist-generate-row">
                    <div>
                        <span>YOUR PRIVATE COLLECTION</span>
                        <strong>{loading ? "Reading your wardrobe signals..." : "Ready to compose your next look."}</strong>
                    </div>
                    <button type="button" className="stylist-generate-button" onClick={generateOutfit} disabled={loading}>
                        {loading ? <><RotateCw size={17} className="spin" />ANALYZING YOUR WARDROBE...</> : <><Sparkles size={17} />GENERATE LOOK<ArrowUpRight size={16} /></>}
                    </button>
                </div>
            </section>

            {error && (
                <section className="stylist-error" role="alert">
                    <span>LOOK UNAVAILABLE</span><p>{error}</p>
                </section>
            )}

            {loading && (
                <section className="stylist-loading-card">
                    <div className="stylist-loading-orbit"><WandSparkles size={26} /></div>
                    <div>
                        <span>ANALYZING YOUR WARDROBE...</span>
                        <p>Matching season, occasion, color and wardrobe rotation.</p>
                    </div>
                </section>
            )}

            {!loading && result && (
                <>
                    <section className="look-result">
                        <div className="look-result-heading">
                            <div>
                                <div className="stylist-eyebrow"><span />RECOMMENDED LOOK</div>
                                <h2>A look with<br /><em>intention.</em></h2>
                            </div>
                            <ScoreOrbit score={result.score} />
                        </div>

                        <div className="look-editorial-grid">
                            <div className="look-items">
                                {result.items?.map((item) => <LookItem key={item.id} item={item} />)}
                            </div>

                            <aside className="look-explanation">
                                <div className="explanation-icon"><Sparkles size={18} /></div>
                                <span>WHY THIS LOOK?</span>
                                <h3>Curated from your wardrobe, not invented for it.</h3>
                                <div className="explanation-list">
                                    {result.reasons?.map((reason, index) => (
                                        <div key={reason}>
                                            <span>{String(index + 1).padStart(2, "0")}</span>
                                            <p>{reason}</p>
                                        </div>
                                    ))}
                                </div>
                                <div className="look-context">
                                    <div><span>SEASON</span><strong>{result.season}</strong></div>
                                    <div><span>OCCASION</span><strong>{result.occasion}</strong></div>
                                </div>
                            </aside>
                        </div>
                    </section>

                    <section className="score-breakdown">
                        <div className="score-breakdown-heading">
                            <div><span>STYLE INTELLIGENCE</span><h2>The score, explained.</h2></div>
                            <p>Every recommendation is rule-based, traceable and built from your own data.</p>
                        </div>
                        <div className="score-component-grid">
                            {scoreComponents.map((component) => <ScoreComponent key={component.key} component={component} />)}
                        </div>
                    </section>
                </>
            )}

            {!loading && !result && !error && (
                <section className="stylist-empty">
                    <div className="stylist-empty-symbol"><Sparkles size={26} /></div>
                    <span>{emptyMessage ? "WARDROBE NOT READY" : "YOUR NEXT LOOK"}</span>
                    <h3>
                        {emptyMessage ? <>Your closet needs<br />a little more.</> : <>Give your closet<br />a direction.</>}
                    </h3>
                    <p>{emptyMessage || "Select a season and occasion, then let your own wardrobe do the talking."}</p>
                </section>
            )}
        </div>
    );
}

function ControlGroup({ label, options, value, onChange }) {
    return (
        <div className="stylist-control-group">
            <span>{label.toUpperCase()}</span>
            <div className="stylist-segmented-control">
                {options.map(({ value: optionValue, label: optionLabel, icon: Icon }) => (
                    <button key={optionValue} type="button" className={value === optionValue ? "stylist-segment active" : "stylist-segment"} onClick={() => onChange(optionValue)}>
                        <Icon size={15} />{optionLabel}
                        {value === optionValue && <Check size={13} className="segment-check" />}
                    </button>
                ))}
            </div>
        </div>
    );
}

function StyleOrbit({ loading, score }) {
    return (
        <div className={loading ? "style-orbit loading" : "style-orbit"}>
            <div className="style-orbit-ring orbit-ring-one" />
            <div className="style-orbit-ring orbit-ring-two" />
            <div className="style-orbit-ring orbit-ring-three" />
            <div className="style-orbit-chip chip-one">COLOR</div>
            <div className="style-orbit-chip chip-two">CONTEXT</div>
            <div className="style-orbit-chip chip-three">ROTATION</div>
            <div className="style-orbit-core">
                {loading ? <RotateCw size={30} className="spin" /> : score ? <><strong>{score}</strong><span>STYLE SCORE</span></> : <WandSparkles size={31} />}
            </div>
        </div>
    );
}

function ScoreOrbit({ score }) {
    return (
        <div className="look-score-orbit" style={{ "--score": String(Math.max(0, Math.min(score || 0, 100))) + "%" }}>
            <div><span>TOTAL SCORE</span><strong>{score}</strong><small>/100</small></div>
        </div>
    );
}

function LookItem({ item }) {
    const wearCount = Number(item.wearCount || 0);
    return (
        <article className="look-item">
            <div className="look-item-image">
                <WardrobeImage imageUrl={item.imageUrl} alt={item.name} fallback={<ItemPlaceholder category={item.category} />} />
                <span>{item.category || "WARDROBE"}</span>
            </div>
            <div className="look-item-copy">
                <div><span>{item.brand || "YOUR WARDROBE"}</span><h3>{item.name}</h3></div>
                <strong>{item.purchasePrice !== null ? formatMoney(item.purchasePrice, item.currency) : "—"}</strong>
            </div>
            <div className="look-item-meta">
                <span>WORN {wearCount}×</span>
                {item.costPerWear !== null && <span>COST / WEAR {formatMoney(item.costPerWear, item.currency)}</span>}
                {item.color && <span>{item.color}</span>}
            </div>
        </article>
    );
}

function ItemPlaceholder({ category }) {
    const Icon = category === "SHOES" ? Footprints : category === "DRESS" ? Circle : Shirt;
    return <div className="look-item-placeholder"><Icon size={52} strokeWidth={0.8} /></div>;
}

function ScoreComponent({ component }) {
    const percentage = Math.round((component.score / component.maximum) * 100);
    return (
        <article className="score-component-card">
            <div className="score-component-top">
                <span>{component.label}</span>
                <strong>{component.score}<small>/{component.maximum}</small></strong>
            </div>
            <div className="score-progress"><span style={{ width: String(percentage) + "%" }} /></div>
            <p>{component.description}</p>
        </article>
    );
}

export default OutfitRecommendations;
