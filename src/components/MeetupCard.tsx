import { Users, Clock, MapPin, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ActivityIcon from "./ActivityIcon";
import { motion } from "framer-motion";

export interface Meetup {
  id: string;
  title: string;
  activity: string;
  location_name: string;
  start_time: string;
  participants: number;
  max_participants: number;
  creator: {
    username: string;
    verified: boolean;
  };
  description?: string;
}

interface MeetupCardProps {
  meetup: Meetup;
  onJoin?: () => void;
  onOpen?: () => void;
}

export default function MeetupCard({ meetup, onJoin, onOpen }: MeetupCardProps) {
  const spotsLeft = meetup.max_participants - meetup.participants;
  const isFull = spotsLeft <= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-border bg-card rounded-lg p-4 space-y-3 active-press cursor-pointer"
      onClick={onOpen}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center">
            <ActivityIcon activity={meetup.activity} className="text-primary" />
          </div>
          <div>
            <h3 className="font-bold text-foreground leading-tight">{meetup.title}</h3>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{meetup.activity}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs font-mono-tabular text-muted-foreground">
          <Users size={14} />
          <span className={spotsLeft <= 2 ? "text-destructive" : "text-primary"}>
            {meetup.participants}/{meetup.max_participants}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <MapPin size={12} />
          {meetup.location_name}
        </span>
        <span className="flex items-center gap-1">
          <Clock size={12} />
          {new Date(meetup.start_time).toLocaleString("en-US", {
            weekday: "short",
            hour: "numeric",
            minute: "2-digit",
          })}
        </span>
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-1.5 text-xs text-surface-foreground">
          <span className="font-semibold">@{meetup.creator.username}</span>
          {meetup.creator.verified && (
            <CheckCircle2 size={13} className="text-primary" />
          )}
        </div>
        <Button
          size="sm"
          variant={isFull ? "secondary" : "default"}
          disabled={isFull}
          onClick={(e) => {
            e.stopPropagation();
            onJoin?.();
          }}
        >
          {isFull ? "Full" : "Join"}
        </Button>
      </div>
    </motion.div>
  );
}
