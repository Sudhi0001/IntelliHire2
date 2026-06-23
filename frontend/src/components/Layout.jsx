import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  House, ChartLineUp, Brain, Microphone, FileText,
  Buildings, Trophy, ChatCircleDots, SignOut, Lightning, Shield,
  Code, ChatsCircle, MapTrifold
} from "@phosphor-icons/react";

const navItems = [
  { to: "/app", label: "Dashboard", icon: House, end: true, tid: "nav-dashboard" },
  { to: "/app/aptitude", label: "Aptitude", icon: Brain, tid: "nav-aptitude" },
  { to: "/app/coding", label: "Coding", icon: Code, tid: "nav-coding" },
  { to: "/app/interview", label: "AI Interview", icon: Microphone, tid: "nav-interview" },
  { to: "/app/resume", label: "Resume", icon: FileText, tid: "nav-resume" },
  { to: "/app/roadmap", label: "Roadmap", icon: MapTrifold, tid: "nav-roadmap" },
  { to: "/app/companies", label: "Companies", icon: Buildings, tid: "nav-companies" },
  { to: "/app/leaderboard", label: "Leaderboard", icon: Trophy, tid: "nav-leaderboard" },
  { to: "/app/forum", label: "Forum", icon: ChatsCircle, tid: "nav-forum" },
  { to: "/app/mentor", label: "AI Mentor", icon: ChatCircleDots, tid: "nav-mentor" },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const handleLogout = async () => { await logout(); nav("/"); };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="md:w-64 md:min-h-screen border-r-[3px] border-black bg-white md:sticky md:top-0">
        <div className="p-5 border-b-[3px] border-black flex items-center gap-2">
          <div className="w-9 h-9 bg-[#FF3B30] border-2 border-black flex items-center justify-center">
            <Lightning weight="fill" size={22} />
          </div>
          <div>
            <div className="font-display text-xl leading-none">INTELLI<span className="text-[#FF3B30]">HIRE</span></div>
            <div className="label-tag text-[10px] mt-1 text-zinc-600">PLACEMENT OS</div>
          </div>
        </div>

        <nav className="p-3 space-y-2" data-testid="sidebar-nav">
          {navItems.map(({ to, label, icon: Icon, end, tid }) => (
            <NavLink
              key={to} to={to} end={end} data-testid={tid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 border-2 transition-all font-bold uppercase text-sm tracking-wide
                ${isActive
                  ? "bg-black text-white border-black"
                  : "bg-white text-black border-transparent hover:border-black hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[4px_4px_0_0_#0A0A0A]"}`
              }
            >
              <Icon size={18} weight="bold" />
              <span>{label}</span>
            </NavLink>
          ))}
          {user?.role === "admin" && (
            <NavLink to="/app/admin" data-testid="nav-admin"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 border-2 transition-all font-bold uppercase text-sm tracking-wide mt-4
                ${isActive
                  ? "bg-[#FF3B30] text-white border-black"
                  : "bg-[#FFCC00] text-black border-black hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[4px_4px_0_0_#0A0A0A]"}`
              }
            >
              <Shield size={18} weight="fill" />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="p-4 border-t-[3px] border-black mt-4">
          <div className="brut p-3 mb-3">
            <div className="label-tag text-[10px] text-zinc-600">Signed in as</div>
            <div className="font-bold truncate" data-testid="user-name">{user?.name}</div>
            <div className="font-mono-ih text-xs text-zinc-600 truncate">{user?.email}</div>
          </div>
          <button onClick={handleLogout} className="btn-secondary w-full justify-center" data-testid="logout-btn">
            <SignOut size={16} weight="bold" /> Logout
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-6 lg:p-10 overflow-x-hidden">{children}</main>
    </div>
  );
}
