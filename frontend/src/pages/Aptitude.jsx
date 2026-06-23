import { useEffect, useState, useRef } from "react";
import api, { apiError } from "@/lib/api";
import { toast } from "sonner";
import { Brain, Clock, ArrowRight, CheckCircle, XCircle, Lightning } from "@phosphor-icons/react";

const DIFFICULTIES = ["easy", "medium", "hard"];

export default function Aptitude() {
  const [phase, setPhase] = useState("select"); // select | test | result
  const [categories, setCategories] = useState([]);
  const [chosenCat, setChosenCat] = useState("quantitative");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [test, setTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [qIdx, setQIdx] = useState(0);
  const [timer, setTimer] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const startRef = useRef(0);

  useEffect(() => {
    api.get("/aptitude/categories").then(r => setCategories(r.data));
  }, []);

  useEffect(() => {
    if (phase !== "test") return;
    const id = setInterval(() => setTimer(Math.floor((Date.now() - startRef.current)/1000)), 1000);
    return () => clearInterval(id);
  }, [phase]);

  const startTest = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/aptitude/generate", { category: chosenCat, difficulty, count });
      setTest(data);
      setAnswers({});
      setQIdx(0);
      startRef.current = Date.now();
      setTimer(0);
      setPhase("test");
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  const pick = (opt) => setAnswers({ ...answers, [qIdx]: opt });

  const submitTest = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/aptitude/submit", {
        test_id: test.test_id,
        answers,
        time_taken_seconds: Math.floor((Date.now() - startRef.current) / 1000),
      });
      setResult(data);
      setPhase("result");
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  if (phase === "select") {
    return (
      <div data-testid="aptitude-select" className="space-y-8">
        <div>
          <div className="label-tag text-zinc-600">// APTITUDE</div>
          <h1 className="font-display text-4xl md:text-5xl uppercase">Pick your battle.</h1>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {categories.map((c, i) => {
            const colors = ["bg-[#FF3B30] text-white", "bg-[#FFCC00]", "bg-[#007AFF] text-white", "bg-[#34C759] text-white"];
            const active = chosenCat === c.id;
            return (
              <button key={c.id} data-testid={`apt-cat-${c.id}`} onClick={() => setChosenCat(c.id)}
                className={`brut p-5 text-left brut-pressable ${active ? colors[i % 4] : "bg-white"}`}>
                <Brain size={24} weight="bold"/>
                <div className="font-display text-xl uppercase mt-3">{c.name}</div>
                <div className="font-mono-ih text-xs mt-1 opacity-80">{c.description}</div>
              </button>
            );
          })}
        </div>

        <div className="brut p-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <div className="label-tag mb-2">Difficulty</div>
              <div className="flex gap-2">
                {DIFFICULTIES.map(d => (
                  <button key={d} data-testid={`apt-diff-${d}`}
                    onClick={() => setDifficulty(d)}
                    className={`tag ${difficulty === d ? "tag-blue" : ""}`}>{d}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="label-tag mb-2"># Questions</div>
              <div className="flex gap-2">
                {[3, 5, 7, 10].map(n => (
                  <button key={n} data-testid={`apt-count-${n}`}
                    onClick={() => setCount(n)}
                    className={`tag ${count === n ? "tag-blue" : ""}`}>{n}</button>
                ))}
              </div>
            </div>
            <div className="flex items-end">
              <button data-testid="apt-start-btn" onClick={startTest} disabled={busy} className="btn-primary w-full justify-center">
                {busy ? "Generating..." : "Start Test"} <ArrowRight size={16} weight="bold"/>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "test") {
    const q = test.questions[qIdx];
    const mm = String(Math.floor(timer / 60)).padStart(2, "0");
    const ss = String(timer % 60).padStart(2, "0");
    return (
      <div data-testid="aptitude-test" className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <div className="label-tag">Q {qIdx + 1} / {test.questions.length}</div>
          <div className="flex items-center gap-2 font-mono-ih text-2xl font-bold" data-testid="apt-timer">
            <Clock size={22} weight="bold"/> {mm}:{ss}
          </div>
        </div>
        <div className="brut-lg p-8 mb-6">
          <div className="font-display text-2xl mb-6" data-testid="apt-question">{q.question}</div>
          <div className="space-y-3">
            {q.options.map((o, i) => {
              const active = answers[qIdx] === i;
              return (
                <button key={i} data-testid={`apt-option-${i}`} onClick={() => pick(i)}
                  className={`w-full text-left p-4 border-2 border-black font-mono-ih flex gap-3 items-start transition
                  ${active ? "bg-[#FFCC00] shadow-[4px_4px_0_0_#0A0A0A]" : "bg-white hover:bg-zinc-50"}`}>
                  <span className="font-display text-lg">{String.fromCharCode(65 + i)}.</span>
                  <span>{o}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex justify-between">
          <button data-testid="apt-prev-btn" disabled={qIdx === 0} onClick={() => setQIdx(qIdx - 1)} className="btn-secondary">Previous</button>
          {qIdx < test.questions.length - 1 ? (
            <button data-testid="apt-next-btn" onClick={() => setQIdx(qIdx + 1)} className="btn-blue">Next</button>
          ) : (
            <button data-testid="apt-submit-btn" disabled={busy} onClick={submitTest} className="btn-primary">
              {busy ? "Scoring..." : "Submit Test"} <Lightning size={16} weight="bold"/>
            </button>
          )}
        </div>
      </div>
    );
  }

  // RESULT
  return (
    <div data-testid="aptitude-result" className="space-y-8">
      <div>
        <div className="label-tag text-zinc-600">// RESULT</div>
        <h1 className="font-display text-4xl uppercase">Your Score.</h1>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        <div className="brut p-5 bg-[#FF3B30] text-white"><div className="label-tag">Score</div><div className="font-mono-ih text-4xl font-bold mt-2">{result.score}</div></div>
        <div className="brut p-5 bg-[#FFCC00]"><div className="label-tag">Accuracy</div><div className="font-mono-ih text-4xl font-bold mt-2">{result.accuracy}%</div></div>
        <div className="brut p-5 bg-[#007AFF] text-white"><div className="label-tag">Speed</div><div className="font-mono-ih text-4xl font-bold mt-2">{result.speed_score}</div></div>
        <div className="brut p-5 bg-[#34C759] text-white"><div className="label-tag">Correct</div><div className="font-mono-ih text-4xl font-bold mt-2">{result.correct}/{result.total}</div></div>
      </div>

      <div className="space-y-4">
        {result.details.map((d, i) => (
          <div key={i} className={`brut p-5 ${d.is_correct ? "bg-white" : "bg-red-50"}`} data-testid={`apt-review-${i}`}>
            <div className="flex justify-between items-start gap-4 mb-3">
              <div className="font-display text-lg">{i + 1}. {d.question}</div>
              {d.is_correct ? <span className="tag tag-green">CORRECT</span> : <span className="tag tag-red">WRONG</span>}
            </div>
            <div className="space-y-1 font-mono-ih text-sm">
              {d.options.map((o, oi) => (
                <div key={oi} className={`p-2 border ${oi === d.correct_index ? "border-[#34C759] bg-green-50" : oi === d.chosen_index && !d.is_correct ? "border-[#FF3B30] bg-red-100" : "border-zinc-200"}`}>
                  {String.fromCharCode(65 + oi)}. {o}
                </div>
              ))}
            </div>
            {d.explanation && <div className="mt-3 brut p-3 bg-[#FFCC00] font-mono-ih text-sm"><b>Why:</b> {d.explanation}</div>}
          </div>
        ))}
      </div>

      <button data-testid="apt-restart-btn" onClick={() => { setPhase("select"); setResult(null); setTest(null); }} className="btn-primary">
        Take Another Test <ArrowRight size={16} weight="bold"/>
      </button>
    </div>
  );
}
