import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

export function useAdmin() {
  const { user } = useAuth();
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setRole(null);
      setLoading(false);
      return;
    }
    supabase.rpc("get_my_role").then(({ data }) => {
      setRole(data);
      setLoading(false);
    }).catch(() => {
      setRole(null);
      setLoading(false);
    });
  }, [user]);

  return {
    role,
    isAdmin: role === "admin",
    isModerator: role === "moderator" || role === "admin",
    loading,
  };
}
