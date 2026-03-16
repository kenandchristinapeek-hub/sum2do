import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, profile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
    }
    // If user exists but profile has no bio/username set (auto-generated), redirect to setup
    if (!loading && user && profile && profile.username.startsWith("user_") && !profile.bio) {
      navigate("/profile-setup", { replace: true });
    }
    // If user is banned, sign them out
    if (!loading && profile && (profile as any).is_banned) {
      navigate("/auth", { replace: true });
    }
  }, [user, loading, profile, navigate]);

  if (loading) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null;
  if ((profile as any)?.is_banned) return null;

  return <>{children}</>;
}
