import { useState, useRef } from "react";
import { X, Upload, ShieldCheck, ChevronRight, Loader2, CheckCircle2 } from "lucide-react";
import LiveCamera from "./LiveCamera";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface VerificationModalProps {
  onClose: () => void;
  onSubmitted: () => void;
}

type Step = "intro" | "id" | "selfie" | "review" | "done";

export default function VerificationModal({ onClose, onSubmitted }: VerificationModalProps) {
  const { user, profile } = useAuth();
  const [step, setStep] = useState<Step>("intro");
  const [idFile, setIdFile] = useState<File | null>(null);
  const [idPreview, setIdPreview] = useState<string | null>(null);
  const [selfieBlob, setSelfieBlob] = useState<Blob | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleIdSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIdFile(file);
    if (idPreview) URL.revokeObjectURL(idPreview);
    setIdPreview(URL.createObjectURL(file));
  };

  const handleSelfieCapture = (blob: Blob, previewUrl: string) => {
    setSelfieBlob(blob);
    setSelfiePreview(previewUrl);
    setStep("review");
  };

  const handleSubmit = async () => {
    if (!user || !profile || !idFile || !selfieBlob) return;
    setSubmitting(true);

    try {
      const uid = user.id;

      // Upload ID document
      const idPath = `${uid}/id.jpg`;
      const idCompressed = await compressForVerification(idFile, 1200);
      const { error: idErr } = await supabase.storage
        .from("verification")
        .upload(idPath, idCompressed, { upsert: true, contentType: "image/jpeg" });
      if (idErr) throw idErr;

      // Upload live selfie
      const selfiePath = `${uid}/selfie.jpg`;
      const { error: selfieErr } = await supabase.storage
        .from("verification")
        .upload(selfiePath, selfieBlob, { upsert: true, contentType: "image/jpeg" });
      if (selfieErr) throw selfieErr;

      // Store paths (not public URLs — these are private signed-URL paths)
      const { error: profileErr } = await supabase
        .from("profiles")
        .update({
          verification_id_url: idPath,
          verification_selfie: selfiePath,
          verified_status: "pending",
        } as any)
        .eq("id", profile.id);
      if (profileErr) throw profileErr;

      setStep("done");
      onSubmitted();
    } catch (err: any) {
      toast.error(err.message || "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const STEPS: Record<Step, number> = { intro: 0, id: 1, selfie: 2, review: 3, done: 4 };
  const totalSteps = 3;
  const currentStepNum = Math.min(STEPS[step], totalSteps);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={step === "done" ? onClose : undefined} />
      <div className="relative z-10 w-full sm:max-w-md bg-card border border-border rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92svh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-primary" />
            <span className="text-sm font-black tracking-tight text-foreground">GET VERIFIED</span>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors p-1">
            <X size={18} />
          </button>
        </div>

        {/* Progress bar (hidden on intro/done) */}
        {step !== "intro" && step !== "done" && (
          <div className="px-5 pt-3 shrink-0">
            <div className="flex gap-1.5">
              {Array.from({ length: totalSteps }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1 flex-1 rounded-full transition-colors ${i < currentStepNum ? "bg-primary" : "bg-secondary"}`}
                />
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1.5">Step {currentStepNum} of {totalSteps}</p>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">

          {/* Intro */}
          {step === "intro" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-black text-foreground">Verify Your Identity</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Verification builds trust in the community. Verified users get a checkmark on their profile.
                </p>
              </div>
              <div className="space-y-3">
                {[
                  { icon: "🪪", label: "Government-issued ID", desc: "Passport, driver's license, or national ID" },
                  { icon: "🤳", label: "Live selfie", desc: "A photo taken right now — no camera roll" },
                ].map((item) => (
                  <div key={item.label} className="flex items-start gap-3 p-3 bg-secondary/50 rounded-xl border border-border">
                    <span className="text-xl">{item.icon}</span>
                    <div>
                      <p className="text-sm font-bold text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-3">
                <p className="text-xs text-muted-foreground">
                  Your documents are stored privately and only reviewed by Sum2Do moderators. They are never shared or sold.
                </p>
              </div>
              <button
                onClick={() => setStep("id")}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition-colors"
              >
                Start Verification
                <ChevronRight size={16} />
              </button>
            </div>
          )}

          {/* Step 1: ID upload */}
          {step === "id" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-black text-foreground">Upload Your ID</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Take a photo of your government-issued ID. Make sure all four corners are visible and text is legible.
                </p>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleIdSelect}
              />

              {idPreview ? (
                <div className="space-y-3">
                  <div className="relative rounded-xl overflow-hidden border border-border bg-black" style={{ aspectRatio: "1.6" }}>
                    <img src={idPreview} alt="ID" className="w-full h-full object-contain" />
                  </div>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="w-full py-2.5 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
                  >
                    Retake ID Photo
                  </button>
                  <button
                    onClick={() => setStep("selfie")}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition-colors"
                  >
                    Looks Good — Next
                    <ChevronRight size={16} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center gap-3 py-12 rounded-xl border-2 border-dashed border-border bg-secondary/40 text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                >
                  <Upload size={28} />
                  <span className="text-sm font-bold">Photograph Your ID</span>
                  <span className="text-xs">Tap to open camera or files</span>
                </button>
              )}
            </div>
          )}

          {/* Step 2: Live selfie */}
          {step === "selfie" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-black text-foreground">Take a Live Selfie</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Position your face inside the oval. This photo must be taken right now — no photos from your camera roll.
                </p>
              </div>
              <LiveCamera
                onCapture={handleSelfieCapture}
                hint="Hold still and look directly at the camera"
              />
            </div>
          )}

          {/* Step 3: Review */}
          {step === "review" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-black text-foreground">Review & Submit</h2>
                <p className="text-sm text-muted-foreground mt-1">Make sure both images are clear before submitting.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Your ID</p>
                  <div className="rounded-xl overflow-hidden border border-border bg-black" style={{ aspectRatio: "1.4" }}>
                    {idPreview && <img src={idPreview} alt="ID" className="w-full h-full object-contain" />}
                  </div>
                  <button
                    onClick={() => { setSelfieBlob(null); setSelfiePreview(null); setStep("id"); }}
                    className="w-full text-xs text-muted-foreground hover:text-foreground py-1 transition-colors"
                  >
                    Retake
                  </button>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Your Selfie</p>
                  <div className="aspect-square rounded-xl overflow-hidden border border-border bg-black">
                    {selfiePreview && <img src={selfiePreview} alt="Selfie" className="w-full h-full object-cover" />}
                  </div>
                  <button
                    onClick={() => { setSelfieBlob(null); setSelfiePreview(null); setStep("selfie"); }}
                    className="w-full text-xs text-muted-foreground hover:text-foreground py-1 transition-colors"
                  >
                    Retake
                  </button>
                </div>
              </div>

              <div className="bg-secondary/50 rounded-xl p-3">
                <p className="text-xs text-muted-foreground">
                  A moderator will compare your ID to your selfie and profile photo. Reviews typically complete within 24 hours.
                </p>
              </div>

              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm disabled:opacity-60 hover:bg-primary/90 transition-colors"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                {submitting ? "Submitting…" : "Submit for Verification"}
              </button>
            </div>
          )}

          {/* Done */}
          {step === "done" && (
            <div className="flex flex-col items-center justify-center py-8 gap-4 text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <CheckCircle2 size={36} className="text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-black text-foreground">Submitted!</h2>
                <p className="text-sm text-muted-foreground mt-2 max-w-xs mx-auto">
                  Your verification is under review. You'll see a checkmark once approved — usually within 24 hours.
                </p>
              </div>
              <button
                onClick={onClose}
                className="px-8 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition-colors"
              >
                Done
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

async function compressForVerification(file: File, maxPx: number): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.9);
    };
    img.src = url;
  });
}
