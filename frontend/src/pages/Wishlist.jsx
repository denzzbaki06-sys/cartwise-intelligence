import { useEffect, useState } from "react";
import {
    Heart,
    Plus,
    ExternalLink,
    Trash2,
    Tag,
    Target,
    Sparkles,
} from "lucide-react";
import api from "../api/axios";

const categories = [
    "TOP",
    "BOTTOM",
    "DRESS",
    "OUTERWEAR",
    "SHOES",
];

function Wishlist() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);

    const [form, setForm] = useState({
        name: "",
        brand: "",
        category: "TOP",
        color: "",
        targetPrice: "",
        currentPrice: "",
        currency: "TRY",
        productUrl: "",
    });

    useEffect(() => {
        loadWishlist();
    }, []);

    async function loadWishlist() {
        try {
            const response = await api.get("/wishlist");
            setItems(response.data);
        } catch (error) {
            console.error("Wishlist loading failed:", error);
        } finally {
            setLoading(false);
        }
    }

    async function addItem(event) {
        event.preventDefault();

        try {
            await api.post("/wishlist", {
                ...form,
                targetPrice: form.targetPrice
                    ? Number(form.targetPrice)
                    : null,
                currentPrice: form.currentPrice
                    ? Number(form.currentPrice)
                    : null,
            });

            setForm({
                name: "",
                brand: "",
                category: "TOP",
                color: "",
                targetPrice: "",
                currentPrice: "",
                currency: "TRY",
                productUrl: "",
            });

            setShowForm(false);
            await loadWishlist();
        } catch (error) {
            console.error("Wishlist item creation failed:", error);
        }
    }

    const reached = items.filter((item) => item.targetReached).length;

    return (
        <div className="wishlist-page">
            <section className="wishlist-hero">
                <div>
                    <div className="eyebrow">
                        <Heart size={14} />
                        WISHLIST INTELLIGENCE
                    </div>

                    <h1>
                        Want it.
                        <br />
                        <span>Wait for it.</span>
                    </h1>

                    <p>
                        Keep the pieces you love in one place and let
                        your budget decide when it is time to buy.
                    </p>
                </div>

                <div className="wishlist-hero-stat">
                    <span>TRACKED ITEMS</span>
                    <strong>{items.length}</strong>
                    <small>{reached} target prices reached</small>
                </div>
            </section>

            <section className="wishlist-toolbar">
                <div>
                    <span>YOUR WISHLIST</span>
                    <strong>Pieces worth waiting for.</strong>
                </div>

                <button
                    className="wishlist-add-button"
                    onClick={() => setShowForm(!showForm)}
                >
                    <Plus size={17} />
                    Add item
                </button>
            </section>

            {showForm && (
                <form className="wishlist-form" onSubmit={addItem}>
                    <div className="form-header">
                        <div>
                            <span>NEW WISHLIST ITEM</span>
                            <h2>Add something you're watching.</h2>
                        </div>

                        <Sparkles size={22} />
                    </div>

                    <div className="wishlist-form-grid">
                        <input
                            placeholder="Product name"
                            value={form.name}
                            required
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    name: e.target.value,
                                })
                            }
                        />

                        <input
                            placeholder="Brand"
                            value={form.brand}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    brand: e.target.value,
                                })
                            }
                        />

                        <select
                            value={form.category}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    category: e.target.value,
                                })
                            }
                        >
                            {categories.map((category) => (
                                <option key={category}>
                                    {category}
                                </option>
                            ))}
                        </select>

                        <input
                            placeholder="Color"
                            value={form.color}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    color: e.target.value,
                                })
                            }
                        />

                        <input
                            type="number"
                            step="0.01"
                            placeholder="Current price"
                            value={form.currentPrice}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    currentPrice: e.target.value,
                                })
                            }
                        />

                        <input
                            type="number"
                            step="0.01"
                            placeholder="Target price"
                            value={form.targetPrice}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    targetPrice: e.target.value,
                                })
                            }
                        />

                        <input
                            placeholder="Product URL"
                            value={form.productUrl}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    productUrl: e.target.value,
                                })
                            }
                        />
                    </div>

                    <button className="wishlist-submit">
                        Save to wishlist
                    </button>
                </form>
            )}

            {loading ? (
                <div className="wishlist-grid">
                    {[1, 2, 3].map((item) => (
                        <div className="wishlist-skeleton" key={item} />
                    ))}
                </div>
            ) : items.length === 0 ? (
                <div className="wishlist-empty">
                    <div>
                        <Heart size={28} />
                    </div>

                    <span>NOTHING HERE YET</span>

                    <h3>
                        Your next
                        <br />
                        obsession.
                    </h3>

                    <p>
                        Add pieces you're considering and track their
                        price targets.
                    </p>
                </div>
            ) : (
                <div className="wishlist-grid">
                    {items.map((item) => (
                        <article className="wishlist-card" key={item.id}>
                            <div className="wishlist-image">
                                <Tag size={26} />
                            </div>

                            <div className="wishlist-card-body">
                                <div className="wishlist-card-top">
                                    <span>{item.category}</span>

                                    {item.targetReached && (
                                        <div className="target-badge">
                                            <Target size={12} />
                                            TARGET REACHED
                                        </div>
                                    )}
                                </div>

                                <h3>{item.name}</h3>

                                <p>
                                    {item.brand || "Independent piece"}
                                </p>

                                <div className="wishlist-price-row">
                                    <div>
                                        <small>CURRENT</small>
                                        <strong>
                                            {item.currentPrice
                                                ? `${item.currentPrice} ${item.currency}`
                                                : "—"}
                                        </strong>
                                    </div>

                                    <div>
                                        <small>TARGET</small>
                                        <strong>
                                            {item.targetPrice
                                                ? `${item.targetPrice} ${item.currency}`
                                                : "—"}
                                        </strong>
                                    </div>
                                </div>

                                <div className="wishlist-actions">
                                    {item.productUrl && (
                                        <a
                                            href={item.productUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            View product
                                            <ExternalLink size={14} />
                                        </a>
                                    )}

                                    <button>
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );
}

export default Wishlist;