import { useEffect, useRef, useState } from "react";
import api, { apiError } from "@/lib/api";
import { toast } from "sonner";
import { PaperPlaneTilt, ChatCircleDots, Sparkle } from "@phosphor-icons/react";

const PROMPTS = [
  "How do I crack Amazon?",
  "Build a 30-day DSA plan",
  "What projects should I have on my resume?",
  "How do I improve verbal aptitude fast?",
];

export default function Mentor() {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const sessionRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const ask = async (msg) => {
    const q = (msg ?? text).trim();
    if (!q || busy) return;
    setMessages(m => [...m, { role: "user", content: q }, { role: "ai", content: "" }]);
    setText("");
    setBusy(true);
    try {
      const url = `${process.env.REACT_APP_BACKEND_URL}/api/mentor/stream?message=${encodeURIComponent(q)}&session_id=${sessionRef.current || ""}`;
      const res = await fetch(url, { credentials: "include" });
      console.log("STATUS:", res.status);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const ev = JSON.parse(line.slice(6));
            console.log("EVENT:", ev);
            if (ev.type === "meta") sessionRef.current = ev.session_id;
            if (ev.type === "delta") {
              setMessages(m => {
                const copy = [...m];
                copy[copy.length - 1] = { role: "ai", content: copy[copy.length - 1].content + ev.content };
                return copy;
              });
            }
          } catch {}
        }
      }
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  return (
    <div data-testid="mentor-page" className="space-y-6 h-[calc(100vh-100px)] flex flex-col">
      <div>
        <div className="label-tag text-zinc-600">// AI CAREER MENTOR</div>
        <h1 className="font-display text-4xl uppercase">Ask anything.</h1>
      </div>

      <div className="brut-lg flex-1 flex flex-col bg-white">
        <div className="flex-1 overflow-y-auto p-5 space-y-3" data-testid="mentor-messages">
          {messages.length === 0 && (
            <div className="text-center py-10">
              <ChatCircleDots size={48} weight="bold" className="mx-auto opacity-50"/>
              <div className="font-display text-2xl uppercase mt-3">Start a conversation</div>
              <div className="grid sm:grid-cols-2 gap-3 max-w-2xl mx-auto mt-6">
                {PROMPTS.map((p, i) => (
                  <button key={i} onClick={() => ask(p)} data-testid={`mentor-prompt-${i}`}
                    className="brut p-3 text-left font-mono-ih text-sm brut-pressable">
                    <Sparkle weight="fill" className="inline mr-2"/>{p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] border-2 border-black p-3 font-mono-ih text-sm whitespace-pre-wrap
                ${m.role === "user" ? "bg-white" : "bg-black text-white"}`}>
                {m.content}
              </div>
            </div>
          ))}
          {busy && <div className="label-tag text-zinc-500" data-testid="mentor-thinking">Thinking...</div>}
          <div ref={endRef}/>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="border-t-2 border-black p-3 flex gap-2 bg-zinc-50">
          <input data-testid="mentor-input" className="ih-input flex-1" value={text} onChange={e=>setText(e.target.value)} placeholder="Ask about DSA, interviews, resume, companies..."/>
          <button data-testid="mentor-send-btn" type="submit" disabled={busy} className="btn-primary">
            <PaperPlaneTilt size={18} weight="fill"/>
          </button>
        </form>
      </div>
    </div>
  );
}
