import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion } from "framer-motion";
import { Camera, MapPin, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ActivityIcon from "@/components/ActivityIcon";

const ACTIVITIES = ["Lifting", "Basketball", "Golf", "Running", "Pickleball"];

export default function ProfileSetup() {
  const [step, setStep] = useState(0);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const navigate = useNavigate();

  const steps = [
    // Step 0: Username + Bio
    <motion.div key="info" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">WHO ARE YOU?</h2>
        <p className="text-sm text-muted-foreground">Pick a handle. Make it count.</p>
      </div>
      <Input
        placeholder="@username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        className="h-12 bg-secondary border-border text-foreground text-lg"
      />
      <Textarea
        placeholder="Short bio — what's your sport?"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        className="bg-secondary border-border text-foreground resize-none"
        rows={3}
      />
    </motion.div>,
    // Step 1: Photo
    <motion.div key="photo" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">SHOW YOUR FACE</h2>
        <p className="text-sm text-muted-foreground">Real photos only. No fake profiles.</p>
      </div>
      <button className="w-full aspect-square max-w-[200px] mx-auto rounded-2xl border-2 border-dashed border-border bg-secondary flex flex-col items-center justify-center gap-3 text-muted-foreground hover:border-primary hover:text-primary transition-colors">
        <Camera size={40} />
        <span className="text-sm font-semibold">Upload Photo</span>
      </button>
    </motion.div>,
    // Step 2: Activities
    <motion.div key="activities" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">WHAT'S YOUR SPORT?</h2>
        <p className="text-sm text-muted-foreground">Select all that apply.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {ACTIVITIES.map((act) => {
          const isSelected = selected.includes(act);
          return (
            <button
              key={act}
              onClick={() =>
                setSelected((prev) =>
                  isSelected ? prev.filter((a) => a !== act) : [...prev, act]
                )
              }
              className={`flex items-center gap-3 p-4 rounded-lg border transition-all active-press ${
                isSelected
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-secondary text-muted-foreground"
              }`}
            >
              <ActivityIcon activity={act} size={20} />
              <span className="text-sm font-bold">{act}</span>
              {isSelected && <Check size={16} className="ml-auto" />}
            </button>
          );
        })}
      </div>
    </motion.div>,
    // Step 3: Location
    <motion.div key="location" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-foreground">DROP YOUR PIN</h2>
        <p className="text-sm text-muted-foreground">We need your location to find nearby meetups.</p>
      </div>
      <Button
        variant="outline"
        size="lg"
        className="w-full h-14 gap-3"
        onClick={() => {/* TODO: Geolocation */}}
      >
        <MapPin size={20} className="text-primary" />
        Enable Location
      </Button>
      <div className="w-full aspect-video rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground text-sm">
        Map preview
      </div>
    </motion.div>,
  ];

  return (
    <div className="min-h-svh bg-background flex flex-col px-6 py-8">
      {/* Progress */}
      <div className="flex gap-2 mb-8">
        {steps.map((_, i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors ${
              i <= step ? "bg-primary" : "bg-secondary"
            }`}
          />
        ))}
      </div>

      <div className="flex-1 flex flex-col justify-center max-w-sm mx-auto w-full">
        {steps[step]}
      </div>

      <div className="max-w-sm mx-auto w-full pt-6">
        <Button
          variant="hero"
          size="xl"
          className="w-full"
          onClick={() => {
            if (step < steps.length - 1) {
              setStep(step + 1);
            } else {
              navigate("/");
            }
          }}
        >
          {step < steps.length - 1 ? "NEXT" : "LET'S GO"}
        </Button>
      </div>
    </div>
  );
}
