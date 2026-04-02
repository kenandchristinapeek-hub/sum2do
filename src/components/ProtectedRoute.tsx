import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user) {
      // Save the attempted URL so we can redirect back after login
      sessionStorage.setItem("redirectAfterLogin", location.pathname + location.search);
      navigate("/auth", { replace: true });
    }
    // Redirect to profile setup if username is auto-generated (UUID-based) and no bio
    if (!loading && user && profile && /^user_[a-f0-9]{8}/i.test(profile.username) && !profile.bio) {
      navigate("/profile-setup", { replace: true });
    }
    // If user is banned, sign them out
    if (!loading && profile && (profile as any).is_banned) {
      navigate("/auth", { replace: true });
    }
  }, [user, loading, profile, navigate, location]);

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
