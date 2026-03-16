import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface ChatPreview {
  meetup_id: string;
  title: string;
  lastMessage: string;
  time: string;
}

export default function ChatsListPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    fetchChats();
  }, [profile]);

  const fetchChats = async () => {
    if (!profile) return;
    try {
      // Get meetups user is part of (as creator or participant)
      const { data: participantMeetups } = await supabase
        .from("meetup_participants")
        .select("meetup_id")
        .eq("user_id", profile.id);

      const { data: createdMeetups } = await supabase
        .from("meetups")
        .select("id")
        .eq("creator_id", profile.id);

      const meetupIds = new Set<string>();
      participantMeetups?.forEach((p) => meetupIds.add(p.meetup_id));
      createdMeetups?.forEach((m) => meetupIds.add(m.id));

      if (meetupIds.size === 0) {
        setChats([]);
        setLoading(false);
        return;
      }

      const ids = Array.from(meetupIds);
      const { data: meetups } = await supabase
        .from("meetups")
        .select("id, title")
        .in("id", ids);

      // Get latest message for each meetup
      const chatPreviews: ChatPreview[] = [];
      for (const meetup of meetups || []) {
        const { data: msgs } = await supabase
          .from("messages")
          .select("message_text, created_at")
          .eq("meetup_id", meetup.id)
          .order("created_at", { ascending: false })
          .limit(1);

        chatPreviews.push({
          meetup_id: meetup.id,
          title: meetup.title,
          lastMessage: msgs?.[0]?.message_text || "No messages yet",
          time: msgs?.[0]?.created_at
            ? new Date(msgs[0].created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
            : "",
        });
      }

      setChats(chatPreviews);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-svh bg-background pb-20">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3">
        <h1 className="text-2xl font-black tracking-tighter text-foreground">CHATS</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : chats.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          No chats yet. Join a meetup to start chatting!
        </div>
      ) : (
        <div className="divide-y divide-border">
          {chats.map((chat) => (
            <button
              key={chat.meetup_id}
              onClick={() => navigate(`/chat/${chat.meetup_id}`)}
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
                <p className="text-xs text-muted-foreground truncate mt-0.5">{chat.lastMessage}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      <BottomNav />
    </div>
  );
}
