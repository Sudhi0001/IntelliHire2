import { useState, useEffect } from "react";
import api, { apiError } from "@/lib/api";
import { toast } from "sonner";
import { UploadSimple, FileText, CheckCircle, Warning, Sparkle, Clock } from "@phosphor-icons/react";

export default function Resume() {
  const [tab, setTab] = useState("analyze");
  const [history, setHistory] = useState([]);
  const [file, setFile] = useState(null);
  const [role, setRole] = useState("Software Engineer");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [drag, setDrag] = useState(false);

  const loadHistory = async () => { const { data } = await api.get("/resume/history"); setHistory(data); };
  useEffect(() => { if (tab === "history") loadHistory(); }, [tab]);

  const onDrop = (e) => {
    e.preventDefault(); setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  };

  const analyze = async () => {
    if (!file) return toast.error("Choose a resume first");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post(`/resume/analyze?target_role=${encodeURIComponent(role)}`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
      toast.success("Analysis complete");
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  return (
    <div data-testid="resume-page" className="space-y-8">
      <div>
        <div className="label-tag text-zinc-600">// RESUME ANALYZER</div>
        <h1 className="font-display text-4xl md:text-5xl uppercase">ATS-ready or not.</h1>
        <p className="font-mono-ih text-zinc-700 mt-2">Upload PDF/DOCX. Get a brutal honest score.</p>
        <div className="flex gap-2 mt-4">
          <button onClick={() => setTab("analyze")} data-testid="resume-tab-analyze" className={`tag ${tab === "analyze" ? "tag-blue" : ""}`}>Analyze</button>
          <button onClick={() => setTab("history")} data-testid="resume-tab-history" className={`tag ${tab === "history" ? "tag-blue" : ""}`}>History</button>
        </div>
      </div>

      {tab === "history" ? (
        <div className="space-y-3" data-testid="resume-history">
          {history.length === 0 && <div className="brut p-6 font-mono-ih text-sm text-zinc-500">No previous analyses.</div>}
          {history.map(h => (
            <div key={h.id} className="brut p-4 bg-white" data-testid="resume-history-item">
              <div className="flex justify-between items-center">
                <div>
                  <div className="font-display text-lg">{h.filename}</div>
                  <div className="font-mono-ih text-xs text-zinc-600 flex items-center gap-1 mt-1"><Clock size={12}/>{h.created_at?.slice(0,16).replace("T"," ")} · {h.target_role}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono-ih text-3xl font-bold">{Math.round(h.ats_score)}</div>
                  <div className="label-tag text-zinc-600">ATS</div>
                </div>
              </div>
              {h.summary && <div className="mt-2 font-mono-ih text-sm">{h.summary}</div>}
            </div>
          ))}
        </div>
      ) : (
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={`border-2 border-dashed border-black p-8 text-center transition ${drag ? "bg-[#FFCC00]" : "bg-white"}`}
            data-testid="resume-drop"
          >
            <UploadSimple size={40} weight="bold" className="mx-auto"/>
            <div className="font-display text-xl uppercase mt-3">Drop your resume</div>
            <div className="font-mono-ih text-xs text-zinc-600 mt-1">PDF · DOCX · TXT · Max 5MB</div>
            <label className="btn-secondary mt-4 inline-flex cursor-pointer">
              Choose File
              <input data-testid="resume-file-input" type="file" accept=".pdf,.docx,.txt" hidden onChange={e => setFile(e.target.files?.[0])} />
            </label>
            {file && <div className="mt-3 font-mono-ih text-sm break-all" data-testid="resume-filename">{file.name}</div>}
          </div>

          <div className="brut p-4">
            <div className="label-tag mb-2">Target Role</div>
            <input data-testid="resume-role-input" className="ih-input" value={role} onChange={e => setRole(e.target.value)} />
          </div>

          <button data-testid="resume-analyze-btn" onClick={analyze} disabled={busy || !file} className="btn-primary w-full justify-center">
            {busy ? "Analyzing..." : "Analyze Resume"} <Sparkle weight="fill" />
          </button>
        </div>

        <div className="lg:col-span-2">
          {!result ? (
            <div className="brut-lg p-10 text-center bg-white" data-testid="resume-empty">
              <FileText size={48} weight="bold" className="mx-auto opacity-50"/>
              <div className="font-display text-2xl uppercase mt-4">No analysis yet</div>
              <div className="font-mono-ih text-sm text-zinc-600 mt-2">Upload a resume to begin.</div>
            </div>
          ) : (
            <div className="space-y-5" data-testid="resume-result">
              <div className="grid grid-cols-2 gap-5">
               <div
  className="brut p-5 text-white"
  style={{
    background: "var(--ih-red)"
  }}
>
  <div className="label-tag">ATS Score</div>

  <div className="font-display text-5xl mt-2">
    {Math.round(result.ats_score)}
  </div>
</div>
                <div className="brut p-5 bg-[#FFCC00]">
                  <div className="label-tag">Strength</div>
                  <div className="font-mono-ih text-5xl font-bold mt-2">{Math.round(result.strength_score)}</div>
                </div>
              </div>

              <div className="brut-lg p-5">
                <div className="label-tag text-zinc-600 mb-1">// VERDICT</div>
                <div className="font-display text-xl">{result.summary}</div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div className="brut p-5">
                  <div className="label-tag mb-3 flex items-center gap-2"><CheckCircle weight="fill" /> Matched Keywords</div>
                  <div className="flex flex-wrap gap-2">
                    {result.matched_keywords?.length ? result.matched_keywords.map((k,i) => <span key={i} className="tag tag-green">{k}</span>)
                      : <span className="font-mono-ih text-sm text-zinc-500">None detected.</span>}
                  </div>
                </div>
                <div className="brut p-5">
                  <div className="label-tag mb-3 flex items-center gap-2"><Warning weight="fill" /> Missing Keywords</div>
                  <div className="flex flex-wrap gap-2">
                    {result.missing_keywords?.length ? result.missing_keywords.map((k,i) => <span key={i} className="tag tag-red">{k}</span>)
                      : <span className="font-mono-ih text-sm text-zinc-500">Looking solid.</span>}
                  </div>
                </div>
              </div>

              {result.skill_gaps?.length > 0 && (
                <div className="brut p-5">
                  <div className="label-tag mb-3">// SKILL GAPS</div>
                  <ul className="space-y-1 font-mono-ih text-sm">
                    {result.skill_gaps.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
              )}

              {result.weak_sections?.length > 0 && (
                <div className="brut p-5 bg-red-50">
                  <div className="label-tag mb-3">// WEAK SECTIONS</div>
                  <ul className="space-y-1 font-mono-ih text-sm">
                    {result.weak_sections.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
              )}

             <div
  className="brut-lg p-5 text-white"
  style={{
    background: "var(--ih-blue)"
  }}
>
  <div
    className="label-tag mb-3"
    style={{
      color: "var(--ih-yellow)"
    }}
  >
    // SUGGESTIONS
  </div>

  <ul className="space-y-2 font-mono-ih text-sm">
    {(result.suggestions || []).map((s, i) => (
      <li key={i} className="flex gap-2">
        <Sparkle
          weight="fill"
          className="shrink-0 mt-0.5"
          style={{
            color: "var(--ih-yellow)"
          }}
        />
        <span>{s}</span>
      </li>
    ))}
  </ul>
</div>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
