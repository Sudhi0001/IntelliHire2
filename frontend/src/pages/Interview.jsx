import { useState, useRef, useEffect } from "react";
import api, { apiError } from "@/lib/api";
import { toast } from "sonner";
import { Microphone, PaperPlaneTilt, Sparkle, ArrowRight } from "@phosphor-icons/react";

const TYPES = [
  { id: "hr", name: "HR", desc: "Personality, motivation, cultural fit." },
  { id: "technical", name: "Technical", desc: "Concepts, projects, problem solving." },
  { id: "behavioral", name: "Behavioral", desc: "STAR stories, conflicts, leadership." },
];

export default function Interview() {
  const [phase, setPhase] = useState("setup"); // setup | live | result
  const [type, setType] = useState("hr");
  const [role, setRole] = useState("Software Engineer");
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [evalResult, setEvalResult] = useState(null);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const start = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/interview/start", { interview_type: type, role });
      setSessionId(data.session_id);
      setMessages([{ role: "ai", content: data.message }]);
      setPhase("live");
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  const send = async (e) => {
    e?.preventDefault();
    if (!text.trim() || busy) return;
    const userMsg = text.trim();
    setMessages(m => [...m, { role: "user", content: userMsg }]);
    setText("");
    setBusy(true);
    try {
      const { data } = await api.post("/interview/message", { session_id: sessionId, message: userMsg });
      setMessages(m => [...m, { role: "ai", content: data.message }]);
      if (data.status === "ended") {
        toast.success("Interview ended. Evaluating...");
        await evaluate();
      }
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  const evaluate = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/interview/${sessionId}/evaluate`);
      setEvalResult(data);
      setPhase("result");
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  if (phase === "setup") {
    return (
      <div data-testid="interview-setup" className="space-y-8 max-w-4xl">
        <div>
          <div className="label-tag text-zinc-600">// AI INTERVIEW</div>
          <h1 className="font-display text-4xl md:text-5xl uppercase">Mock interview, on demand.</h1>
          <p className="font-mono-ih text-zinc-700 mt-2">5 questions. Scored on communication, technical depth, and confidence.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {TYPES.map((t, i) => {
const colors = [
  {
    bg: "var(--ih-red)",
    text: "white"
  },
  {
    bg: "var(--ih-yellow)",
    text: "#111"
  },
  {
    bg: "var(--ih-blue)",
    text: "white"
  }
];

const c = colors[i];            const active = type === t.id;
            return (
              <button key={t.id} data-testid={`int-type-${t.id}`} onClick={() => setType(t.id)}
                className={`brut p-5 text-left brut-pressable ${active ? c : "bg-white"}`}>
                <Microphone size={24} weight="bold"/>
                <div className="font-display text-xl uppercase mt-3">{t.name}</div>
                <div className="font-mono-ih text-xs mt-1 opacity-80">{t.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="brut p-6 flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <div className="label-tag mb-2">Target Role</div>
            <input data-testid="int-role-input" className="ih-input" value={role} onChange={e => setRole(e.target.value)} placeholder="e.g. Backend Engineer" />
          </div>
          <button data-testid="int-start-btn" onClick={start} disabled={busy} className="btn-primary">
            {busy ? "Starting..." : "Start Interview"} <ArrowRight size={16} weight="bold"/>
          </button>
        </div>
      </div>
    );
  }

  if (phase === "result" && evalResult) {
    return (
      <div data-testid="interview-result" className="space-y-8">
  <div>
    <div
      className="label-tag mb-2"
      style={{ color: "var(--ih-red)" }}
    >
      // EVALUATION
    </div>

    <h1
      className="font-display text-4xl uppercase"
      style={{ color: "var(--ih-blue)" }}
    >
      Interview Score.
    </h1>
  </div>

  <div className="grid grid-cols-2 md:grid-cols-4 gap-5">

    <div className="brut p-5 bg-[#FF6B35] text-white">
      <div className="label-tag">Overall</div>
      <div className="font-display text-4xl mt-2">
        {Math.round(evalResult.overall_score)}
      </div>
    </div>

    <div className="brut p-5 bg-[#FFD23F] text-black">
      <div className="label-tag">Communication</div>
      <div className="font-display text-4xl mt-2">
        {Math.round(evalResult.communication)}
      </div>
    </div>

    <div className="brut p-5 bg-[#004E98] text-white">
      <div className="label-tag">Technical</div>
      <div className="font-display text-4xl mt-2">
        {Math.round(evalResult.technical)}
      </div>
    </div>

    <div className="brut p-5 bg-[#2EC4B6] text-white">
      <div className="label-tag">Confidence</div>
      <div className="font-display text-4xl mt-2">
        {Math.round(evalResult.confidence)}
      </div>
    </div>

  </div>
        <div className="brut-lg p-6">
          <div className="label-tag text-zinc-600">// SUGGESTIONS</div>
          <h3 className="font-display text-2xl uppercase mb-4">How to improve</h3>
          <ul className="space-y-2">
            {(evalResult.suggestions || []).map((s, i) => (
              <li key={i} className="brut p-3 font-mono-ih text-sm flex gap-2"><Sparkle weight="fill" /><span>{s}</span></li>
            ))}
          </ul>
        </div>
        <button data-testid="int-restart-btn" onClick={() => { setPhase("setup"); setMessages([]); setEvalResult(null); }} className="btn-primary">
          Practice Again <ArrowRight size={16} weight="bold"/>
        </button>
      </div>
    );
  }

  // LIVE chat
  return (
    <div data-testid="interview-live" className="grid md:grid-cols-3 gap-6 h-[calc(100vh-100px)]">
      <div className="md:col-span-1 brut-lg p-5 bg-black text-white">
        <div className="label-tag text-[#FFCC00]">// LIVE</div>
        <div className="font-display text-2xl uppercase mt-2">{TYPES.find(t => t.id === type)?.name} ROUND</div>
        <div className="font-mono-ih text-sm mt-1 text-zinc-300">Role: {role}</div>
        <div className="mt-6 font-mono-ih text-xs text-zinc-400">
          Answer naturally. You'll be evaluated after 5 responses.
        </div>
        <button onClick={evaluate} disabled={busy} data-testid="int-end-btn" className="btn-secondary mt-6 w-full justify-center">End & Evaluate</button>
      </div>
      <div className="md:col-span-2 brut-lg p-5 bg-white flex flex-col">
        <div className="flex-1 overflow-y-auto pr-2 space-y-3" data-testid="int-messages">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] border-2 border-black p-3 font-mono-ih text-sm whitespace-pre-wrap
                ${m.role === "user" ? "bg-white" : "bg-black text-white"}`}>
                {m.content}
              </div>
            </div>
          ))}
          {busy && <div className="font-mono-ih text-xs text-zinc-500 label-tag" data-testid="int-thinking">AI is typing...</div>}
          <div ref={endRef}/>
        </div>
        <form onSubmit={send} className="mt-4 flex gap-2">
          <input data-testid="int-message-input" className="ih-input flex-1" value={text} onChange={e=>setText(e.target.value)} placeholder="Type your response..."/>
          <button data-testid="int-send-btn" type="submit" disabled={busy} className="btn-primary">
            <PaperPlaneTilt size={18} weight="fill"/>
          </button>
        </form>
      </div>
    </div>
  );
}
