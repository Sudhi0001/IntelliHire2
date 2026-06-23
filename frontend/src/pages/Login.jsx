import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { apiError } from "@/lib/api";
import { ArrowRight, Lightning } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await login(email, password);
      toast.success("Welcome back!");
      nav("/app");
    } catch (e) {
      const msg = apiError(e);
      setErr(msg);
      toast.error(msg);
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      {/* Left visual */}
<div
  className="hidden md:flex flex-col justify-between p-12 border-r-[3px]"
  style={{
    background: "#111111",
    color: "white",
    borderColor: "var(--ih-yellow)"
  }}
>        <Link to="/" className="flex items-center gap-2" data-testid="login-logo-link">
          <div className="w-9 h-9 bg-[#FF3B30] border-2 border-white flex items-center justify-center">
            <Lightning weight="fill" size={22} />
          </div>
          <div className="font-display text-2xl">INTELLI<span className="text-[#FF3B30]">HIRE</span></div>
        </Link>
        <div>
          <div className="label-tag text-[#FFCC00] mb-4">RETURNING USER</div>
          <h1 className="font-display text-5xl lg:text-6xl uppercase leading-[0.95]">
            Pick up<br/>where you<br/><span className="bg-[#FFCC00] text-black px-2">left off.</span>
          </h1>
          <p className="font-mono-ih mt-6 text-zinc-300 max-w-md">
            Your scores, attempts, and AI feedback are waiting.
          </p>
        </div>
        <div className="font-mono-ih text-xs text-zinc-500">PLACEMENT OS · v1.0</div>
      </div>

      {/* Right form */}
<div
  className="flex items-center justify-center p-6 md:p-12"
  style={{
    background: "var(--ih-bg)"
  }}
>        <form onSubmit={submit} className="w-full max-w-md brut-lg p-8" data-testid="login-form">
          <div className="label-tag text-zinc-600 mb-2">// LOGIN</div>
          <h2 className="font-display text-4xl uppercase mb-8">Sign in.</h2>

          <label className="label-tag block mb-2">Email</label>
          <input data-testid="login-email-input" className="ih-input mb-5" type="email" required
                 value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="you@college.edu" />

          <label className="label-tag block mb-2">Password</label>
          <input data-testid="login-password-input" className="ih-input mb-5" type="password" required
                 value={password} onChange={(e)=>setPassword(e.target.value)} placeholder="••••••••" />

          {err && <div data-testid="login-error" className="tag tag-red w-full mb-4 text-center py-2">{err}</div>}

          <button data-testid="login-submit-btn" disabled={busy} type="submit" className="btn-primary w-full justify-center">
            {busy ? "Signing in..." : "Sign In"} <ArrowRight size={16} weight="bold"/>
          </button>

          <div className="mt-6 font-mono-ih text-sm text-zinc-700">
            No account? <Link to="/register" className="underline font-bold" data-testid="login-register-link">Create one</Link>
          </div>

         
        </form>
      </div>
    </div>
  );
}
