import { useState } from "react";
import "./App.css";
import {
    LayoutDashboard,
    ShoppingBag,
    Shirt,
    Sparkles,
    Search,
    Receipt,
    Heart,
    Wallet,
    BarChart3,
    LogOut,
    Menu,
    X,
    ChevronRight,
    WandSparkles,
    Crown,
    Users,
} from "lucide-react";
import {
    BrowserRouter,
    Routes,
    Route,
    NavLink,
    Navigate,
    useLocation,
    useNavigate,
} from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Products from "./pages/Products";
import Wardrobe from "./pages/Wardrobe";
import OutfitRecommendations from "./pages/OutfitRecommendations";
import ShoppingIntelligence from "./pages/ShoppingIntelligence";
import Purchases from "./pages/Purchases";
import Wishlist from "./pages/Wishlist";
import Budget from "./pages/Budget";
import Analytics from "./pages/Analytics";
import AIStylist from "./pages/AIStylist";
import Membership from "./pages/Membership";
import Social from "./pages/Social";
import useSocialPreview from "./hooks/useSocialPreview";
import ProtectedRoute from "./components/ProtectedRoute";
import { endSession } from "./api/axios";

const navigation = [
    {
        section: "OVERVIEW",
        items: [
            { label: "Dashboard", path: "/", icon: LayoutDashboard },
            { label: "Analytics", path: "/analytics", icon: BarChart3 },
        ],
    },
    {
        section: "WARDROBE",
        items: [
            { label: "Wardrobe", path: "/wardrobe", icon: Shirt },
            {
                label: "Outfit Intelligence",
                path: "/outfits",
                icon: Sparkles,
            },
        ],
    },
    {
        section: "STYLE ENGINE",
        accent: true,
        items: [
            { label: "AI Stylist", path: "/stylist", icon: WandSparkles },
        ],
    },
    {
        section: "SHOPPING",
        items: [
            { label: "Products", path: "/products", icon: ShoppingBag },
            { label: "Smart Shopping", path: "/shopping", icon: Search },
            { label: "Purchases", path: "/purchases", icon: Receipt },
            { label: "Wishlist", path: "/wishlist", icon: Heart },
        ],
    },
    {
        section: "ACCOUNT",
        items: [{ label: "Membership", path: "/membership", icon: Crown }],
    },
    {
        section: "MONEY",
        items: [
            { label: "Budget", path: "/budget", icon: Wallet },
        ],
    },
];

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />

                <Route
                    path="/*"
                    element={
                        <ProtectedRoute>
                            <AppShell />
                        </ProtectedRoute>
                    }
                />
            </Routes>
        </BrowserRouter>
    );
}

function AppShell() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const socialPreview = useSocialPreview();
    const groups = socialPreview.phase === "ready"
        ? [...navigation.slice(0, 3), { section: "SOCIAL", items: [{ label: "Social", path: "/social", icon: Users }] }, ...navigation.slice(3)]
        : navigation;

    function logout() {
        // Clear locally immediately; revoke the refresh token on the server.
        void endSession();

        navigate("/login", { replace: true });
    }

    return (
        <div className="app-shell">
            {mobileOpen && (
                <div
                    className="mobile-overlay"
                    onClick={() => setMobileOpen(false)}
                />
            )}

            <aside
                className={
                    mobileOpen
                        ? "sidebar sidebar-mobile-open"
                        : "sidebar"
                }
            >
                <div className="sidebar-top">
                    <div className="brand">
                        <div className="brand-mark">C</div>

                        <div>
                            <strong>CartWise</strong>
                            <span>INTELLIGENCE</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="mobile-close"
                        onClick={() => setMobileOpen(false)}
                        aria-label="Close navigation"
                    >
                        <X size={20} />
                    </button>
                </div>

                <nav className="sidebar-navigation">
                    {groups.map((group) => (
                        <div
                            className={
                                group.accent
                                    ? "nav-section nav-section-accent"
                                    : "nav-section"
                            }
                            key={group.section}
                        >
                            <span className="nav-section-title">
                                {group.section}
                            </span>

                            <div className="nav-items">
                                {group.items.map(
                                    ({ label, path, icon: Icon }) => (
                                        <NavLink
                                            key={path}
                                            to={path}
                                            end={path === "/"}
                                            onClick={() =>
                                                setMobileOpen(false)
                                            }
                                            className={({ isActive }) =>
                                                isActive
                                                    ? "nav-link active"
                                                    : "nav-link"
                                            }
                                        >
                                            <Icon size={17} />
                                            <span>{label}</span>

                                            {location.pathname === path && (
                                                <ChevronRight
                                                    size={13}
                                                    className="nav-arrow"
                                                />
                                            )}
                                        </NavLink>
                                    )
                                )}
                            </div>
                        </div>
                    ))}
                </nav>

                <div className="sidebar-bottom">
                    <div className="sidebar-profile">
                        <div className="profile-avatar">
                            {getUserInitial()}
                        </div>

                        <div className="profile-info">
                            <strong>{getUserName()}</strong>
                            <span>Personal account</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="logout-button"
                        onClick={logout}
                    >
                        <LogOut size={16} />
                        <span>Sign out</span>
                    </button>
                </div>
            </aside>

            <main className="main-content">
                <header className="topbar">
                    <button
                        type="button"
                        className="mobile-menu"
                        onClick={() => setMobileOpen(true)}
                        aria-label="Open navigation"
                    >
                        <Menu size={21} />
                    </button>

                    <div className="topbar-breadcrumb">
                        <span>CartWise</span>
                        <ChevronRight size={13} />
                        <strong>{getPageTitle(location.pathname)}</strong>
                    </div>

                    <div className="topbar-right">
                        <div className="status-indicator">
                            <span />
                            Intelligence online
                        </div>

                        <div className="topbar-avatar">
                            {getUserInitial()}
                        </div>
                    </div>
                </header>

                <div className="page-container">
                    <Routes>
                        <Route index element={<Dashboard />} />
                        <Route path="dashboard" element={<Dashboard />} />
                        <Route path="products" element={<Products />} />
                        <Route path="wardrobe" element={<Wardrobe />} />
                        <Route
                            path="outfits"
                            element={<OutfitRecommendations />}
                        />
                        <Route path="stylist" element={<AIStylist />} />
                        <Route
                            path="shopping"
                            element={<ShoppingIntelligence />}
                        />
                        <Route path="purchases" element={<Purchases />} />
                        <Route path="wishlist" element={<Wishlist />} />
                        <Route path="budget" element={<Budget />} />
                        <Route path="analytics" element={<Analytics />} />
                        <Route path="membership" element={<Membership />} />
                        <Route path="social" element={socialPreview.phase === "ready"
                            ? <Social key={socialPreview.generation} generation={socialPreview.generation} />
                            : socialPreview.phase === "checking"
                                ? <p role="status">Verifying social preview…</p>
                                : <Navigate to="/" replace />} />

                        <Route
                            path="*"
                            element={<Navigate to="/" replace />}
                        />
                    </Routes>
                </div>
            </main>
        </div>
    );
}

function getUserInitial() {
    try {
        const rawUser = localStorage.getItem("user");

        if (!rawUser) {
            return "C";
        }

        const user = JSON.parse(rawUser);

        if (user?.firstName) {
            return user.firstName.charAt(0).toUpperCase();
        }
    } catch {
        // Ignore invalid localStorage data.
    }

    return "C";
}

function getUserName() {
    try {
        const rawUser = localStorage.getItem("user");

        if (!rawUser) {
            return "CartWise User";
        }

        const user = JSON.parse(rawUser);

        if (user?.firstName) {
            return `${user.firstName} ${user.lastName || ""}`.trim();
        }
    } catch {
        // Ignore invalid localStorage data.
    }

    return "CartWise User";
}

function getPageTitle(pathname) {
    const titles = {
        "/": "Dashboard",
        "/dashboard": "Dashboard",
        "/products": "Products",
        "/wardrobe": "Wardrobe",
        "/outfits": "Outfit Intelligence",
        "/stylist": "Style Engine",
        "/shopping": "Smart Shopping",
        "/purchases": "Purchases",
        "/wishlist": "Wishlist",
        "/budget": "Budget",
        "/analytics": "Analytics",
        "/membership": "Membership",
        "/social": "Social",
    };

    return titles[pathname] || "Dashboard";
}

export default App;
