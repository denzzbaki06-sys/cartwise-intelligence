import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowRight,
    LockKeyhole,
    Mail,
    Sparkles,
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

            <div className="login-glow login-glow-one" />
            <div className="login-glow login-glow-two" />

            <section className="login-showcase">

                <div className="login-brand">
                    <div className="login-brand-mark">
                        C
                    </div>

                    <span>CARTWISE</span>
                </div>

                <div className="login-showcase-content">

                    <span className="login-eyebrow">
                        <Sparkles size={14} />
                        INTELLIGENCE FOR WHAT YOU WEAR
                    </span>

                    <h1>
                        Dress smarter.
                        <br />
                        <em>Live better.</em>
                    </h1>

                    <p>
                        Your wardrobe, spending and shopping
                        decisions — brought together in one
                        intelligent space.
                    </p>

                    <div className="login-orbit">

                        <div className="orbit-ring orbit-ring-one" />
                        <div className="orbit-ring orbit-ring-two" />

                        <div className="orbit-center">
                            <span>CW</span>
                        </div>

                        <div className="orbit-dot orbit-dot-one">
                            W
                        </div>

                        <div className="orbit-dot orbit-dot-two">
                            A
                        </div>

                        <div className="orbit-dot orbit-dot-three">
                            S
                        </div>

                    </div>

                </div>

                <div className="login-showcase-footer">
                    <span>WARDROBE</span>
                    <span>SHOPPING</span>
                    <span>INTELLIGENCE</span>
                </div>

            </section>

            <section className="login-panel">

                <div className="login-panel-inner">

                    <div className="login-mobile-brand">
                        <div className="login-brand-mark">
                            C
                        </div>

                        <span>CARTWISE</span>
                    </div>

                    <div className="login-heading">

                        <span className="login-panel-eyebrow">
                            WELCOME BACK
                        </span>

                        <h2>
                            Enter your
                            <br />
                            <span>world.</span>
                        </h2>

                        <p>
                            Sign in to continue your CartWise
                            experience.
                        </p>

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
                                    ? "Entering CartWise..."
                                    : "Enter CartWise"}
                            </span>

                            {!loading && (
                                <ArrowRight size={18} />
                            )}
                        </button>

                    </form>

                    <div className="login-divider">
                        <span />
                        <small>OR</small>
                        <span />
                    </div>

                    <div className="login-register">
                        <span>
                            New to CartWise?
                        </span>

                        <Link to="/register">
                            Create your account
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