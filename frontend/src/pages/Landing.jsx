import { Link } from "react-router-dom";
import { ArrowRight, Lightning, ChartLineUp, Brain, Microphone, FileText, Trophy } from "@phosphor-icons/react";

export default function Landing() {
  return (
    <div
  className="min-h-screen"
  style={{ backgroundColor: "var(--ih-bg)", color: "var(--ih-ink)" }}
>
      {/* Nav */}
      <header className="border-b-[3px] border-black bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-[#FF3B30] border-2 border-black flex items-center justify-center">
              <Lightning weight="fill" size={22} />
            </div>
            <div className="font-display text-2xl leading-none">INTELLI<span style={{ color: "var(--ih-red)" }}>HIRE</span></div>
          </div>
          <div className="flex gap-3">
            <Link to="/login" className="btn-secondary" data-testid="landing-login-btn">Login</Link>
            <Link to="/register" className="btn-primary" data-testid="landing-signup-btn">Get Started <ArrowRight size={16} weight="bold" /></Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <div className="tag tag-yellow mb-6 inline-block" data-testid="hero-tag">AI · PLACEMENT · OS</div>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl leading-[0.95] uppercase">
            Crack <span style={{ color: "var(--ih-red)" }}>campus</span><br/>
            placements,<br/>
            <span className="bg-black text-white px-2">data-driven.</span>
          </h1>
          <p className="mt-6 text-lg text-zinc-700 max-w-lg font-mono-ih">
            Aptitude. AI interviews. Resume ATS. Company readiness. One brutalist console
            that tells you exactly what to fix — and how fast you're improving.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary" data-testid="hero-start-btn">Start Free <ArrowRight size={18} weight="bold"/></Link>
            <Link to="/login" className="btn-secondary" data-testid="hero-login-btn">I have an account</Link>
          </div>
          <div className="mt-10 grid grid-cols-3 gap-4 max-w-md">
            {[["100+", "Questions"], ["6", "Companies"], ["AI", "Powered"]].map(([n, l]) => (
              <div key={l} className="brut p-3">
                <div className="font-display text-2xl">{n}</div>
                <div className="label-tag text-zinc-600">{l}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="brut-lg p-2 bg-white">
            <img
              src="https://images.pexels.com/photos/16420237/pexels-photo-16420237.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
              alt="Student studying"
              className="w-full h-[420px] object-cover border-2 border-black grayscale"
            />
          </div>
          <div className="absolute -top-5 -right-5 brut bg-[#FFCC00] p-4 rotate-3">
            <div className="font-display text-3xl">94%</div>
            <div className="label-tag">TCS READY</div>
          </div>
          <div className="absolute -bottom-5 -left-5 brut bg-[#000000] text-white p-4 -rotate-2">
            <div className="flex flex-col">
  <span
    className="font-display text-5xl leading-none"
    style={{
      color: "var(--ih-green)"
    }}
  >
    +18
  </span>

  <span
    className="label-tag mt-2"
    style={{
      color: "#d4d4d8"
    }}
  >
    SCORE THIS WEEK
  </span>

  <span
    className="font-mono-ih text-xs mt-1"
    style={{
      color: "var(--ih-green)"
    }}
  >
    ▲ +24% improvement
  </span>
</div>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section className="bg-black text-white py-20 border-y-[3px] border-black">
        <div className="max-w-7xl mx-auto px-6">
          <div className="label-tag text-[#FFCC00] mb-4">THE MODULES</div>
          <h2 className="font-display text-4xl md:text-5xl uppercase mb-12 max-w-3xl">
            Six modules. One ruthless feedback loop.
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { i: Brain, t: "Aptitude", d: "Quant, logical, verbal, DI. AI-generated, timed, scored.", c: "bg-[#FF3B30]" },
              { i: Microphone, t: "AI Interview", d: "HR · Technical · Behavioral. Scored on communication, depth, confidence.", c: "bg-[#FFCC00] text-black" },
              { i: FileText, t: "Resume Analyzer", d: "PDF/DOCX → ATS score, keyword gaps, formatting fixes.", c: "bg-[#007AFF]" },
              { i: ChartLineUp, t: "Performance", d: "Score trends, accuracy curves, weakness detection.", c: "bg-[#34C759]" },
              { i: Trophy, t: "Company Readiness", d: "Google · Amazon · Microsoft · TCS · Infosys · Accenture.", c: "bg-[#FF3B30]" },
              { i: Lightning, t: "AI Mentor", d: "Ask anything. Personalized roadmaps. Concrete next steps.", c: "bg-[#FFCC00] text-black" },
            ].map(({ i: I, t, d, c }) => (
              <div key={t} className="bg-white text-black border-2 border-white p-6 hover:bg-zinc-50">
                <div className={`w-12 h-12 ${c} border-2 border-black flex items-center justify-center mb-4`}>
                  <I size={26} weight="bold" />
                </div>
                <div className="font-display text-2xl uppercase mb-2">{t}</div>
                <div className="font-mono-ih text-sm text-zinc-700">{d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 py-24 text-center">
        <h2 className="font-display text-5xl md:text-6xl uppercase leading-[0.95]">
          Stop guessing.<br/>Start <span className="text-[#FF3B30]">measuring.</span>
        </h2>
        <Link to="/register" className="btn-primary mt-8 inline-flex" data-testid="cta-start-btn">
          Build Your Placement Score <ArrowRight size={18} weight="bold"/>
        </Link>
      </section>

      <footer className="border-t-[3px] border-black bg-white py-6">
        <div className="max-w-7xl mx-auto px-6 flex justify-between text-sm font-mono-ih">
          <div>© 2026 INTELLIHIRE</div>
          <div className="text-zinc-600">Built for campus placements.</div>
        </div>
      </footer>
    </div>
  );
}
