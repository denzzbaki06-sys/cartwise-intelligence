import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    ChevronDown,
    Circle,
    Footprints,
    Heart,
    Plus,
    ImagePlus,
    Search,
    Shirt,
    SlidersHorizontal,
    Sparkles,
    TrendingDown,
    X,
} from "lucide-react";
import api, { backendOrigin } from "../api/axios";

const categories = [
    "ALL",
    "TOP",
    "BOTTOM",
    "DRESS",
    "OUTERWEAR",
    "SHOES",
];

const wardrobeSeasons = ["SPRING", "SUMMER", "AUTUMN", "WINTER"];

const initialWardrobeForm = {
    name: "",
    brand: "",
    category: "TOP",
    color: "",
    size: "",
    season: "SUMMER",
    purchasePrice: "",
    currency: "TRY",
    purchaseDate: "",
};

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

function normalize(value) {
    return String(value || "").trim().toLowerCase();
}

function getRequestMessage(error, fallback) {
    const data = error.response?.data;

    if (typeof data === "string") return data;
    if (data?.message) return data.message;

    if (data?.errors && typeof data.errors === "object") {
        const firstError = Object.values(data.errors).flat()[0];
        if (firstError) return String(firstError);
    }

    return fallback;
}

function resolveImageUrl(imageUrl) {
    if (!imageUrl) return "";
    if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
    return imageUrl.startsWith("/")
        ? backendOrigin + imageUrl
        : backendOrigin + "/" + imageUrl;
}

function Wardrobe() {
    const [items, setItems] = useState([]);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("ALL");
    const [season, setSeason] = useState("ALL");
    const [brand, setBrand] = useState("ALL");
    const [favorites, setFavorites] = useState([]);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [addOpen, setAddOpen] = useState(false);
    const [addForm, setAddForm] = useState(initialWardrobeForm);
    const [adding, setAdding] = useState(false);
    const [addError, setAddError] = useState("");

    useEffect(() => {
        let active = true;

        async function loadWardrobe() {
            try {
                const response = await api.get("/wardrobe");

                if (active) {
                    setItems(Array.isArray(response.data) ? response.data : []);
                }
            } catch (error) {
                console.error("Wardrobe could not be loaded:", error);

                if (active) {
                    setItems([]);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadWardrobe();

        return () => {
            active = false;
        };
    }, []);

    const brands = useMemo(() => {
        return [
            "ALL",
            ...new Set(
                items
                    .map((item) => item.brand)
                    .filter(Boolean)
                    .sort((first, second) =>
                        first.localeCompare(second, "tr")
                    )
            ),
        ];
    }, [items]);

    const seasons = useMemo(() => {
        return [
            "ALL",
            ...new Set(
                items
                    .map((item) => item.season)
                    .filter(Boolean)
                    .sort((first, second) =>
                        first.localeCompare(second, "tr")
                    )
            ),
        ];
    }, [items]);

    const filteredItems = useMemo(() => {
        const query = normalize(search);

        return items.filter((item) => {
            const matchesSearch =
                !query ||
                normalize(item.name).includes(query) ||
                normalize(item.brand).includes(query) ||
                normalize(item.category).includes(query);

            const matchesCategory =
                category === "ALL" ||
                normalize(item.category) === normalize(category);

            const matchesSeason =
                season === "ALL" ||
                normalize(item.season) === normalize(season);

            const matchesBrand =
                brand === "ALL" ||
                normalize(item.brand) === normalize(brand);

            return (
                matchesSearch &&
                matchesCategory &&
                matchesSeason &&
                matchesBrand
            );
        });
    }, [items, search, category, season, brand]);

    const statistics = useMemo(() => {
        const totalValue = items.reduce(
            (sum, item) => sum + Number(item.purchasePrice || 0),
            0
        );

        const totalWears = items.reduce(
            (sum, item) => sum + Number(item.wearCount || 0),
            0
        );

        const neverWorn = items.filter(
            (item) => Number(item.wearCount || 0) === 0
        ).length;

        return {
            totalValue,
            totalWears,
            neverWorn,
            averageCostPerWear:
                totalWears > 0 ? totalValue / totalWears : 0,
        };
    }, [items]);

    function toggleFavorite(itemId) {
        setFavorites((currentFavorites) =>
            currentFavorites.includes(itemId)
                ? currentFavorites.filter((id) => id !== itemId)
                : [...currentFavorites, itemId]
        );
    }

    function updateItem(updatedItem) {
        setItems((currentItems) =>
            currentItems.map((item) =>
                item.id === updatedItem.id ? updatedItem : item
            )
        );
    }

    function resetFilters() {
        setSearch("");
        setCategory("ALL");
        setSeason("ALL");
        setBrand("ALL");
    }

    function openAddForm() {
        setAddError("");
        setAddOpen(true);
    }

    function closeAddForm() {
        if (adding) return;
        setAddError("");
        setAddOpen(false);
    }

    function updateAddField(event) {
        const { name, value } = event.target;
        setAddForm((current) => ({ ...current, [name]: value }));
    }

    async function addWardrobeItem(event) {
        event.preventDefault();

        if (adding) return;

        const purchasePrice = addForm.purchasePrice.trim();
        const payload = {
            name: addForm.name.trim(),
            brand: addForm.brand.trim() || null,
            category: addForm.category.toUpperCase(),
            color: addForm.color.trim() || null,
            size: addForm.size.trim() || null,
            season: addForm.season.toUpperCase(),
            purchasePrice: purchasePrice ? Number(purchasePrice) : null,
            currency: addForm.currency.trim().toUpperCase() || null,
            purchaseDate: addForm.purchaseDate || null,
            imageUrl: null,
        };

        setAdding(true);
        setAddError("");

        try {
            const response = await api.post("/wardrobe", payload);
            const createdItem = response.data;

            setItems((currentItems) => [createdItem, ...currentItems]);
            setAddForm(initialWardrobeForm);
            resetFilters();
            setAddOpen(false);
        } catch (error) {
            console.error("Wardrobe item creation failed:", error);
            setAddError(
                getRequestMessage(
                    error,
                    "This item could not be added. Please check the details and try again."
                )
            );
        } finally {
            setAdding(false);
        }
    }

    const hasActiveFilters =
        search ||
        category !== "ALL" ||
        season !== "ALL" ||
        brand !== "ALL";

    return (
        <div className="wardrobe-page">
            <div className="wardrobe-noise" />
            <div className="wardrobe-grid-background" />

            <section className="wardrobe-hero">
                <div className="wardrobe-hero-copy">
                    <div className="eyebrow">
                        <span className="eyebrow-dot" />
                        YOUR DIGITAL CLOSET
                    </div>

                    <h1>YOUR DIGITAL<br /><em>WARDROBE.</em></h1>

                    <p>
                        Every piece.<br />
                        One intelligent wardrobe.
                    </p>
                </div>

                <div className="wardrobe-hero-actions">
                    <div className="wardrobe-hero-count">
                        <span>CURATED PIECES</span>
                        <strong>{items.length}</strong>
                    </div>

                    <button
                        type="button"
                        className="wardrobe-add-button"
                        onClick={openAddForm}
                    >
                        <Plus size={17} />
                        Add item
                    </button>
                </div>
            </section>

            {addOpen && (
                <section className="wardrobe-add-panel">
                    <div className="wardrobe-add-panel-heading">
                        <div>
                            <span>NEW DIGITAL PIECE</span>
                            <h2>Add to your wardrobe.</h2>
                            <p>Start with the piece. You can add a photo after it is saved.</p>
                        </div>

                        <button
                            type="button"
                            className="wardrobe-add-close"
                            onClick={closeAddForm}
                            disabled={adding}
                            aria-label="Close add wardrobe item form"
                        >
                            <X size={17} />
                        </button>
                    </div>

                    <form className="wardrobe-add-form" onSubmit={addWardrobeItem}>
                        <label className="wardrobe-add-name">
                            <span>PIECE NAME *</span>
                            <input
                                name="name"
                                value={addForm.name}
                                onChange={updateAddField}
                                placeholder="e.g. Black wool blazer"
                                maxLength={200}
                                required
                            />
                        </label>

                        <label>
                            <span>BRAND</span>
                            <input name="brand" value={addForm.brand} onChange={updateAddField} maxLength={100} />
                        </label>

                        <label>
                            <span>CATEGORY *</span>
                            <select name="category" value={addForm.category} onChange={updateAddField}>
                                {categories.filter((item) => item !== "ALL").map((item) => <option key={item}>{item}</option>)}
                            </select>
                        </label>

                        <label>
                            <span>SEASON *</span>
                            <select name="season" value={addForm.season} onChange={updateAddField}>
                                {wardrobeSeasons.map((item) => <option key={item}>{item}</option>)}
                            </select>
                        </label>

                        <label>
                            <span>COLOR</span>
                            <input name="color" value={addForm.color} onChange={updateAddField} maxLength={100} />
                        </label>

                        <label>
                            <span>SIZE</span>
                            <input name="size" value={addForm.size} onChange={updateAddField} maxLength={50} />
                        </label>

                        <label>
                            <span>PURCHASE PRICE</span>
                            <input name="purchasePrice" type="number" min="0" step="0.01" value={addForm.purchasePrice} onChange={updateAddField} />
                        </label>

                        <label>
                            <span>CURRENCY</span>
                            <select name="currency" value={addForm.currency} onChange={updateAddField}>
                                <option>TRY</option><option>EUR</option><option>USD</option>
                            </select>
                        </label>

                        <label>
                            <span>PURCHASE DATE</span>
                            <input name="purchaseDate" type="date" value={addForm.purchaseDate} onChange={updateAddField} />
                        </label>

                        {addError && <p className="wardrobe-add-error" role="alert">{addError}</p>}

                        <div className="wardrobe-add-actions">
                            <button type="button" onClick={closeAddForm} disabled={adding}>CANCEL</button>
                            <button type="submit" disabled={adding}>{adding ? "ADDING..." : <><Plus size={15} />ADD ITEM</>}</button>
                        </div>
                    </form>
                </section>
            )}

            <section className="wardrobe-stats">
                <div className="wardrobe-stat-card">
                    <span>TOTAL PIECES</span>
                    <strong>{items.length}</strong>
                    <small>Your curated collection</small>
                </div>

                <div className="wardrobe-stat-card">
                    <span>WARDROBE VALUE</span>
                    <strong>{formatMoney(statistics.totalValue)}</strong>
                    <small>Investment in personal style</small>
                </div>

                <div className="wardrobe-stat-card">
                    <span>TOTAL WEARS</span>
                    <strong>{statistics.totalWears}</strong>
                    <small>Moments your closet lived</small>
                </div>

                <div className="wardrobe-stat-card wardrobe-stat-highlight">
                    <span>AVG. COST / WEAR</span>
                    <strong>
                        {formatMoney(statistics.averageCostPerWear)}
                    </strong>
                    <small>Smarter wardrobe value</small>
                </div>
            </section>

            <section className="wardrobe-controls">
                <div className="wardrobe-search">
                    <Search size={18} />

                    <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search by piece, brand or category..."
                        aria-label="Search wardrobe"
                    />

                    {search && (
                        <button
                            type="button"
                            className="search-clear-button"
                            onClick={() => setSearch("")}
                            aria-label="Clear search"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    className={
                        filtersOpen
                            ? "filter-button active"
                            : "filter-button"
                    }
                    onClick={() => setFiltersOpen((current) => !current)}
                >
                    <SlidersHorizontal size={16} />
                    Filters
                    <ChevronDown
                        size={15}
                        className={filtersOpen ? "filter-chevron open" : "filter-chevron"}
                    />
                </button>
            </section>

            {filtersOpen && (
                <section className="wardrobe-filter-panel">
                    <label>
                        Season
                        <select
                            value={season}
                            onChange={(event) => setSeason(event.target.value)}
                        >
                            {seasons.map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Brand
                        <select
                            value={brand}
                            onChange={(event) => setBrand(event.target.value)}
                        >
                            {brands.map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </select>
                    </label>

                    <button
                        type="button"
                        className="wardrobe-reset-button"
                        onClick={resetFilters}
                        disabled={!hasActiveFilters}
                    >
                        Reset filters
                    </button>
                </section>
            )}

            <section className="category-tabs">
                {categories.map((item) => (
                    <button
                        key={item}
                        type="button"
                        className={
                            category === item
                                ? "category-tab active"
                                : "category-tab"
                        }
                        onClick={() => setCategory(item)}
                    >
                        {item}
                    </button>
                ))}
            </section>

            {!loading && statistics.neverWorn > 0 && (
                <section className="wardrobe-insight">
                    <div className="wardrobe-insight-icon">
                        <Sparkles size={19} />
                    </div>

                    <div>
                        <span>WARDROBE INTELLIGENCE</span>
                        <strong>
                            {statistics.neverWorn} piece
                            {statistics.neverWorn > 1 ? "s" : ""} still
                            waiting for their first outing.
                        </strong>
                    </div>

                    <Link to="/outfits" className="insight-action">
                        <TrendingDown size={15} />
                        Create an outfit
                    </Link>
                </section>
            )}

            <div className="wardrobe-grid-heading">
                <div>
                    <span>THE COLLECTION</span>
                    <h2>
                        {filteredItems.length} piece
                        {filteredItems.length !== 1 ? "s" : ""}
                    </h2>
                </div>

                {hasActiveFilters && (
                    <button
                        type="button"
                        className="wardrobe-reset-link"
                        onClick={resetFilters}
                    >
                        Clear selection
                    </button>
                )}
            </div>

            {loading ? (
                <div className="wardrobe-grid">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                        <div className="wardrobe-skeleton" key={item} />
                    ))}
                </div>
            ) : filteredItems.length === 0 ? (
                <div className="empty-wardrobe">
                    <Shirt size={42} strokeWidth={1} />
                    <h3>No pieces found</h3>
                    <p>
                        Try a different search or clear your current
                        filters.
                    </p>

                    <button
                        type="button"
                        className="empty-reset-button"
                        onClick={resetFilters}
                    >
                        Reset filters
                    </button>
                </div>
            ) : (
                <div className="wardrobe-grid">
                    {filteredItems.map((item, index) => (
                        <WardrobeCard
                            key={item.id ?? `${item.name}-${index}`}
                            item={item}
                            isFavorite={favorites.includes(item.id)}
                            onFavorite={() => toggleFavorite(item.id)}
                            onImageUploaded={updateItem}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function WardrobeCard({ item, isFavorite, onFavorite, onImageUploaded }) {
    const [failedImageSource, setFailedImageSource] = useState("");
    const [localPreview, setLocalPreview] = useState("");
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadError, setUploadError] = useState("");
    const fileInputRef = useRef(null);
    const purchasePrice = Number(item.purchasePrice || 0);
    const wearCount = Number(item.wearCount || 0);
    const costPerWear =
        item.costPerWear !== null && item.costPerWear !== undefined
            ? Number(item.costPerWear)
            : wearCount > 0
                ? purchasePrice / wearCount
                : null;

    const imageSource = localPreview || resolveImageUrl(item.imageUrl);
    const showImage = imageSource && failedImageSource !== imageSource;

    useEffect(() => {
        return () => {
            if (localPreview) {
                URL.revokeObjectURL(localPreview);
            }
        };
    }, [localPreview]);

    async function uploadImage(file) {
        if (!file || !item.id) return;

        setUploadError("");
        setFailedImageSource("");
        setUploadProgress(0);
        setLocalPreview(URL.createObjectURL(file));
        setUploading(true);

        const formData = new FormData();
        formData.append("file", file);

        try {
            const response = await api.post(
                "/wardrobe/" + item.id + "/image",
                formData,
                {
                    onUploadProgress: (event) => {
                        if (event.total) {
                            setUploadProgress(
                                Math.round((event.loaded / event.total) * 100)
                            );
                        }
                    },
                }
            );
            onImageUploaded(response.data);
            setLocalPreview("");
            setUploadProgress(100);
        } catch (error) {
            setLocalPreview("");
            setUploadProgress(0);
            setUploadError(
                error.response?.data?.message ||
                    "Photo upload failed. Please try another image."
            );
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    }

    return (
        <article className="wardrobe-item-card">
            <div className="wardrobe-image">
                {showImage ? (
                    <img
                        src={imageSource}
                        alt={item.name || "Wardrobe item"}
                        onError={() => setFailedImageSource(imageSource)}
                    />
                ) : (
                    <WardrobePlaceholder category={item.category} />
                )}

                <div className="wardrobe-image-overlay" />

                <div className="wardrobe-image-top">
                    <span>{item.category || "WARDROBE"}</span>

                    <button
                        type="button"
                        className={
                            isFavorite
                                ? "wardrobe-favorite active"
                                : "wardrobe-favorite"
                        }
                        onClick={onFavorite}
                        aria-label={
                            isFavorite
                                ? "Remove from favorites"
                                : "Add to favorites"
                        }
                    >
                        <Heart
                            size={16}
                            fill={isFavorite ? "currentColor" : "none"}
                        />
                    </button>
                </div>

                <div className="wardrobe-wear-badge">
                    <span>WORN</span>
                    <strong>
                        {wearCount} {wearCount === 1 ? "TIME" : "TIMES"}
                    </strong>
                </div>

                <input
                    ref={fileInputRef}
                    className="wardrobe-image-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => uploadImage(event.target.files?.[0])}
                />

                <button
                    type="button"
                    className="wardrobe-photo-button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                >
                    <ImagePlus size={14} />
                    {uploading
                        ? "UPLOADING " + uploadProgress + "%"
                        : showImage
                            ? "PHOTO ADDED"
                            : "ADD PHOTO"}
                </button>
            </div>

            {uploadError && <p className="wardrobe-upload-error">{uploadError}</p>}

            <div className="wardrobe-card-info">
                <div>
                    <span className="wardrobe-brand">
                        {item.brand || "PRIVATE LABEL"}
                    </span>

                    <h3>{item.name || "Untitled piece"}</h3>
                </div>

                <strong className="wardrobe-price">
                    {formatMoney(item.purchasePrice, item.currency)}
                </strong>
            </div>

            <div className="wardrobe-card-meta">
                <div>
                    <span>COST / WEAR</span>
                    <strong>{formatMoney(costPerWear, item.currency)}</strong>
                </div>

                <div>
                    <span>SEASON</span>
                    <strong>{item.season || "ALL SEASON"}</strong>
                </div>

                <div>
                    <span>COLOR</span>
                    <strong>{item.color || "—"}</strong>
                </div>
            </div>
        </article>
    );
}

function WardrobePlaceholder({ category }) {
    let Icon = Shirt;

    if (category === "SHOES") {
        Icon = Footprints;
    }

    if (category === "DRESS") {
        Icon = Circle;
    }

    return (
        <div className="wardrobe-placeholder">
            <Icon size={74} strokeWidth={0.7} />
            <span>{category || "WARDROBE"}</span>
        </div>
    );
}

export default Wardrobe;
