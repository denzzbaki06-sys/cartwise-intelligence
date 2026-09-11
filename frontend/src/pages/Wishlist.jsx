import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, ExternalLink, Heart, Plus, Sparkles, Tag, Target, Trash2 } from "lucide-react";
import api from "../api/axios";

const categories = ["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "SHOES"];
function formatMoney(value, currency = "TRY") { return value === null || value === undefined || value === "" ? "—" : new Intl.NumberFormat("tr-TR", { style: "currency", currency: currency || "TRY", maximumFractionDigits: 0 }).format(Number(value)); }

function Wishlist() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [error, setError] = useState("");
    const [form, setForm] = useState({ name: "", brand: "", category: "TOP", color: "", targetPrice: "", currentPrice: "", currency: "TRY", productUrl: "" });

    useEffect(() => { loadWishlist(); }, []);
    async function loadWishlist() {
        try { setLoading(true); setError(""); const response = await api.get("/wishlist"); setItems(response.data); }
        catch (requestError) { console.error("Wishlist loading failed:", requestError); setError("Your saved collection could not be loaded. Please try again."); }
        finally { setLoading(false); }
    }
    async function addItem(event) {
        event.preventDefault();
        try {
            setError("");
            await api.post("/wishlist", { ...form, targetPrice: form.targetPrice ? Number(form.targetPrice) : null, currentPrice: form.currentPrice ? Number(form.currentPrice) : null });
            setForm({ name: "", brand: "", category: "TOP", color: "", targetPrice: "", currentPrice: "", currency: "TRY", productUrl: "" });
            setShowForm(false);
            await loadWishlist();
        } catch (requestError) { console.error("Wishlist item creation failed:", requestError); setError("This piece could not be saved. Please try again."); }
    }

    const reached = items.filter((item) => item.targetReached).length;
    const estimatedValue = useMemo(() => items.reduce((sum, item) => sum + Number(item.currentPrice ?? item.targetPrice ?? 0), 0), [items]);
    const currency = items.find((item) => item.currency)?.currency || "TRY";

    return <div className="wishlist-page">
        <div className="wishlist-grid-bg" /><div className="wishlist-glow wishlist-glow-one" /><div className="wishlist-glow wishlist-glow-two" />
        <section className="wishlist-hero">
            <div><span className="wishlist-eyebrow"><Heart size={13} />CURATED WISHLIST</span><h1>Save now.<br /><em>Decide smarter.</em></h1><p>Keep future purchases in one place and turn desire into better decisions.</p></div>
            <div className="wishlist-hero-orbit" aria-hidden="true"><div className="wishlist-orbit-ring wishlist-orbit-ring-one" /><div className="wishlist-orbit-ring wishlist-orbit-ring-two" /><div className="wishlist-orbit-core"><Heart size={27} strokeWidth={1.2} /><span>SAVED</span></div><span className="wishlist-orbit-chip wishlist-orbit-chip-one">{items.length} PIECES</span><span className="wishlist-orbit-chip wishlist-orbit-chip-two">{reached} TARGETS</span></div>
        </section>
        <section className="wishlist-metrics"><article><span>SAVED PIECES</span><strong>{items.length}</strong><small>in your collection</small></article><article className="wishlist-metric-featured"><span>ESTIMATED VALUE</span><strong>{formatMoney(estimatedValue, currency)}</strong><small>from listed current prices</small></article><article><span>TARGETS REACHED</span><strong>{reached}</strong><small>ready for a second look</small></article></section>
        <section className="wishlist-toolbar"><div><span>YOUR CURATED COLLECTION</span><h2>Pieces worth waiting for.</h2></div><button className="wishlist-add-button" type="button" onClick={() => setShowForm((current) => !current)}><Plus size={16} />{showForm ? "CLOSE FORM" : "ADD A PIECE"}</button></section>
        {showForm && <form className="wishlist-form" onSubmit={addItem}>
            <div className="wishlist-form-header"><div><span>NEW WISHLIST ITEM</span><h2>Add something you are watching.</h2></div><Sparkles size={21} /></div>
            <div className="wishlist-form-grid">
                <label><span>Product name</span><input placeholder="Product name" value={form.name} required onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                <label><span>Brand</span><input placeholder="Brand" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} /></label>
                <label><span>Category</span><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((entry) => <option key={entry}>{entry}</option>)}</select></label>
                <label><span>Color</span><input placeholder="Color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} /></label>
                <label><span>Current price</span><input type="number" step="0.01" placeholder="Current price" value={form.currentPrice} onChange={(event) => setForm({ ...form, currentPrice: event.target.value })} /></label>
                <label><span>Target price</span><input type="number" step="0.01" placeholder="Target price" value={form.targetPrice} onChange={(event) => setForm({ ...form, targetPrice: event.target.value })} /></label>
                <label className="wishlist-url-field"><span>Product URL</span><input placeholder="Product URL" value={form.productUrl} onChange={(event) => setForm({ ...form, productUrl: event.target.value })} /></label>
            </div>
            <button className="wishlist-submit">SAVE TO WISHLIST <ArrowUpRight size={16} /></button>
        </form>}
        {error && <div className="wishlist-error" role="alert">{error}<button type="button" onClick={loadWishlist}>TRY AGAIN</button></div>}
        {loading ? <div className="wishlist-state"><Heart size={25} /><span>CURATING YOUR SAVED PIECES...</span></div> : items.length === 0 ? <div className="wishlist-state wishlist-empty"><div><Heart size={29} /></div><span>NOTHING SAVED YET</span><h3>Your wishlist is waiting for its first piece.</h3><p>Save the pieces you are considering and let price signals guide the moment to buy.</p></div> : <section className="wishlist-grid">
            {items.map((item) => <article className="wishlist-card" key={item.id}>
                <div className="wishlist-image"><div className="wishlist-image-art"><Tag size={30} strokeWidth={1} /><span>{item.color || "CURATED"}</span></div><div className="wishlist-image-overlay" /><span className="wishlist-category">{item.category}</span>{item.targetReached && <span className="target-badge"><Target size={11} />TARGET REACHED</span>}<Heart className="wishlist-heart" size={17} fill="currentColor" /></div>
                <div className="wishlist-card-body"><span className="wishlist-brand">{item.brand || "INDEPENDENT PIECE"}</span><h3>{item.name}</h3><div className="wishlist-price-row"><div><small>CURRENT</small><strong>{formatMoney(item.currentPrice, item.currency)}</strong></div><div><small>TARGET</small><strong>{formatMoney(item.targetPrice, item.currency)}</strong></div></div><div className="wishlist-actions">{item.productUrl ? <a href={item.productUrl} target="_blank" rel="noreferrer">VIEW PRODUCT <ExternalLink size={13} /></a> : <span>PRICE WATCH ACTIVE</span>}<button type="button" title="Remove item"><Trash2 size={15} /></button></div></div>
            </article>)}
        </section>}
    </div>;
}

export default Wishlist;
