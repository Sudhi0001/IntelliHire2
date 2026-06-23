import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { apiError } from "@/lib/api";
import { ArrowRight, Lightning } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", college: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const update = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) { setErr("Password must be at least 6 characters"); return; }
    setBusy(true); setErr("");
    try {
      await register(form);
      toast.success("Account created. Let's go.");
      nav("/app");
    } catch (e) {
      const msg = apiError(e);
      setErr(msg);
      toast.error(msg);
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="hidden md:flex flex-col justify-between bg-[#FF3B30] text-black p-12 border-r-[3px] border-black">
        <Link to="/" className="flex items-center gap-2" data-testid="register-logo-link">
          <div className="w-9 h-9 bg-black border-2 border-black flex items-center justify-center">
            <Lightning weight="fill" size={22} color="#FFCC00"/>
          </div>
          <div className="font-display text-2xl">INTELLIHIRE</div>
        </Link>
        <div>
          <div className="label-tag mb-4">JOIN · FREE</div>
          <h1 className="font-display text-5xl lg:text-6xl uppercase leading-[0.95]">
            Build the<br/>placement<br/><span className="bg-black text-[#FFCC00] px-2">score.</span>
          </h1>
          <p className="font-mono-ih mt-6 max-w-md">
            Track aptitude. Train interviews. Tune resume. See your readiness for every company.
          </p>
        </div>
        <div className="font-mono-ih text-xs">SAFE · LOCAL · STUDENT-FIRST</div>
      </div>

<div
  className="flex items-center justify-center p-6 md:p-12"
  style={{
    background: "var(--ih-bg)"
  }}
>        <form onSubmit={submit} className="w-full max-w-md brut-lg p-8" data-testid="register-form">
          <div className="label-tag text-zinc-600 mb-2">// REGISTER</div>
          <h2 className="font-display text-4xl uppercase mb-6">Create account.</h2>

          <label className="label-tag block mb-2">Full name</label>
          <input data-testid="register-name-input" className="ih-input mb-4" required
                 value={form.name} onChange={update("name")} placeholder="Rahul Mehta" />

          <label className="label-tag block mb-2">Email</label>
          <input data-testid="register-email-input" className="ih-input mb-4" type="email" required
                 value={form.email} onChange={update("email")} placeholder="you@college.edu" />

          <label className="label-tag block mb-2">College</label>
          <input data-testid="register-college-input" className="ih-input mb-4"
                 value={form.college} onChange={update("college")} placeholder="IIT / NIT / VIT ..." />

          <label className="label-tag block mb-2">Password</label>
          <input data-testid="register-password-input" className="ih-input mb-5" type="password" required
                 value={form.password} onChange={update("password")} placeholder="Min 6 chars" />

          {err && <div data-testid="register-error" className="tag tag-red w-full mb-4 text-center py-2">{err}</div>}

          <button data-testid="register-submit-btn" disabled={busy} type="submit" className="btn-primary w-full justify-center">
            {busy ? "Creating..." : "Create Account"} <ArrowRight size={16} weight="bold"/>
          </button>

          <div className="mt-6 font-mono-ih text-sm text-zinc-700">
            Already have an account? <Link to="/login" className="underline font-bold" data-testid="register-login-link">Sign in</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
