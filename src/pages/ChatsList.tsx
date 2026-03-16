import { useNavigate } from "react-router-dom";
import { ArrowLeft, MessageSquare } from "lucide-react";
import BottomNav from "@/components/BottomNav";

const MOCK_CHATS = [
  { id: "1", title: "Morning Push/Pull", activity: "Lifting", lastMessage: "See you there.", time: "4:38 PM", unread: 2 },
  { id: "2", title: "5v5 Pickup Game", activity: "Basketball", lastMessage: "Courts are open!", time: "2:15 PM", unread: 0 },
  { id: "3", title: "Sunrise 10K", activity: "Running", lastMessage: "What pace are we targeting?", time: "Yesterday", unread: 1 },
];

export default function ChatsListPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-svh bg-background pb-20">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3">
        <h1 className="text-2xl font-black tracking-tighter text-foreground">CHATS</h1>
      </div>

      <div className="divide-y divide-border">
        {MOCK_CHATS.map((chat) => (
          <button
            key={chat.id}
            onClick={() => navigate(`/chat/${chat.id}`)}
            className="w-full px-4 py-4 flex items-center gap-3 text-left active-press hover:bg-secondary/50 transition-colors"
          >
            <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <MessageSquare size={20} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-foreground text-sm truncate">{chat.title}</h3>
                <span className="text-[10px] text-muted-foreground ml-2 shrink-0">{chat.time}</span>
              </div>
              <div className="flex items-center justify-between mt-0.5">
                <p className="text-xs text-muted-foreground truncate">{chat.lastMessage}</p>
                {chat.unread > 0 && (
                  <span className="ml-2 shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                    {chat.unread}
                  </span>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>

      <BottomNav />
    </div>
  );
}
