import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  message: {
    id: string;
    sender: string;
    text: string;
    time: string;
    verified: boolean;
    isOwn: boolean;
    avatar?: string;
  };
}

function generateAvatar(username: string) {
  // Generate a geometric hash-based color
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return { hue, letter: username[0]?.toUpperCase() || "?" };
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const avatar = generateAvatar(message.sender);

  return (
    <div className={cn("flex gap-2 px-4 py-1", message.isOwn && "flex-row-reverse")}>
      {!message.isOwn && (
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
          style={{ backgroundColor: `hsl(${avatar.hue} 60% 30%)`, color: `hsl(${avatar.hue} 60% 80%)` }}
        >
          {avatar.letter}
        </div>
      )}
      <div className={cn("max-w-[75%] space-y-0.5", message.isOwn && "items-end")}>
        {!message.isOwn && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span className="font-semibold">@{message.sender}</span>
            {message.verified && <CheckCircle2 size={11} className="text-primary" />}
          </div>
        )}
        <div
          className={cn(
            "rounded-lg px-3 py-2 text-sm",
            message.isOwn
              ? "bg-primary text-primary-foreground rounded-br-sm"
              : "bg-secondary text-secondary-foreground rounded-bl-sm"
          )}
        >
          {message.text}
        </div>
        <p className={cn("text-[10px] text-muted-foreground", message.isOwn && "text-right")}>
          {message.time}
        </p>
      </div>
    </div>
  );
}
