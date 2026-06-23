import { useEffect, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import {
  LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip,
  BarChart, Bar, CartesianGrid,
} from "recharts";
import { TrendUp, Target, Brain, Trophy, Microphone, FileText } from "@phosphor-icons/react";

const tipStyle = { background: "white", border: "2px solid #0A0A0A", boxShadow: "4px 4px 0 0 #0A0A0A", fontFamily: "JetBrains Mono", fontSize: 12 };

function Stat({ tone, label, value, suffix, color }) {
  return (
    <div
      className="brut p-5"
      style={{
        background: color,
        color: tone === "yellow" ? "#111" : "white"
      }}
    >
      <div className="label-tag opacity-80">{label}</div>

      <div className="font-display text-4xl mt-2">
        {value}{suffix}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recs, setRecs] = useState([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get("/dashboard/stats").then(r => setStats(r.data)).catch(e => setErr("Failed to load stats"));
    api.get("/learning/recommendations").then(r => setRecs(r.data)).catch(() => {});
  }, []);

  if (err) return <div data-testid="dash-error" className="brut p-6">{err}</div>;
  if (!stats) return <div data-testid="dash-loading" className="font-mono-ih label-tag">Loading dashboard...</div>;

  const series = stats.progress_series || [];

  return (
    <div data-testid="dashboard-page" className="space-y-8">
      <header className="flex flex-wrap justify-between items-end gap-4">
        <div>
          <div className="label-tag text-zinc-600">// DASHBOARD</div>
          <h1 className="font-display text-4xl md:text-5xl uppercase">Hello, {user?.name?.split(" ")[0] || "Student"}.</h1>
          <p className="font-mono-ih text-zinc-700 mt-2">Here's your placement readiness snapshot.</p>
        </div>
        <Link to="/app/aptitude" className="btn-primary" data-testid="dash-take-test-btn">Take Aptitude Test</Link>
      </header>

      {/* Stats */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-5" data-testid="dash-stats">
        <Stat
  tone="red"
  label="Highest Score"
  value={stats.highest_score}
  suffix=""
  color="var(--ih-red)"
/>

<Stat
  tone="yellow"
  label="Average Score"
  value={stats.average_score}
  suffix=""
  color="var(--ih-yellow)"
/>

<Stat
  tone="blue"
  label="Total Tests"
  value={stats.total_tests}
  suffix=""
  color="var(--ih-blue)"
/>

<Stat
  tone="green"
  label="Best Accuracy"
  value={stats.best_accuracy}
  suffix="%"
  color="var(--ih-green)"
/>
        
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Performance Chart */}
        <div className="lg:col-span-2 brut-lg p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <div className="label-tag text-zinc-600">Performance · Last 10 attempts</div>
              <h3 className="font-display text-2xl uppercase">Score Trend</h3>
            </div>
            <TrendUp size={28} weight="bold"/>
          </div>
          {series.length === 0 ? (
            <div className="font-mono-ih text-sm text-zinc-600 py-10 text-center border-2 border-dashed border-black">
              No attempts yet. <Link to="/app/aptitude" className="underline font-bold">Start your first test →</Link>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={series}>
                <CartesianGrid stroke="#0A0A0A" strokeOpacity={0.1} strokeDasharray="3 3"/>
                <XAxis dataKey="label" stroke="#0A0A0A" />
                <YAxis stroke="#0A0A0A" domain={[0, 100]} />
                <Tooltip contentStyle={tipStyle}/>
                <Line type="monotone" dataKey="score" stroke="#FF3B30" strokeWidth={3} dot={{ fill: "#0A0A0A", r: 4 }} />
                <Line type="monotone" dataKey="accuracy" stroke="#007AFF" strokeWidth={3} dot={{ fill: "#0A0A0A", r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Insights */}
        <div className="brut-lg p-6 bg-white">
          <div className="label-tag text-zinc-600 mb-2">Insights</div>
          <h3 className="font-display text-2xl uppercase mb-4">What to fix</h3>
          <div className="space-y-3" data-testid="dash-insights">
            {(stats.insights || []).length === 0 && <div className="font-mono-ih text-sm text-zinc-600">Complete a few tests to unlock insights.</div>}
            {(stats.insights || []).map((i, idx) => (
              <div key={idx} className={`brut p-3 ${i.type === "good" ? "bg-[#34C759] text-white" : i.type === "warn" ? "bg-[#FF3B30] text-white" : "bg-[#FFCC00]"}`}>
                <div className="font-mono-ih text-sm font-bold">{i.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="brut p-5 bg-white">
          <Microphone size={28} weight="bold"/>
          <div className="label-tag text-zinc-600 mt-3">Interview Score</div>
          <div className="font-mono-ih text-3xl font-bold">{stats.avg_interview_score}</div>
          <div className="font-mono-ih text-xs text-zinc-600">{stats.total_interviews} sessions</div>
          <Link to="/app/interview" className="btn-secondary mt-4 w-full justify-center text-xs">Practice</Link>
        </div>
        <div className="brut p-5 bg-white">
          <FileText size={28} weight="bold"/>
          <div className="label-tag text-zinc-600 mt-3">Latest ATS</div>
          <div className="font-mono-ih text-3xl font-bold">{stats.latest_ats ?? "—"}</div>
          <div className="font-mono-ih text-xs text-zinc-600">Resume analyzer</div>
          <Link to="/app/resume" className="btn-secondary mt-4 w-full justify-center text-xs">Analyze</Link>
        </div>
        <div className="brut p-5 bg-white">
          <Trophy size={28} weight="bold"/>
          <div className="label-tag text-zinc-600 mt-3">Weakest area</div>
          <div className="font-mono-ih text-xl font-bold">{stats.weakest_category ? stats.weakest_category.replace("_", " ") : "—"}</div>
          <div className="font-mono-ih text-xs text-zinc-600">Train this next</div>
          <Link to="/app/companies" className="btn-secondary mt-4 w-full justify-center text-xs">See readiness</Link>
        </div>
      </section>

      {recs.length > 0 && (
        <section className="brut-lg p-6" data-testid="dash-recs">
          <div className="label-tag text-zinc-600">// ADAPTIVE LEARNING</div>
          <h3 className="font-display text-2xl uppercase mb-4">Recommended for you</h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {recs.map((r, i) => (
              <div key={i} className="brut p-3 bg-[#FFCC00]" data-testid={`rec-${i}`}>
                <div className="label-tag mb-1">{r.category}</div>
                <div className="font-display text-base">{r.topic}</div>
                <div className="font-mono-ih text-xs text-zinc-700 mt-1">{r.reason}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
