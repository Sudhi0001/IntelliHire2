import { useEffect, useState } from "react";
import api, { apiError } from "@/lib/api";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import {
  LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip,
  BarChart, Bar, CartesianGrid,
} from "recharts";
import { UsersThree, Brain, Microphone, FileText, MagnifyingGlass, TrashSimple, Pause, Play, ChartLineUp } from "@phosphor-icons/react";

const tip = { background: "white", border: "2px solid #0A0A0A", boxShadow: "4px 4px 0 0 #0A0A0A", fontFamily: "JetBrains Mono", fontSize: 12 };

function Stat({ tone, label, value, icon: Icon }) {
const c = {
  red: "bg-[#FF6B35] text-white",
  yellow: "bg-[#FFD23F] text-black",
  blue: "bg-[#004E98] text-white",
  green: "bg-[#2EC4B6] text-white",
  black: "bg-black text-white"
}[tone];  return (
    <div className={`brut p-5 ${c}`}>
      <div className="flex justify-between items-start"><Icon size={24} weight="bold" /></div>
      <div className="label-tag opacity-80 mt-2">{label}</div>
      <div className="font-mono-ih text-4xl font-bold mt-1">{value}</div>
    </div>
  );
}

export default function Admin() {
  const { user, loading } = useAuth();
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("overview");

  const loadAll = async () => {
    try {
      const [ov, us, ac] = await Promise.all([
        api.get("/admin/overview"),
        api.get("/admin/users", { params: { q } }),
        api.get("/admin/activity"),
      ]);
      setOverview(ov.data); setUsers(us.data); setActivity(ac.data);
    } catch (e) { toast.error(apiError(e)); }
  };

  useEffect(() => { if (user?.role === "admin") loadAll(); }, [user]);

  if (loading) return <div className="label-tag">Loading...</div>;
  if (user?.role !== "admin") return <Navigate to="/app" replace />;

  const search = async (e) => {
    e.preventDefault();
    const { data } = await api.get("/admin/users", { params: { q } });
    setUsers(data);
  };

  const removeUser = async (id) => {
    if (!confirm("Delete this user and all their data?")) return;
    try { await api.delete(`/admin/users/${id}`); toast.success("User deleted"); loadAll(); }
    catch (e) { toast.error(apiError(e)); }
  };

  const toggleSuspend = async (id, suspended) => {
    try { await api.patch(`/admin/users/${id}/suspend`, { suspended: !suspended }); toast.success(suspended ? "Reactivated" : "Suspended"); loadAll(); }
    catch (e) { toast.error(apiError(e)); }
  };

  return (
    <div data-testid="admin-page" className="space-y-8">
   <header className="flex flex-wrap justify-between items-end gap-3">
  <div>
    <div
      className="label-tag mb-2"
      style={{ color: "var(--ih-red)" }}
    >
      // ADMIN CONSOLE
    </div>

    <h1
      className="font-display text-4xl md:text-5xl uppercase"
      style={{ color: "var(--ih-blue)" }}
    >
      Platform Control.
    </h1>
  </div>

  <div className="flex gap-2">
    {[
      ["overview", "Overview"],
      ["users", "Users"],
      ["activity", "Activity"],
      ["questions", "Question Bank"],
    ].map(([k, l]) => (
      <button
        key={k}
        onClick={() => setTab(k)}
        data-testid={`admin-tab-${k}`}
        className={`tag ${tab === k ? "tag-blue" : ""}`}
      >
        {l}
      </button>
    ))}
  </div>
</header>

      {tab === "overview" && overview && (
        <>
         <section className="grid grid-cols-2 md:grid-cols-5 gap-4" data-testid="admin-stats">
  <Stat
    tone="red"
    icon={UsersThree}
    label="Users"
    value={overview.totals.users}
  />

  <Stat
    tone="yellow"
    icon={UsersThree}
    label="Students"
    value={overview.totals.students}
  />

  <Stat
    tone="blue"
    icon={Brain}
    label="Attempts"
    value={overview.totals.attempts}
  />

  <Stat
    tone="green"
    icon={Microphone}
    label="Interviews"
    value={overview.totals.interviews}
  />

  <Stat
    tone="blue"
    icon={FileText}
    label="Resumes"
    value={overview.totals.resumes}
  />
</section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="brut-lg p-6">
              <div className="label-tag text-zinc-600">Signups · Last 14 days</div>
              <h3 className="font-display text-2xl uppercase mb-4 flex items-center gap-2"><ChartLineUp/> Growth</h3>
              {overview.signup_series.length === 0 ? (
                <div className="font-mono-ih text-sm text-zinc-500 py-10 text-center border-2 border-dashed border-black">No signups data yet</div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={overview.signup_series}>
                    <CartesianGrid stroke="#0A0A0A" strokeOpacity={0.1} strokeDasharray="3 3" />
                    <XAxis dataKey="date" stroke="#0A0A0A" />
                    <YAxis stroke="#0A0A0A" allowDecimals={false} />
                    <Tooltip contentStyle={tip}/>
                    <Line type="monotone" dataKey="count" stroke="#FF6B35" strokeWidth={3} dot={{ fill: "#0A0A0A", r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="brut-lg p-6">
              <div className="label-tag text-zinc-600">Aptitude Categories · Avg Accuracy</div>
              <h3 className="font-display text-2xl uppercase mb-4">Category Pulse</h3>
              {overview.category_stats.length === 0 ? (
                <div className="font-mono-ih text-sm text-zinc-500 py-10 text-center border-2 border-dashed border-black">No attempts yet</div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={overview.category_stats}>
                    <CartesianGrid stroke="#0A0A0A" strokeOpacity={0.1} strokeDasharray="3 3" />
                    <XAxis dataKey="category" stroke="#0A0A0A" />
                    <YAxis stroke="#0A0A0A" domain={[0, 100]}/>
                    <Tooltip contentStyle={tip}/>
                    <Bar dataKey="avg_accuracy" fill="#007AFF" stroke="#0A0A0A" strokeWidth={2} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <section className="brut p-5 bg-[#FFCC00]">
            <div className="label-tag mb-2">Platform Averages</div>
            <div className="grid grid-cols-2 gap-4">
              <div><div className="font-mono-ih text-3xl font-bold">{overview.averages.accuracy}%</div><div className="font-mono-ih text-xs">Avg Accuracy</div></div>
              <div><div className="font-mono-ih text-3xl font-bold">{overview.averages.score}</div><div className="font-mono-ih text-xs">Avg Score</div></div>
            </div>
          </section>
        </>
      )}

      {tab === "users" && (
        <section className="space-y-4">
          <form onSubmit={search} className="flex gap-2">
            <div className="relative flex-1">
              <MagnifyingGlass size={18} className="absolute left-3 top-1/2 -translate-y-1/2"/>
              <input data-testid="admin-search" className="ih-input pl-10" placeholder="Search by name or email..." value={q} onChange={e=>setQ(e.target.value)}/>
            </div>
            <button className="btn-blue" data-testid="admin-search-btn">Search</button>
          </form>
          <div className="brut-lg overflow-x-auto bg-white">
            <table className="w-full">
              <thead>
                <tr className="bg-black text-white">
                  <th className="text-left p-3 label-tag">Name</th>
                  <th className="text-left p-3 label-tag">Email</th>
                  <th className="text-left p-3 label-tag">Role</th>
                  <th className="text-left p-3 label-tag">College</th>
                  <th className="text-right p-3 label-tag">Tests</th>
                  <th className="text-right p-3 label-tag">Interviews</th>
                  <th className="text-center p-3 label-tag">Status</th>
                  <th className="text-right p-3 label-tag">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} className="border-b border-zinc-300" data-testid={`admin-user-${u.id}`}>
                    <td className="p-3 font-mono-ih font-bold">{u.name}</td>
                    <td className="p-3 font-mono-ih text-sm">{u.email}</td>
                    <td className="p-3"><span className={`tag ${u.role === "admin" ? "tag-red" : ""}`}>{u.role}</span></td>
                    <td className="p-3 font-mono-ih text-sm text-zinc-700">{u.college || "—"}</td>
                    <td className="p-3 font-mono-ih text-right">{u.attempts}</td>
                    <td className="p-3 font-mono-ih text-right">{u.interviews}</td>
                    <td className="p-3 text-center">{u.suspended ? <span className="tag tag-red">SUSPENDED</span> : <span className="tag tag-green">ACTIVE</span>}</td>
                    <td className="p-3 text-right space-x-2 whitespace-nowrap">
                      {u.role !== "admin" && (
                        <>
                          <button onClick={() => toggleSuspend(u.id, u.suspended)} data-testid={`admin-suspend-${u.id}`}
                            className="inline-flex items-center gap-1 border-2 border-black bg-white px-2 py-1 text-xs font-bold uppercase hover:bg-[#FFCC00]">
                            {u.suspended ? <><Play size={12} weight="fill"/> Unsuspend</> : <><Pause size={12} weight="fill"/> Suspend</>}
                          </button>
                          <button onClick={() => removeUser(u.id)} data-testid={`admin-delete-${u.id}`}
                            className="inline-flex items-center gap-1 border-2 border-black bg-[#FF3B30] text-white px-2 py-1 text-xs font-bold uppercase hover:bg-black">
                            <TrashSimple size={12} weight="fill"/> Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={8} className="p-6 text-center font-mono-ih text-zinc-500">No users found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "activity" && (
        <section className="brut-lg overflow-x-auto bg-white">
          <table className="w-full">
            <thead>
              <tr className="bg-black text-white">
                <th className="text-left p-3 label-tag">User</th>
                <th className="text-left p-3 label-tag">Email</th>
                <th className="text-left p-3 label-tag">Category</th>
                <th className="text-right p-3 label-tag">Score</th>
                <th className="text-right p-3 label-tag">Accuracy</th>
                <th className="text-right p-3 label-tag">When</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((a, i) => (
                <tr key={i} className="border-b border-zinc-300" data-testid={`admin-activity-${i}`}>
                  <td className="p-3 font-mono-ih font-bold">{a.user}</td>
                  <td className="p-3 font-mono-ih text-sm">{a.email}</td>
                  <td className="p-3 font-mono-ih text-sm">{a.category}</td>
                  <td className="p-3 font-mono-ih text-right">{a.score}</td>
                  <td className="p-3 font-mono-ih text-right">{a.accuracy}%</td>
                  <td className="p-3 font-mono-ih text-right text-xs text-zinc-600">{a.created_at?.slice(0, 16).replace("T", " ")}</td>
                </tr>
              ))}
              {activity.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center font-mono-ih text-zinc-500">No activity yet</td></tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {tab === "questions" && <QuestionBank/>}
    </div>
  );
}

function QuestionBank() {
  const [items, setItems] = useState([]);
  const [adding, setAdding] = useState(false);
  const empty = { category: "quantitative", difficulty: "medium", question: "", options: ["", "", "", ""], correct_index: 0, explanation: "" };
  const [form, setForm] = useState(empty);
  const load = async () => { const { data } = await api.get("/admin/questions"); setItems(data); };
  useEffect(() => { load(); }, []);
  const save = async (e) => {
    e.preventDefault();
    try { await api.post("/admin/questions", form); setForm(empty); setAdding(false); toast.success("Added"); load(); }
    catch (e) { toast.error(apiError(e)); }
  };
  const del = async (id) => { if (!confirm("Delete?")) return; await api.delete(`/admin/questions/${id}`); load(); };
  return (
    <section className="space-y-4" data-testid="admin-qb">
      <button onClick={() => setAdding(!adding)} className="btn-primary" data-testid="qb-add-btn">{adding ? "Cancel" : "+ Add Question"}</button>
      {adding && (
        <form onSubmit={save} className="brut-lg p-5 space-y-3" data-testid="qb-form">
          <div className="grid md:grid-cols-2 gap-3">
            <select className="ih-input" value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
              {["quantitative","logical","verbal","data_interpretation"].map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="ih-input" value={form.difficulty} onChange={e => setForm({...form, difficulty: e.target.value})}>
              {["easy","medium","hard"].map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <textarea required className="ih-input" rows={2} placeholder="Question..." value={form.question} onChange={e => setForm({...form, question: e.target.value})}/>
          {form.options.map((o, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input type="radio" checked={form.correct_index === i} onChange={() => setForm({...form, correct_index: i})}/>
              <input required className="ih-input flex-1" placeholder={`Option ${String.fromCharCode(65+i)}`} value={o} onChange={e => { const opts=[...form.options]; opts[i]=e.target.value; setForm({...form, options: opts}); }}/>
            </div>
          ))}
          <input className="ih-input" placeholder="Explanation (optional)" value={form.explanation} onChange={e => setForm({...form, explanation: e.target.value})}/>
          <button className="btn-primary" data-testid="qb-save">Save</button>
        </form>
      )}
      <div className="space-y-2">
        {items.length === 0 && <div className="brut p-6 font-mono-ih text-sm text-zinc-500">No custom questions yet.</div>}
        {items.map(q => (
          <div key={q.id} className="brut p-4 bg-white" data-testid={`qb-item-${q.id}`}>
            <div className="flex justify-between gap-3">
              <div className="flex-1">
                <div className="flex gap-2 mb-2"><span className="tag">{q.category}</span><span className="tag tag-yellow">{q.difficulty}</span></div>
                <div className="font-display text-base">{q.question}</div>
                <ul className="mt-1 font-mono-ih text-xs space-y-0.5">
                  {q.options.map((o, i) => <li key={i} className={i === q.correct_index ? "font-bold text-[#34C759]" : ""}>{String.fromCharCode(65+i)}. {o}</li>)}
                </ul>
              </div>
              <button onClick={() => del(q.id)} className="tag tag-red self-start" data-testid={`qb-del-${q.id}`}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
