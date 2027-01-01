import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Boxes, Plus, Search, ShoppingBag, SlidersHorizontal, Trash2 } from "lucide-react";
import api from "../api/axios";
import { canManageCatalogue } from "../api/cataloguePermissions.js";

const productCategories = ["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "SHOES", "BAG", "ACCESSORY", "OTHER"];
const emptyProduct = { name: "", brand: "", category: "TOP", color: "", currentPrice: "", currency: "TRY", imageUrl: "" };

function formatMoney(value, currency = "TRY") {
    return new Intl.NumberFormat("tr-TR", { style: "currency", currency: currency || "TRY", maximumFractionDigits: 0 }).format(Number(value || 0));
}

function Products() {
    const [products, setProducts] = useState([]);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("ALL");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [canManage, setCanManage] = useState(false);
    const [adding, setAdding] = useState(false);
    const [saving, setSaving] = useState(false);
    const [draft, setDraft] = useState(emptyProduct);
    const [formError, setFormError] = useState("");

    useEffect(() => {
        loadProducts();
        const controller = new AbortController();
        api.get("/users/me", { signal: controller.signal })
            .then(({ data }) => setCanManage(canManageCatalogue(data?.role)))
            .catch(() => { if (!controller.signal.aborted) setCanManage(false); });
        return () => controller.abort();
    }, []);

    function updateDraft(event) {
        setDraft((current) => ({ ...current, [event.target.name]: event.target.value }));
    }

    async function createProduct(event) {
        event.preventDefault();
        if (!canManage || saving) return;
        setSaving(true);
        setFormError("");
        try {
            const { data } = await api.post("/products", {
                ...draft, name: draft.name.trim(), currency: draft.currency.toUpperCase(),
                currentPrice: Number(draft.currentPrice), imageUrl: draft.imageUrl.trim() || null,
            });
            setProducts((current) => [data, ...current]);
            setDraft(emptyProduct);
            setAdding(false);
        } catch (requestError) {
            if (requestError.response?.status === 403) {
                setCanManage(false);
                setAdding(false);
                setError("Catalogue editing is restricted to authorised staff.");
            } else {
                setFormError("This product could not be added. Check the fields and try again.");
            }
        } finally {
            setSaving(false);
        }
    }

    async function loadProducts() {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/products");
            setProducts(response.data);
        } catch (requestError) {
            console.error("Products loading failed:", requestError);
            setError("Your product catalogue could not be loaded. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    async function deleteProduct(id) {
        if (!canManage || !window.confirm("Remove this product from the shared catalogue?")) return;
        try {
            await api.delete(`/products/${id}`);
            setProducts((current) => current.filter((product) => product.id !== id));
        } catch (requestError) {
            console.error("Product deletion failed:", requestError);
            if (requestError.response?.status === 403) {
                setCanManage(false);
                setError("Catalogue editing is restricted to authorised staff.");
            } else setError("This product could not be removed. Please try again.");
        }
    }

    const categories = useMemo(() => ["ALL", ...new Set(products.map((product) => product.category).filter(Boolean))], [products]);
    const filteredProducts = useMemo(() => {
        const value = search.trim().toLowerCase();
        return products.filter((product) => {
            const matchesSearch = !value || [product.name, product.brand, product.category, product.color].filter(Boolean).some((field) => String(field).toLowerCase().includes(value));
            return matchesSearch && (category === "ALL" || product.category === category);
        });
    }, [products, search, category]);

    const totalValue = products.reduce((sum, product) => sum + Number(product.currentPrice || 0), 0);

    return (
        <div className="products-page">
            <div className="products-grid-bg" />
            <div className="products-glow products-glow-one" />
            <div className="products-glow products-glow-two" />

            <section className="products-hero">
                <div className="products-hero-copy">
                    <span className="products-eyebrow"><i />PRODUCT INTELLIGENCE</span>
                    <h1>Your product<br /><em>universe.</em></h1>
                    <p>Track products, prices and purchase signals from one intelligent workspace.</p>
                </div>
                <div className="products-hero-orbit" aria-hidden="true">
                    <div className="products-orbit-ring products-orbit-ring-one" />
                    <div className="products-orbit-ring products-orbit-ring-two" />
                    <div className="products-orbit-core"><Boxes size={27} strokeWidth={1.2} /><span>CATALOGUE</span></div>
                    <span className="products-orbit-chip products-orbit-chip-one">PRICE SIGNALS</span>
                    <span className="products-orbit-chip products-orbit-chip-two">{products.length} PIECES</span>
                </div>
            </section>

            <section className="products-metrics">
                <article><span>PRODUCT UNIVERSE</span><strong>{products.length}</strong><small>tracked pieces</small></article>
                <article className="products-metric-featured"><span>CATALOGUE VALUE</span><strong>{formatMoney(totalValue)}</strong><small>current listed prices</small></article>
                <article><span>CATEGORIES</span><strong>{Math.max(categories.length - 1, 0)}</strong><small>represented collections</small></article>
            </section>

            <section className="products-toolbar">
                <div className="products-search"><Search size={17} /><input type="search" placeholder="Search name, brand, category..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
                <label className="products-filter"><SlidersHorizontal size={15} /><span>FILTER</span><select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((entry) => <option key={entry} value={entry}>{entry === "ALL" ? "All categories" : entry}</option>)}</select></label>
                {canManage && <button className="products-add-button" type="button" onClick={() => setAdding(true)}><Plus size={16} />ADD PRODUCT</button>}
            </section>

            {canManage && adding && (
                <section className="wardrobe-add-panel" aria-label="Add catalogue product">
                    <div className="wardrobe-add-panel-heading">
                        <div><h2>Add a product.</h2><p>This piece will be visible to everyone in the shared catalogue.</p></div>
                    </div>
                    <form className="wardrobe-add-form" onSubmit={createProduct}>
                        <label className="wardrobe-add-name"><span>PRODUCT NAME</span><input name="name" value={draft.name} onChange={updateDraft} maxLength={200} required /></label>
                        <label><span>BRAND</span><input name="brand" value={draft.brand} onChange={updateDraft} maxLength={100} /></label>
                        <label><span>CATEGORY</span><select name="category" value={draft.category} onChange={updateDraft}>{productCategories.map((entry) => <option key={entry}>{entry}</option>)}</select></label>
                        <label><span>COLOR</span><input name="color" value={draft.color} onChange={updateDraft} maxLength={100} /></label>
                        <label><span>PRICE</span><input name="currentPrice" type="number" min="0" max="9999999999.99" step="0.01" value={draft.currentPrice} onChange={updateDraft} required /></label>
                        <label><span>CURRENCY</span><input name="currency" pattern="[A-Za-z]{3}" maxLength={3} value={draft.currency} onChange={updateDraft} required /></label>
                        <label className="wardrobe-add-name"><span>IMAGE URL (OPTIONAL)</span><input type="url" name="imageUrl" value={draft.imageUrl} onChange={updateDraft} maxLength={1000} /></label>
                        {formError && <p className="wardrobe-add-error" role="alert">{formError}</p>}
                        <div className="wardrobe-add-actions">
                            <button type="button" onClick={() => { setAdding(false); setFormError(""); }} disabled={saving}>CANCEL</button>
                            <button type="submit" disabled={saving}>{saving ? "SAVING..." : "ADD PRODUCT"}</button>
                        </div>
                    </form>
                </section>
            )}

            <section className="products-collection-heading"><div><span>YOUR PRODUCT INDEX</span><h2>{search || category !== "ALL" ? "Matching pieces." : "The pieces you are watching."}</h2></div><span>{filteredProducts.length} VISIBLE</span></section>

            {error && <div className="products-error" role="alert">{error}<button type="button" onClick={loadProducts}>TRY AGAIN</button></div>}

            {loading ? (
                <div className="products-state"><ShoppingBag size={25} /><span>CURATING YOUR CATALOGUE...</span></div>
            ) : filteredProducts.length === 0 ? (
                <div className="products-state products-empty"><div><ShoppingBag size={29} /></div><span>{search || category !== "ALL" ? "NO MATCHING PRODUCTS" : "NO PRODUCTS YET"}</span><h3>{search || category !== "ALL" ? "Try another point of view." : "Your product universe starts here."}</h3><p>{search || category !== "ALL" ? "Adjust your search or category filter to see more pieces." : canManage ? "Add a product to begin tracking prices and purchase signals." : "New catalogue pieces will appear here when staff add them."}</p></div>
            ) : (
                <section className="products-grid">
                    {filteredProducts.map((product) => (
                        <article className="product-card" key={product.id}>
                            <div className="product-image">
                                {product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : <div className="product-image-placeholder"><ShoppingBag size={34} strokeWidth={1} /><span>PRODUCT</span></div>}
                                <div className="product-image-overlay" />
                                <span className="product-category">{product.category || "UNSORTED"}</span>
                                {canManage && <button className="product-delete" type="button" onClick={() => deleteProduct(product.id)} title={`Delete ${product.name}`} aria-label={`Delete ${product.name}`}><Trash2 size={14} /></button>}
                            </div>
                            <div className="product-card-body">
                                <span className="product-brand">{product.brand || "INDEPENDENT"}</span>
                                <h3>{product.name}</h3>
                                <div className="product-card-meta"><span>{product.color || "COLOR NOT SET"}</span><strong>{formatMoney(product.currentPrice, product.currency)}</strong></div>
                                <div className="product-card-footer"><span>PRICE WATCH</span><ArrowUpRight size={15} /></div>
                            </div>
                        </article>
                    ))}
                </section>
            )}
        </div>
    );
}

export default Products;
