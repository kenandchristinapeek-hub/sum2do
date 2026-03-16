import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Users, MapPin, Clock, CheckCircle2, MessageSquare, Flag } from "lucide-react";
import ActivityIcon from "@/components/ActivityIcon";
import { motion } from "framer-motion";

const MOCK_MEETUP = {
  id: "1",
  title: "Morning Push/Pull",
  activity: "Lifting",
  location_name: "Gold's Gym Downtown",
  start_time: new Date(Date.now() + 3600000 * 4).toISOString(),
  participants: 3,
  max_participants: 5,
  creator: { username: "ironmike", verified: true, rating: 4.8 },
  description: "Heavy compound movements. Bench, rows, OHP. Intermediate level and above. Bring your game face.",
  participantList: [
    { username: "ironmike", verified: true },
    { username: "gymrat42", verified: true },
    { username: "liftqueen", verified: false },
  ],
};

export default function MeetupDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [joined, setJoined] = useState(false);
  const meetup = MOCK_MEETUP;

  return (
    <div className="min-h-svh bg-background">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-black tracking-tight text-foreground">MEETUP</h1>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="px-4 py-6 space-y-6 max-w-lg mx-auto"
      >
        {/* Activity Badge */}
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-full bg-primary/10 flex items-center gap-2">
            <ActivityIcon activity={meetup.activity} size={16} className="text-primary" />
            <span className="text-xs font-bold text-primary uppercase">{meetup.activity}</span>
          </div>
        </div>

        {/* Title */}
        <h2 className="text-3xl font-black tracking-tighter text-foreground">{meetup.title}</h2>

        {/* Meta */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin size={16} className="text-primary" />
            <span>{meetup.location_name}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock size={16} className="text-primary" />
            <span>
              {new Date(meetup.start_time).toLocaleString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users size={16} className="text-primary" />
            <span className="font-mono-tabular">
              {meetup.participants}/{meetup.max_participants} spots filled
            </span>
          </div>
        </div>

        {/* Description */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-sm text-foreground leading-relaxed">{meetup.description}</p>
        </div>

        {/* Host */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Hosted by</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-sm font-bold text-foreground">
                {meetup.creator.username[0].toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-1">
                  <span className="font-bold text-foreground">@{meetup.creator.username}</span>
                  {meetup.creator.verified && <CheckCircle2 size={14} className="text-primary" />}
                </div>
                <span className="text-xs text-muted-foreground">⭐ {meetup.creator.rating}</span>
              </div>
            </div>
            <Button variant="ghost" size="sm">
              <Flag size={14} />
            </Button>
          </div>
        </div>

        {/* Participants */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Squad</p>
          <div className="space-y-2">
            {meetup.participantList.map((p) => (
              <div key={p.username} className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground">
                  {p.username[0].toUpperCase()}
                </div>
                <span className="text-sm font-semibold text-foreground">@{p.username}</span>
                {p.verified && <CheckCircle2 size={12} className="text-primary" />}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant={joined ? "secondary" : "hero"}
            size="xl"
            className="flex-1"
            onClick={() => setJoined(!joined)}
          >
            {joined ? "LEAVE" : "JOIN MEETUP"}
          </Button>
          <Button
            variant="outline"
            size="xl"
            onClick={() => navigate(`/chat/${meetup.id}`)}
          >
            <MessageSquare size={20} />
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
