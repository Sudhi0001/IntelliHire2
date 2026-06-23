import { useState } from "react";
import api, { apiError } from "@/lib/api";
import { toast } from "sonner";
import { MapTrifold, Sparkle, CheckSquare } from "@phosphor-icons/react";

const LEVELS = ["beginner", "intermediate", "advanced"];

export default function Roadmap() {
  const [form, setForm] = useState({ target_company: "Amazon", current_level: "intermediate", weeks: 8 });
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/roadmap/generate", form);
      setPlan(data);
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  return (
    <div data-testid="roadmap-page" className="space-y-8">
      <div>
        <div className="label-tag text-zinc-600">// AI ROADMAP</div>
        <h1 className="font-display text-4xl md:text-5xl uppercase">Your prep plan, mapped.</h1>
      </div>

      <form onSubmit={submit} className="brut-lg p-6 grid md:grid-cols-4 gap-4 items-end">
        <div className="md:col-span-2">
          <div className="label-tag mb-2">Target Company</div>
          <input className="ih-input" value={form.target_company} onChange={e => setForm({...form, target_company: e.target.value})} data-testid="rm-company"/>
        </div>
        <div>
          <div className="label-tag mb-2">Level</div>
          <select className="ih-input" value={form.current_level} onChange={e => setForm({...form, current_level: e.target.value})} data-testid="rm-level">
            {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <div className="label-tag mb-2">Weeks</div>
            <input type="number" min={2} max={16} className="ih-input" value={form.weeks} onChange={e => setForm({...form, weeks: parseInt(e.target.value)||8})} data-testid="rm-weeks"/>
          </div>
          <button disabled={busy} className="btn-primary self-end" data-testid="rm-generate"><Sparkle weight="fill"/> {busy ? "..." : "Generate"}</button>
        </div>
      </form>

      {plan && (
        <div className="space-y-6" data-testid="rm-plan">
          {plan.key_skills?.length > 0 && (
            <div className="brut p-5 bg-[#FFCC00]">
              <div className="label-tag mb-2">// KEY SKILLS</div>
              <div className="flex flex-wrap gap-2">{plan.key_skills.map((s, i) => <span key={i} className="tag bg-white">{s}</span>)}</div>
            </div>
          )}
          {plan.projects?.length > 0 && (
            <div className="brut p-5">
              <div className="label-tag mb-3">// PROJECTS TO BUILD</div>
              <ul className="space-y-2 font-mono-ih text-sm">{plan.projects.map((p, i) => <li key={i} className="flex gap-2"><CheckSquare weight="fill"/>{p}</li>)}</ul>
            </div>
          )}
          <div className="space-y-3">
            {(plan.weeks || []).map((w) => (
              <div key={w.week} className="brut-lg p-5">
                <div className="flex items-baseline justify-between">
                  <div className="font-display text-2xl uppercase">Week {w.week}</div>
                  <span className="tag tag-blue">{w.focus}</span>
                </div>
                <div className="mt-3 grid md:grid-cols-2 gap-4">
                  <div>
                    <div className="label-tag mb-2">Topics</div>
                    <ul className="font-mono-ih text-sm space-y-1">{(w.topics||[]).map((t,i)=><li key={i}>• {t}</li>)}</ul>
                  </div>
                  <div>
                    <div className="label-tag mb-2">Tasks</div>
                    <ul className="font-mono-ih text-sm space-y-1">{(w.tasks||[]).map((t,i)=><li key={i} className="flex gap-2"><CheckSquare weight="bold" className="shrink-0 mt-0.5"/>{t}</li>)}</ul>
                  </div>
                </div>
                {w.deliverable && <div className="brut mt-3 p-2 bg-green-50 font-mono-ih text-xs"><b>Deliverable:</b> {w.deliverable}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
