import { useEffect, useState } from "react";
import api, { apiError, API } from "@/lib/api";
import { toast } from "sonner";
import { Code, Play, CheckCircle, XCircle, Lightning } from "@phosphor-icons/react";

const LANG_LABEL = { python: "Python", java: "Java", c: "C" };
const DIFF_TAG = { easy: "tag-green", medium: "tag-yellow", hard: "tag-red" };

export default function Coding() {
  const [problems, setProblems] = useState([]);
  const [current, setCurrent] = useState(null);
  const [lang, setLang] = useState("python");
  const [code, setCode] = useState("");
  const [stdin, setStdin] = useState("");
  const [output, setOutput] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get("/code/problems").then(r => setProblems(r.data)); }, []);

  const openProblem = async (id) => {
    const { data } = await api.get(`/code/problems/${id}`);
    setCurrent(data);
    setLang("python");
    setCode(data.starter.python || "");
    setOutput(null); setSubmitResult(null);
  };

  const switchLang = (l) => { setLang(l); if (current) setCode(current.starter[l] || ""); };

  const run = async () => {
    setBusy(true); setOutput(null);
    try {
      const { data } = await api.post("/code/run", { language: lang, code, stdin });
      setOutput(data);
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  const submit = async () => {
    if (!current) return;
    setBusy(true); setSubmitResult(null);
    try {
      const { data } = await api.post("/code/submit", { problem_id: current.id, language: lang, code });
      setSubmitResult(data);
      toast.success(`${data.passed}/${data.total} cases passed`);
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  if (!current) {
    return (
      <div data-testid="coding-list" className="space-y-8">
        <div>
          <div className="label-tag text-zinc-600">// CODING</div>
          <h1 className="font-display text-4xl md:text-5xl uppercase">Code. Run. Pass.</h1>
          <p className="font-mono-ih text-zinc-700 mt-2">Real execution. Java · Python · C. Cases scored automatically.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {problems.map(p => (
            <button key={p.id} onClick={() => openProblem(p.id)} data-testid={`code-prob-${p.id}`}
              className="brut p-5 text-left brut-hover bg-white">
              <Code size={28} weight="bold"/>
              <div className="font-display text-xl uppercase mt-3">{p.title}</div>
              <span className={`tag ${DIFF_TAG[p.difficulty]} mt-3 inline-block`}>{p.difficulty}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div data-testid="coding-editor" className="space-y-5">
      <div className="flex justify-between items-start gap-3 flex-wrap">
        <div>
          <button onClick={() => { setCurrent(null); }} className="label-tag underline" data-testid="code-back">← Problems</button>
          <h1 className="font-display text-3xl uppercase mt-1">{current.title}</h1>
        </div>
        <div className="flex gap-2">
          {Object.entries(LANG_LABEL).map(([k, l]) => (
            <button key={k} onClick={() => switchLang(k)} data-testid={`code-lang-${k}`}
              className={`tag ${lang === k ? "tag-blue" : ""}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="brut p-5 bg-white">
          <div className="label-tag mb-2">// PROBLEM</div>
          <div className="font-mono-ih text-sm whitespace-pre-wrap">{current.description}</div>
          {current.examples?.length > 0 && (
            <div className="mt-4">
              <div className="label-tag mb-2">Examples</div>
              {current.examples.map((e, i) => (
                <div key={i} className="brut p-3 bg-zinc-50 mb-2 font-mono-ih text-xs">
                  <div><b>In:</b> {e.input}</div>
                  <div><b>Out:</b> {e.output}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="brut-lg bg-black text-white">
          <div className="border-b-2 border-white p-2 label-tag flex justify-between">
            <span>// EDITOR · {LANG_LABEL[lang]}</span>
          </div>
          <textarea data-testid="code-editor" value={code} onChange={e => setCode(e.target.value)}
            className="w-full p-3 bg-black text-white font-mono-ih text-sm outline-none resize-none"
            style={{ minHeight: 360, caretColor: "#FFCC00" }} spellCheck={false}/>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="brut p-4 bg-white">
          <div className="label-tag mb-2">// CUSTOM INPUT</div>
          <textarea data-testid="code-stdin" value={stdin} onChange={e => setStdin(e.target.value)}
            className="w-full p-2 border-2 border-black font-mono-ih text-sm" rows={3} placeholder="stdin..."/>
          <div className="flex gap-2 mt-3">
            <button onClick={run} disabled={busy} className="btn-secondary" data-testid="code-run-btn"><Play weight="fill"/> Run</button>
            <button onClick={submit} disabled={busy} className="btn-primary" data-testid="code-submit-btn"><Lightning weight="fill"/> Submit All</button>
          </div>
        </div>
        <div className="brut p-4 bg-zinc-50">
          <div className="label-tag mb-2">// OUTPUT</div>
          {!output && !submitResult && <div className="font-mono-ih text-xs text-zinc-500">Run code to see output.</div>}
          {output && (
            <pre className="font-mono-ih text-xs whitespace-pre-wrap" data-testid="code-output">
              {output.compile_output ? `[compile]\n${output.compile_output}\n\n` : ""}
              {output.stdout || ""}
              {output.stderr ? `\n[stderr]\n${output.stderr}` : ""}
            </pre>
          )}
        </div>
      </div>

      {submitResult && (
        <div className="brut-lg p-5" data-testid="code-results">
          <div className="flex justify-between items-center mb-3">
            <div className="label-tag">// VERDICT</div>
            <span className={`tag ${submitResult.passed === submitResult.total ? "tag-green" : "tag-red"}`}>
              {submitResult.passed}/{submitResult.total} · {submitResult.score}%
            </span>
          </div>
          <div className="space-y-2">
            {submitResult.results.map((r, i) => (
              <div key={i} className={`brut p-3 ${r.passed ? "bg-green-50" : "bg-red-50"}`}>
                <div className="flex items-center gap-2 font-bold">
                  {r.passed ? <CheckCircle weight="fill" className="text-[#34C759]"/> : <XCircle weight="fill" className="text-[#FF3B30]"/>}
                  Case {i + 1}
                </div>
                <pre className="font-mono-ih text-xs mt-1"><b>In:</b> {r.input}{"\n"}<b>Expected:</b> {r.expected}{"\n"}<b>Got:</b> {r.actual || "(empty)"}</pre>
                {r.stderr && <pre className="font-mono-ih text-xs text-red-700 mt-1">{r.stderr}</pre>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
