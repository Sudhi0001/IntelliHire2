import { useEffect, useState } from "react";
import api, { apiError } from "@/lib/api";
import { toast } from "sonner";
import { ChatsCircle, PaperPlaneTilt, Plus, ArrowLeft } from "@phosphor-icons/react";

const CATS = ["general", "aptitude", "coding", "interview", "resume", "company-tips"];

export default function Forum() {
  const [threads, setThreads] = useState([]);
  const [open, setOpen] = useState(null);
  const [posts, setPosts] = useState([]);
  const [newReply, setNewReply] = useState("");
  const [creating, setCreating] = useState(false);
  const [nt, setNt] = useState({ title: "", body: "", category: "general" });

  const loadThreads = async () => { const { data } = await api.get("/forum/threads"); setThreads(data); };
  useEffect(() => { loadThreads(); }, []);

  const openThread = async (id) => {
    const { data } = await api.get(`/forum/threads/${id}`);
    setOpen(data.thread); setPosts(data.posts);
  };

  const reply = async (e) => {
    e.preventDefault();
    if (!newReply.trim()) return;
    try {
      await api.post(`/forum/threads/${open.id}/posts`, { body: newReply });
      setNewReply(""); openThread(open.id);
    } catch (e) { toast.error(apiError(e)); }
  };

  const createThread = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/forum/threads", nt);
      setCreating(false); setNt({ title: "", body: "", category: "general" });
      loadThreads(); openThread(data.id);
    } catch (e) { toast.error(apiError(e)); }
  };

  if (open) return (
    <div data-testid="forum-thread" className="space-y-4">
      <button onClick={() => setOpen(null)} className="label-tag underline flex items-center gap-1" data-testid="forum-back"><ArrowLeft size={14}/> Back</button>
      <div className="brut-lg p-5">
        <span className="tag tag-blue">{open.category}</span>
        <h1 className="font-display text-3xl uppercase mt-3">{open.title}</h1>
        <div className="font-mono-ih text-sm mt-2 whitespace-pre-wrap">{open.body}</div>
        <div className="label-tag mt-3 text-zinc-600">By {open.author_name} {open.author_college ? `· ${open.author_college}` : ""}</div>
      </div>
      <div className="space-y-3">
        {posts.map(p => (
          <div key={p.id} className="brut p-4 bg-white" data-testid={`forum-post-${p.id}`}>
            <div className="label-tag text-zinc-600">{p.author_name} {p.author_college ? `· ${p.author_college}` : ""}</div>
            <div className="font-mono-ih text-sm mt-2 whitespace-pre-wrap">{p.body}</div>
          </div>
        ))}
        {posts.length === 0 && <div className="font-mono-ih text-sm text-zinc-500">No replies yet. Be the first.</div>}
      </div>
      <form onSubmit={reply} className="brut p-4 bg-white flex gap-2">
        <input data-testid="forum-reply-input" className="ih-input flex-1" value={newReply} onChange={e => setNewReply(e.target.value)} placeholder="Write a reply..."/>
        <button data-testid="forum-reply-btn" className="btn-primary"><PaperPlaneTilt weight="fill"/></button>
      </form>
    </div>
  );

  return (
    <div data-testid="forum-page" className="space-y-6">
      <header className="flex justify-between items-end flex-wrap gap-3">
        <div>
          <div className="label-tag text-zinc-600">// FORUM</div>
          <h1 className="font-display text-4xl uppercase">Student Discussion</h1>
        </div>
        <button onClick={() => setCreating(!creating)} className="btn-primary" data-testid="forum-new-btn"><Plus weight="bold"/> New Thread</button>
      </header>

      {creating && (
        <form onSubmit={createThread} className="brut-lg p-5 space-y-3" data-testid="forum-new-form">
          <input required value={nt.title} onChange={e => setNt({...nt, title: e.target.value})} className="ih-input" placeholder="Thread title" data-testid="forum-new-title"/>
          <select value={nt.category} onChange={e => setNt({...nt, category: e.target.value})} className="ih-input" data-testid="forum-new-cat">
            {CATS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <textarea required value={nt.body} onChange={e => setNt({...nt, body: e.target.value})} className="ih-input" rows={4} placeholder="Start the conversation..." data-testid="forum-new-body"/>
          <button className="btn-primary" data-testid="forum-new-submit">Post Thread</button>
        </form>
      )}

      <div className="space-y-3">
        {threads.length === 0 && (
          <div className="brut-lg p-10 text-center">
            <ChatsCircle size={48} weight="bold" className="mx-auto opacity-40"/>
            <div className="font-display text-2xl uppercase mt-4">No threads yet</div>
            <div className="font-mono-ih text-sm text-zinc-600 mt-2">Be the first to start a conversation.</div>
          </div>
        )}
        {threads.map(t => (
          <button key={t.id} onClick={() => openThread(t.id)} data-testid={`forum-thread-${t.id}`}
            className="w-full text-left brut p-4 bg-white brut-hover">
            <div className="flex justify-between items-start gap-3">
              <div className="flex-1">
                <span className="tag">{t.category}</span>
                <div className="font-display text-xl mt-2">{t.title}</div>
                <div className="font-mono-ih text-xs text-zinc-600 mt-1">{t.author_name} · {t.post_count} replies</div>
              </div>
              <ChatsCircle size={24} weight="bold"/>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
