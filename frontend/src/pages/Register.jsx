import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowRight,
    ChartNoAxesCombined,
    LoaderCircle,
    LockKeyhole,
    Mail,
    Shirt,
    Sparkles,
    UserRound,
} from "lucide-react";
import api from "../api/axios";

function Register() {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({ firstName: "", lastName: "", email: "", password: "" });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (event) => {
        setFormData({ ...formData, [event.target.name]: event.target.value });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            await api.post("/auth/register", formData);
            navigate("/login");
        } catch (error) {
            setError(error.response?.data?.message || "Registration failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="register-page">
            <div className="register-noise" />
            <div className="register-grid" />
            <div className="register-glow register-glow-one" />
            <div className="register-glow register-glow-two" />

            <section className="register-showcase">
                <div className="register-brand">
                    <div className="register-brand-mark">C</div>
                    <div><strong>CARTWISE</strong><span>INTELLIGENCE</span></div>
                </div>

                <div className="register-showcase-content">
                    <span className="register-eyebrow"><Sparkles size={14} /> YOUR PERSONAL INTELLIGENCE LAYER</span>
                    <h1>Build a smarter<br /><em>wardrobe.</em></h1>
                    <p>Create your personal intelligence layer for style, spending and smarter shopping.</p>

                    <div className="register-orbit" aria-hidden="true">
                        <div className="register-orbit-ring register-orbit-ring-one" />
                        <div className="register-orbit-ring register-orbit-ring-two" />
                        <div className="register-orbit-ring register-orbit-ring-three" />
                        <div className="register-orbit-center"><Shirt size={28} strokeWidth={1.2} /><span>YOURS</span></div>
                        <div className="register-orbit-marker register-orbit-marker-one"><UserRound size={14} /></div>
                        <div className="register-orbit-marker register-orbit-marker-two"><ChartNoAxesCombined size={14} /></div>
                        <div className="register-orbit-marker register-orbit-marker-three"><Sparkles size={14} /></div>
                        <div className="register-floating-card register-floating-card-one"><UserRound size={13} /><div><span>PERSONAL STYLE</span><strong>PROFILE</strong></div></div>
                        <div className="register-floating-card register-floating-card-two"><ChartNoAxesCombined size={13} /><div><span>WARDROBE</span><strong>ANALYTICS</strong></div></div>
                        <div className="register-floating-card register-floating-card-three"><Sparkles size={13} /><div><span>SMART</span><strong>SHOPPING</strong></div></div>
                    </div>
                </div>

                <div className="register-showcase-footer"><span>YOUR WARDROBE</span><span>•</span><span>YOUR DATA</span><span>•</span><span>YOUR STYLE</span></div>
            </section>

            <section className="register-panel">
                <div className="register-panel-inner">
                    <div className="register-mobile-brand"><div className="register-brand-mark">C</div><strong>CARTWISE</strong></div>
                    <div className="register-heading">
                        <span className="register-panel-eyebrow">START YOUR COLLECTION</span>
                        <h2>Create your<br /><em>account.</em></h2>
                        <p>Begin with the pieces you own. Build intelligence from there.</p>
                    </div>

                    {error && <div className="register-error" role="alert"><span />{error}</div>}

                    <form className="register-form" onSubmit={handleSubmit}>
                        <div className="register-name-fields">
                            <label className="register-field"><span>First name</span><div className="register-input-wrap"><UserRound size={16} /><input type="text" name="firstName" value={formData.firstName} onChange={handleChange} autoComplete="given-name" required /></div></label>
                            <label className="register-field"><span>Last name</span><div className="register-input-wrap"><UserRound size={16} /><input type="text" name="lastName" value={formData.lastName} onChange={handleChange} autoComplete="family-name" required /></div></label>
                        </div>
                        <label className="register-field"><span>Email address</span><div className="register-input-wrap"><Mail size={17} /><input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="you@example.com" autoComplete="email" required /></div></label>
                        <label className="register-field"><span>Password</span><div className="register-input-wrap"><LockKeyhole size={17} /><input type="password" name="password" value={formData.password} onChange={handleChange} placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required /></div></label>
                        <button type="submit" className="register-submit" disabled={loading}><span>{loading ? "CREATING YOUR ACCOUNT..." : "CREATE ACCOUNT"}</span>{loading ? <LoaderCircle size={18} className="register-spinner" /> : <ArrowRight size={18} />}</button>
                    </form>

                    <div className="register-divider"><span /><small>OR</small><span /></div>
                    <div className="register-login-link"><span>Already have an account?</span><Link to="/login">Sign in <ArrowRight size={14} /></Link></div>
                    <div className="register-meta"><span>PRIVATE BY DESIGN</span><span>•</span><span>BUILT AROUND YOU</span></div>
                </div>
            </section>
        </main>
    );
}

export default Register;
