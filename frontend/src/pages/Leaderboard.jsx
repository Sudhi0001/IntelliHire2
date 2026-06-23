import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Trophy, Crown } from "@phosphor-icons/react";

const PERIODS = [["all", "All Time"], ["month", "This Month"], ["week", "This Week"]];

export default function Leaderboard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("all");
  const [college, setCollege] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await api.get("/leaderboard", { params: { period, college } });
    setRows(data); setLoading(false);
  };
  useEffect(() => { load(); }, [period]);

  return (
    <div data-testid="leaderboard-page" className="space-y-6">
      <div>
        <div className="label-tag text-zinc-600">// LEADERBOARD</div>
        <h1 className="font-display text-4xl md:text-5xl uppercase">Top performers.</h1>
      </div>

      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex gap-2">
          {PERIODS.map(([k, l]) => (
            <button key={k} onClick={() => setPeriod(k)} data-testid={`lb-period-${k}`}
              className={`tag ${period === k ? "tag-blue" : ""}`}>{l}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex gap-2 flex-1 max-w-md">
          <input data-testid="lb-college" className="ih-input flex-1" placeholder="Filter by college..." value={college} onChange={e => setCollege(e.target.value)}/>
          <button className="btn-secondary" data-testid="lb-filter-btn">Filter</button>
        </form>
      </div>

      {loading ? <div className="label-tag">Loading...</div> :
        rows.length === 0 ? (
          <div className="brut-lg p-10 text-center">
            <Trophy size={48} weight="bold" className="mx-auto opacity-40"/>
            <div className="font-display text-2xl uppercase mt-4">No rankings yet</div>
          </div>
        ) : (
          <div className="brut-lg overflow-x-auto bg-white">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-black text-white">
                  <th className="text-left p-3 label-tag">Rank</th>
                  <th className="text-left p-3 label-tag">Name</th>
                  <th className="text-left p-3 label-tag">College</th>
                  <th className="text-right p-3 label-tag">Tests</th>
                  <th className="text-right p-3 label-tag">Accuracy</th>
                  <th className="text-right p-3 label-tag">Total Score</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={`${i === 0 ? "bg-[#FFCC00]" : i % 2 ? "bg-zinc-50" : "bg-white"} border-b border-zinc-300`} data-testid={`lb-row-${r.rank}`}>
                    <td className="p-3 font-display text-xl">{i === 0 ? <Crown weight="fill" className="inline mr-1" size={20}/> : null}#{r.rank}</td>
                    <td className="p-3 font-mono-ih font-bold">{r.name}</td>
                    <td className="p-3 font-mono-ih text-sm text-zinc-700">{r.college || "—"}</td>
                    <td className="p-3 font-mono-ih text-right">{r.tests}</td>
                    <td className="p-3 font-mono-ih text-right">{r.avg_accuracy}%</td>
                    <td className="p-3 font-mono-ih text-right font-bold">{r.total_score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
    </div>
  );
}
