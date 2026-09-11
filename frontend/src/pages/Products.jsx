import { useEffect, useMemo, useState } from "react";
import {
    Search,
    Plus,
    ShoppingBag,
    Trash2,
    ArrowUpRight,
} from "lucide-react";
import api from "../api/axios";

function Products() {
    const [products, setProducts] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadProducts();
    }, []);

    async function loadProducts() {
        try {
            setLoading(true);
            const response = await api.get("/products");
            setProducts(response.data);
        } catch (error) {
            console.error("Products loading failed:", error);
        } finally {
            setLoading(false);
        }
    }

    async function deleteProduct(id) {
        try {
            await api.delete(`/products/${id}`);
            setProducts((current) =>
                current.filter((product) => product.id !== id)
            );
        } catch (error) {
            console.error("Product deletion failed:", error);
        }
    }

    const filteredProducts = useMemo(() => {
        const value = search.trim().toLowerCase();

        if (!value) {
            return products;
        }

        return products.filter((product) =>
            [
                product.name,
                product.brand,
                product.category,
                product.color,
            ]
                .filter(Boolean)
                .some((field) =>
                    String(field).toLowerCase().includes(value)
                )
        );
    }, [products, search]);

    const totalValue = products.reduce(
        (sum, product) =>
            sum + Number(product.currentPrice || 0),
        0
    );

    return (
        <div className="products-page">

            <section className="products-hero">

                <div className="products-hero-copy">
                    <span className="premium-eyebrow">
                        PRODUCT INTELLIGENCE
                    </span>

                    <h1>
                        The pieces
                        <br />
                        <span>you want.</span>
                    </h1>

                    <p>
                        Keep your product universe organized,
                        searchable and ready for smarter decisions.
                    </p>
                </div>

                <div className="products-hero-number">
                    <span>CATALOGUE</span>
                    <strong>{products.length}</strong>
                    <small>products</small>
                </div>

            </section>

            <section className="products-overview">

                <div className="products-overview-card">
                    <span>CATALOGUE SIZE</span>
                    <strong>{products.length}</strong>
                    <small>total products</small>
                </div>

                <div className="products-overview-card">
                    <span>CATALOGUE VALUE</span>
                    <strong>
                        {totalValue.toLocaleString("tr-TR")}
                    </strong>
                    <small>TRY</small>
                </div>

                <div className="products-overview-card">
                    <span>VISIBLE NOW</span>
                    <strong>{filteredProducts.length}</strong>
                    <small>matching products</small>
                </div>

            </section>

            <section className="products-toolbar">

                <div className="products-search">
                    <Search size={17} />

                    <input
                        type="text"
                        placeholder="Search name, brand, category..."
                        value={search}
                        onChange={(event) =>
                            setSearch(event.target.value)
                        }
                    />
                </div>

                <button className="premium-button">
                    <Plus size={16} />
                    Add product
                </button>

            </section>

            {loading ? (
                <div className="products-state">
                    <ShoppingBag size={24} />
                    <span>Loading your catalogue...</span>
                </div>
            ) : filteredProducts.length === 0 ? (
                <div className="products-state">
                    <ShoppingBag size={30} />

                    <h3>
                        {search
                            ? "No matching products"
                            : "Your catalogue is empty"}
                    </h3>

                    <p>
                        {search
                            ? "Try another search term."
                            : "Products will appear here once you add them."}
                    </p>
                </div>
            ) : (
                <section className="products-grid">

                    {filteredProducts.map((product) => (
                        <article
                            className="product-card"
                            key={product.id}
                        >
                            <div className="product-image">

                                {product.imageUrl ? (
                                    <img
                                        src={product.imageUrl}
                                        alt={product.name}
                                    />
                                ) : (
                                    <ShoppingBag
                                        size={36}
                                        strokeWidth={1}
                                    />
                                )}

                                <span className="product-category">
                                    {product.category}
                                </span>

                                <button
                                    className="product-delete"
                                    onClick={() =>
                                        deleteProduct(product.id)
                                    }
                                    title="Delete product"
                                >
                                    <Trash2 size={14} />
                                </button>

                            </div>

                            <div className="product-card-body">

                                <div className="product-card-title">
                                    <span>
                                        {product.brand ||
                                            "Independent"}
                                    </span>

                                    <h3>
                                        {product.name}
                                    </h3>
                                </div>

                                <div className="product-card-footer">

                                    <strong>
                                        {Number(
                                            product.currentPrice || 0
                                        ).toLocaleString("tr-TR")}
                                        {" "}
                                        {product.currency}
                                    </strong>

                                    <ArrowUpRight size={15} />

                                </div>

                            </div>
                        </article>
                    ))}

                </section>
            )}

        </div>
    );
}

export default Products;