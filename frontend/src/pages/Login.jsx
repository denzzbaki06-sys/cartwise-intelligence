import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowRight,
    LoaderCircle,
    LockKeyhole,
    Mail,
    Sparkles,
    Shirt,
    TrendingUp,
} from "lucide-react";
import api from "../api/axios";

function Login() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    function handleChange(event) {
        const { name, value } = event.target;

        setFormData((current) => ({
            ...current,
            [name]: value,
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        setLoading(true);
        setError("");

        try {
            const response = await api.post("/auth/login", {
                email: formData.email.trim(),
                password: formData.password,
            });

            const data = response.data;

            if (!data.accessToken) {
                throw new Error("Access token was not returned.");
            }

            localStorage.setItem("accessToken", data.accessToken);

            if (data.refreshToken) {
                localStorage.setItem(
                    "refreshToken",
                    data.refreshToken
                );
            }

            if (data.user) {
                localStorage.setItem(
                    "user",
                    JSON.stringify(data.user)
                );
            }

            navigate("/dashboard", { replace: true });
        } catch (error) {
            console.error("Login failed:", error);

            if (error.response?.status === 401) {
                setError("Email or password is incorrect.");
            } else if (error.response?.status === 400) {
                setError(
                    error.response?.data?.message ||
                    "Please enter a valid email and password."
                );
            } else if (!error.response) {
                setError(
                    "Unable to connect to CartWise. Please make sure the server is running."
                );
            } else {
                setError(
                    error.response?.data?.message ||
                    "Something went wrong. Please try again."
                );
            }
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="login-page">
            <div className="login-noise" />
            <div className="login-grid" />
            <div className="login-glow login-glow-one" />
            <div className="login-glow login-glow-two" />

            <section className="login-showcase">
                <div className="login-brand">
                    <div className="login-brand-mark">C</div>
                    <div>
                        <strong>CARTWISE</strong>
                        <span>INTELLIGENCE</span>
                    </div>
                </div>

                <div className="login-showcase-content">
                    <span className="login-eyebrow">
                        <Sparkles size={14} />
                        PERSONAL COMMERCE, REFINED
                    </span>

                    <h1>
                        Dress smarter.
                        <br />
                        <em>Shop with intent.</em>
                    </h1>

                    <p>
                        Wardrobe intelligence, shopping decisions and
                        personal style in one considered place.
                    </p>

                    <div className="login-orbit">
                        <div className="login-orbit-ring login-orbit-ring-one" />
                        <div className="login-orbit-ring login-orbit-ring-two" />
                        <div className="login-orbit-ring login-orbit-ring-three" />
                        <div className="login-orbit-center">
                            <Shirt size={29} strokeWidth={1.25} />
                            <span>STYLE</span>
                        </div>
                        <div className="login-orbit-marker login-orbit-marker-one">
                            <Sparkles size={14} />
                        </div>
                        <div className="login-orbit-marker login-orbit-marker-two">
                            <TrendingUp size={14} />
                        </div>
                        <div className="login-orbit-marker login-orbit-marker-three">
                            <Shirt size={14} />
                        </div>
                        <div className="login-signal-card login-signal-card-one">
                            <Sparkles size={13} />
                            <div><span>STYLE SIGNAL</span><strong>CURATED</strong></div>
                        </div>
                        <div className="login-signal-card login-signal-card-two">
                            <TrendingUp size={13} />
                            <div><span>SMARTER</span><strong>PURCHASES</strong></div>
                        </div>
                    </div>
                </div>

                <div className="login-showcase-footer">
                    <span>WARDROBE INTELLIGENCE</span>
                    <span>•</span>
                    <span>PRIVATE BY DESIGN</span>
                </div>
            </section>

            <section className="login-panel">
                <div className="login-panel-inner">
                    <div className="login-mobile-brand">
                        <div className="login-brand-mark">C</div>
                        <strong>CARTWISE</strong>
                    </div>

                    <div className="login-heading">
                        <span className="login-panel-eyebrow">WELCOME BACK</span>
                        <h2>Enter your<br /><em>world.</em></h2>
                        <p>Sign in to continue your CartWise experience.</p>
                    </div>

                    {error && (
                        <div className="login-error">
                            <span />
                            {error}
                        </div>
                    )}

                    <form
                        className="login-form"
                        onSubmit={handleSubmit}
                    >
                        <label className="login-field">
                            <span>Email address</span>
                            <div className="login-input-wrap">
                                <Mail size={17} />
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    required
                                />
                            </div>
                        </label>

                        <label className="login-field">
                            <div className="login-field-label">
                                <span>Password</span>
                            </div>
                            <div className="login-input-wrap">
                                <LockKeyhole size={17} />
                                <input
                                    type="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="••••••••"
                                    autoComplete="current-password"
                                    required
                                />
                            </div>
                        </label>

                        <button
                            type="submit"
                            className="login-submit"
                            disabled={loading}
                        >
                            <span>
                                {loading
                                    ? "ENTERING CARTWISE..."
                                    : "ENTER CARTWISE"}
                            </span>

                            {loading ? <LoaderCircle size={18} className="login-spinner" /> : <ArrowRight size={18} />}
                        </button>
                    </form>

                    <div className="login-divider">
                        <span />
                        <small>OR</small>
                        <span />
                    </div>

                    <div className="login-register">
                        <span>New to CartWise?</span>
                        <Link to="/register">
                            Create an account
                            <ArrowRight size={14} />
                        </Link>
                    </div>

                    <div className="login-meta">
                        <span>PRIVATE BY DESIGN</span>
                        <span>•</span>
                        <span>SMART BY DEFAULT</span>
                    </div>
                </div>
            </section>
        </main>
    );
}

export default Login;
