import { useEffect, useRef, useState } from "react";
import * as faceapi from "@vladmandic/face-api";
import { X, CheckCircle, XCircle, AlertTriangle, Loader2, ShieldCheck, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import { toast } from "sonner";

// ─── Model loading (runs once per session) ────────────────────────────────────
const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model";
let modelsLoaded = false;
let modelsLoading = false;
let modelsPromise: Promise<void> | null = null;

function ensureModels() {
  if (modelsLoaded) return Promise.resolve();
  if (modelsLoading && modelsPromise) return modelsPromise;
  modelsLoading = true;
  modelsPromise = Promise.all([
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
  ]).then(() => {
    modelsLoaded = true;
  });
  return modelsPromise;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function getDescriptor(img: HTMLImageElement): Promise<Float32Array | null> {
  const result = await faceapi
    .detectSingleFace(img, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
    .withFaceLandmarks()
    .withFaceDescriptor();
  return result ? result.descriptor : null;
}

function distanceToScore(d: number) {
  return Math.round(Math.max(0, Math.min(100, (1 - d) * 100)));
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface VerifyUser {
  id: string;
  username: string;
  profile_image: string | null;
}

type MatchResult = { score: number; distance: number } | "no_face" | null;
type VerifyPhase = "loading_models" | "loading_images" | "analyzing" | "done" | "error";

// ─── Circular score gauge ─────────────────────────────────────────────────────
function ScoreGauge({ score, size = 140 }: { score: number; size?: number }) {
  const r = size * 0.38;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const color = score >= 70 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444";

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1f1f1f" strokeWidth={size * 0.08} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={size * 0.08}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1s ease, stroke 0.5s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-black font-mono text-foreground">{score}%</span>
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">MATCH</span>
      </div>
    </div>
  );
}

// ─── Verdict badge ─────────────────────────────────────────────────────────────
function Verdict({ score }: { score: number }) {
  if (score >= 70) return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 border border-green-500/30">
      <CheckCircle size={14} className="text-green-500" />
      <span className="text-xs font-bold text-green-500">Faces match — recommend approve</span>
    </div>
  );
  if (score >= 50) return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-yellow-500/10 border border-yellow-500/30">
      <AlertTriangle size={14} className="text-yellow-500" />
      <span className="text-xs font-bold text-yellow-500">Uncertain — review manually</span>
    </div>
  );
  return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-destructive/10 border border-destructive/30">
      <XCircle size={14} className="text-destructive" />
      <span className="text-xs font-bold text-destructive">Faces don't match — recommend reject</span>
    </div>
  );
}

// ─── Photo tile ───────────────────────────────────────────────────────────────
function PhotoTile({ url, label, noFace }: { url: string | null; label: string; noFace?: boolean }) {
  return (
    <div className="space-y-2 flex-1 min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground text-center">{label}</p>
      <div className="aspect-square rounded-xl overflow-hidden border border-border bg-secondary relative">
        {url
          ? <img src={url} alt={label} className="w-full h-full object-cover" crossOrigin="anonymous" />
          : <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">No photo</div>
        }
        {noFace && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
            <div className="text-center px-2">
              <AlertTriangle size={18} className="text-yellow-500 mx-auto mb-1" />
              <p className="text-[10px] text-yellow-500 font-bold">No face detected</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
interface VerifyModalProps {
  user: VerifyUser;
  onClose: () => void;
  onDone: () => void;
}

export default function VerifyModal({ user, onClose, onDone }: VerifyModalProps) {
  const { profile: adminProfile } = useAuth();
  const adminId = adminProfile?.id ?? "";

  const [phase, setPhase] = useState<VerifyPhase>("loading_models");
  const [phaseLabel, setPhaseLabel] = useState("Loading face detection models…");
  const [idUrl, setIdUrl] = useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [profileUrl, setProfileUrl] = useState<string | null>(user.profile_image);

  const [selfieVsId, setSelfieVsId] = useState<MatchResult>(null);
  const [selfieVsProfile, setSelfieVsProfile] = useState<MatchResult>(null);
  const [actionLoading, setActionLoading] = useState<"approve" | "reject" | null>(null);

  // Hidden img elements used for face-api
  const idImgRef = useRef<HTMLImageElement>(null);
  const selfieImgRef = useRef<HTMLImageElement>(null);
  const profileImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    run();
  }, []);

  const run = async () => {
    try {
      // 1. Load models
      setPhase("loading_models");
      setPhaseLabel("Loading face detection models…");
      await ensureModels();

      // 2. Fetch signed URLs
      setPhase("loading_images");
      setPhaseLabel("Fetching verification documents…");

      const { data: prof } = await supabase
        .from("profiles")
        .select("verification_id_url, verification_selfie")
        .eq("id", user.id)
        .single();

      let fetchedIdUrl: string | null = null;
      let fetchedSelfieUrl: string | null = null;

      if (prof?.verification_id_url) {
        const { data } = await supabase.storage.from("verification").createSignedUrl(prof.verification_id_url, 3600);
        fetchedIdUrl = data?.signedUrl ?? null;
      }
      if (prof?.verification_selfie) {
        const { data } = await supabase.storage.from("verification").createSignedUrl(prof.verification_selfie, 3600);
        fetchedSelfieUrl = data?.signedUrl ?? null;
      }

      setIdUrl(fetchedIdUrl);
      setSelfieUrl(fetchedSelfieUrl);

      // 3. Wait for images to load in DOM
      setPhaseLabel("Loading images…");
      await waitForImages([idImgRef, selfieImgRef, profileImgRef]);

      // 4. Analyze
      setPhase("analyzing");
      setPhaseLabel("Analyzing faces…");

      const [selfieDesc, idDesc, profileDesc] = await Promise.all([
        selfieImgRef.current ? getDescriptor(selfieImgRef.current) : null,
        idImgRef.current ? getDescriptor(idImgRef.current) : null,
        profileImgRef.current ? getDescriptor(profileImgRef.current) : null,
      ]);

      // Selfie vs ID
      if (selfieDesc && idDesc) {
        const d = faceapi.euclideanDistance(selfieDesc, idDesc);
        setSelfieVsId({ score: distanceToScore(d), distance: d });
      } else {
        setSelfieVsId("no_face");
      }

      // Selfie vs Profile
      if (selfieDesc && profileDesc) {
        const d = faceapi.euclideanDistance(selfieDesc, profileDesc);
        setSelfieVsProfile({ score: distanceToScore(d), distance: d });
      } else {
        setSelfieVsProfile("no_face");
      }

      setPhase("done");
    } catch (err) {
      console.error(err);
      setPhase("error");
    }
  };

  const handleVerify = async (status: "verified" | "rejected") => {
    setActionLoading(status === "verified" ? "approve" : "reject");
    const { error } = await supabase.from("profiles").update({ verified_status: status }).eq("id", user.id);
    if (error) {
      toast.error("Action failed");
      setActionLoading(null);
      return;
    }
    await logAdminAction(adminId, `${status === "verified" ? "Verified" : "Rejected"} @${user.username}`, "user", user.id);
    toast.success(`@${user.username} ${status === "verified" ? "approved" : "rejected"}`);
    setActionLoading(null);
    onDone();
    onClose();
  };

  const mainScore = selfieVsId !== "no_face" && selfieVsId !== null ? selfieVsId.score : null;
  const secondaryScore = selfieVsProfile !== "no_face" && selfieVsProfile !== null ? selfieVsProfile.score : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-[#111] border border-white/10 rounded-2xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
              <ShieldCheck size={13} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-black text-white tracking-tight">IDENTITY VERIFICATION</p>
              <p className="text-[11px] text-white/40 font-medium">@{user.username}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white/80 transition-colors p-1">
            <X size={16} />
          </button>
        </div>

        {/* Loading / error state */}
        {(phase !== "done") && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            {phase === "error" ? (
              <>
                <AlertTriangle size={32} className="text-yellow-500" />
                <p className="text-sm text-white/60">Failed to analyze. Check console for details.</p>
                <button
                  onClick={run}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 text-white/80 text-xs font-bold hover:bg-white/15 transition-colors"
                >
                  <RefreshCw size={12} /> Retry
                </button>
              </>
            ) : (
              <>
                <div className="relative">
                  <div className="w-12 h-12 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
                </div>
                <p className="text-sm text-white/50 font-medium">{phaseLabel}</p>
              </>
            )}
          </div>
        )}

        {/* Results */}
        {phase === "done" && (
          <div className="p-5 space-y-5">

            {/* Score + photos row */}
            <div className="flex items-center gap-4">
              {/* Main score */}
              <div className="flex flex-col items-center gap-2 shrink-0">
                {mainScore !== null
                  ? <ScoreGauge score={mainScore} size={130} />
                  : (
                    <div className="w-[130px] h-[130px] rounded-full border-2 border-dashed border-white/10 flex items-center justify-center">
                      <div className="text-center">
                        <AlertTriangle size={20} className="text-yellow-500 mx-auto mb-1" />
                        <p className="text-[10px] text-white/40">No face</p>
                      </div>
                    </div>
                  )
                }
                <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Selfie vs ID</p>
              </div>

              {/* Photos */}
              <div className="flex gap-2 flex-1 min-w-0">
                <PhotoTile url={selfieUrl} label="Live Selfie" noFace={selfieVsId === "no_face"} />
                <PhotoTile url={idUrl} label="ID Document" noFace={selfieVsId === "no_face"} />
              </div>
            </div>

            {/* Verdict */}
            {mainScore !== null && (
              <div className="flex justify-center">
                <Verdict score={mainScore} />
              </div>
            )}

            {/* Secondary check: selfie vs profile */}
            <div className="bg-white/4 border border-white/8 rounded-xl p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/10 shrink-0">
                {profileUrl
                  ? <img src={profileUrl} alt="Profile" className="w-full h-full object-cover" crossOrigin="anonymous" />
                  : <div className="w-full h-full bg-white/5 flex items-center justify-center text-xs font-black text-white/40">{user.username?.[0]?.toUpperCase()}</div>
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white/60">Profile photo match</p>
                <p className="text-[11px] text-white/30">Does selfie match their profile photo?</p>
              </div>
              <div className="shrink-0 text-right">
                {secondaryScore !== null ? (
                  <>
                    <p className={`text-lg font-black font-mono ${secondaryScore >= 70 ? "text-green-500" : secondaryScore >= 50 ? "text-yellow-500" : "text-red-500"}`}>
                      {secondaryScore}%
                    </p>
                    <p className="text-[10px] text-white/30">match</p>
                  </>
                ) : (
                  <p className="text-xs text-yellow-500 font-bold">No face</p>
                )}
              </div>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => handleVerify("rejected")}
                disabled={!!actionLoading}
                className="flex items-center justify-center gap-2 py-3.5 rounded-xl border border-red-500/30 bg-red-500/5 text-red-400 font-bold text-sm hover:bg-red-500/15 hover:border-red-500/50 transition-all disabled:opacity-40"
              >
                {actionLoading === "reject" ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={15} />}
                Reject
              </button>
              <button
                onClick={() => handleVerify("verified")}
                disabled={!!actionLoading}
                className="flex items-center justify-center gap-2 py-3.5 rounded-xl bg-green-500 text-white font-bold text-sm hover:bg-green-600 transition-all disabled:opacity-40"
              >
                {actionLoading === "approve" ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={15} />}
                Approve
              </button>
            </div>

          </div>
        )}

        {/* Hidden imgs for face-api — must be in DOM for detection to work */}
        <div className="hidden" aria-hidden="true">
          {selfieUrl && <img ref={selfieImgRef} src={selfieUrl} crossOrigin="anonymous" alt="" />}
          {idUrl && <img ref={idImgRef} src={idUrl} crossOrigin="anonymous" alt="" />}
          {profileUrl && <img ref={profileImgRef} src={profileUrl} crossOrigin="anonymous" alt="" />}
        </div>

      </div>
    </div>
  );
}

// Wait for a list of img refs to finish loading
async function waitForImages(refs: React.RefObject<HTMLImageElement | null>[]) {
  await new Promise<void>((resolve) => {
    let tries = 0;
    const check = () => {
      const allReady = refs.every((r) => !r.current || r.current.complete);
      if (allReady || tries > 40) { resolve(); return; }
      tries++;
      setTimeout(check, 100);
    };
    // Small delay to let React render the hidden imgs
    setTimeout(check, 200);
  });
}
