import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Buildings, Lightning } from "@phosphor-icons/react";

const STATUS = {
  ready: { tag: "tag tag-green", label: "READY" },
  close: { tag: "tag tag-yellow", label: "ALMOST" },
  prep: { tag: "tag tag-red", label: "TRAIN MORE" },
};

const TIER_BG = {
  tier1: "bg-black text-white",
  tier2: "bg-white",
};

export default function Companies() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/companies/readiness").then(r => setData(r.data)); }, []);
  if (!data) return <div className="label-tag" data-testid="companies-loading">Loading...</div>;
  const { components, companies } = data;

  return (
    <div data-testid="companies-page" className="space-y-8">
      <div>
        <div className="label-tag text-zinc-600">// COMPANY READINESS</div>
        <h1 className="font-display text-4xl md:text-5xl uppercase">Where do you stand?</h1>
      </div>

    <section className="grid grid-cols-2 md:grid-cols-4 gap-5">
  {[
    ["Coding", components.coding, "var(--ih-red)", "white"],
    ["Aptitude", components.aptitude, "var(--ih-yellow)", "#111"],
    ["Interview", components.interview, "var(--ih-blue)", "white"],
    ["Resume", components.resume, "var(--ih-green)", "white"],
  ].map(([l, v, bg, color]) => (
    <div
      key={l}
      className="brut p-5"
      style={{
        background: bg,
        color: color
      }}
    >
      <div className="label-tag opacity-80">{l}</div>

      <div className="font-display text-5xl mt-2">
        {Math.round(v)}
      </div>
    </div>
  ))}
</section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="companies-grid">
        {companies.map(c => {
          const s = STATUS[c.status];
          return (
            <div key={c.id} className={`brut-lg p-6 ${TIER_BG[c.tier]}`} data-testid={`company-${c.id}`}>
              <div className="flex justify-between items-start">
                <Buildings size={32} weight="bold" />
                <span className={s.tag}>{s.label}</span>
              </div>
             <div
  className="font-display text-3xl uppercase mt-4"
  style={{
    color: c.tier === "tier1"
      ? "var(--ih-yellow)"
      : "var(--ih-blue)"
  }}
>
  {c.name}
</div>

<div
  className="font-display text-7xl mt-4"
  style={{
    letterSpacing: "-0.02em",
    color:
      c.readiness >= 80
        ? "var(--ih-green)"
        : c.readiness >= 60
        ? "var(--ih-yellow)"
        : "var(--ih-red)"
  }}
>
  {Math.round(c.readiness)}
  <span className="text-2xl opacity-60">%</span>
</div>

<div
  className={`h-3 mt-3 border-2 border-black ${
    c.tier === "tier1" ? "bg-zinc-800" : "bg-zinc-200"
  }`}
>
  <div
    className="h-full"
    style={{
      width: `${Math.min(100, c.readiness)}%`,
      background: "var(--ih-yellow)"
    }}
  />
</div>
              <div className="label-tag mt-3 opacity-70">Threshold: {c.threshold}%</div>
            </div>
          );
        })}
      </section>

      <div className="brut p-5 bg-[#FFCC00] flex items-start gap-3">
        <Lightning weight="fill" size={24} className="shrink-0"/>
        <div className="font-mono-ih text-sm">
          <b>How this works:</b> Readiness blends your aptitude, AI interview, and resume scores per company-specific weights.
          Take more tests and interviews to sharpen the prediction.
        </div>
      </div>
    </div>
  );
}
