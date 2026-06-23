import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export default function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="font-mono-ih label-tag" data-testid="protected-loading">Loading...</div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
