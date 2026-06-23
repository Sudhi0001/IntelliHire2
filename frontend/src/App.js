import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import Protected from "@/components/Protected";
import Layout from "@/components/Layout";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Dashboard from "@/pages/Dashboard";
import Aptitude from "@/pages/Aptitude";
import Interview from "@/pages/Interview";
import Resume from "@/pages/Resume";
import Companies from "@/pages/Companies";
import Leaderboard from "@/pages/Leaderboard";
import Mentor from "@/pages/Mentor";
import Admin from "@/pages/Admin";
import Coding from "@/pages/Coding";
import Forum from "@/pages/Forum";
import Roadmap from "@/pages/Roadmap";

function AppShell({ children }) {
  return <Protected><Layout>{children}</Layout></Protected>;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{
          style: { border: "2px solid #0A0A0A", borderRadius: 0, fontFamily: "JetBrains Mono", boxShadow: "4px 4px 0 0 #0A0A0A" }
        }}/>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/app" element={<AppShell><Dashboard /></AppShell>} />
          <Route path="/app/aptitude" element={<AppShell><Aptitude /></AppShell>} />
          <Route path="/app/interview" element={<AppShell><Interview /></AppShell>} />
          <Route path="/app/resume" element={<AppShell><Resume /></AppShell>} />
          <Route path="/app/companies" element={<AppShell><Companies /></AppShell>} />
          <Route path="/app/leaderboard" element={<AppShell><Leaderboard /></AppShell>} />
          <Route path="/app/mentor" element={<AppShell><Mentor /></AppShell>} />
          <Route path="/app/coding" element={<AppShell><Coding /></AppShell>} />
          <Route path="/app/forum" element={<AppShell><Forum /></AppShell>} />
          <Route path="/app/roadmap" element={<AppShell><Roadmap /></AppShell>} />
          <Route path="/app/admin" element={<AppShell><Admin /></AppShell>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
