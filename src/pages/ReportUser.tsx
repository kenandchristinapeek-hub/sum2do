import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const REASONS = [
  "Creepy behavior",
  "Harassment",
  "Fake profile",
  "Spam",
  "Unsafe meetup behavior",
];

export default function ReportUser() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubmit = async () => {
    if (!profile || !userId || !reason) return toast.error("Select a reason");
    setSending(true);
    try {
      const { error } = await supabase.from("reports").insert({
        reporter_id: profile.id,
        reported_user_id: userId,
        reason,
        description: description || null,
      });
      if (error) throw error;
      toast.success("Report submitted. We'll review it.");
      navigate(-1);
    } catch (err: any) {
      toast.error(err.message || "Failed to submit report");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-svh bg-background">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-black tracking-tight text-foreground">REPORT USER</h1>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-lg mx-auto">
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Reason</label>
          <div className="space-y-2">
            {REASONS.map((r) => (
              <button
                key={r}
                onClick={() => setReason(r)}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-all active-press ${
                  reason === r
                    ? "border-destructive bg-destructive/10 text-destructive"
                    : "border-border bg-secondary text-muted-foreground"
                }`}
              >
                <span className="text-sm font-bold">{r}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Details (optional)</label>
          <Textarea
            placeholder="Describe what happened..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="bg-secondary border-border text-foreground resize-none"
            rows={4}
          />
        </div>

        <Button variant="destructive" size="xl" className="w-full" onClick={handleSubmit} disabled={!reason || sending}>
          {sending ? <Loader2 className="animate-spin" /> : "SUBMIT REPORT"}
        </Button>
      </div>
    </div>
  );
}
