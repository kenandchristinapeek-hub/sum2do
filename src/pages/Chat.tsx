import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ChatMessage from "@/components/ChatMessage";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Message {
  id: string;
  sender: string;
  text: string;
  time: string;
  verified: boolean;
  isOwn: boolean;
}

function markChatRead(meetupId: string) {
  const lastRead = JSON.parse(localStorage.getItem("chatLastRead") || "{}");
  lastRead[meetupId] = new Date().toISOString();
  localStorage.setItem("chatLastRead", JSON.stringify(lastRead));
}

function requestNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function sendBrowserNotification(title: string, body: string) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body, icon: "/favicon.ico" });
  }
}

export default function ChatPage() {
  const { meetupId } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [meetupTitle, setMeetupTitle] = useState("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const initialLoadDone = useRef(false);
  const isVisible = useRef(true);

  // Track page visibility for notifications
  useEffect(() => {
    const onVisible = () => { isVisible.current = !document.hidden; };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    if (!meetupId) return;

    // Mark as read when entering chat
    markChatRead(meetupId);

    supabase.from("meetups").select("title").eq("id", meetupId).single().then(({ data }) => {
      if (data) setMeetupTitle(data.title);
    }).catch(() => {});

    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from("messages")
        .select(`*, sender:profiles!messages_sender_id_fkey ( username, verified_status )`)
        .eq("meetup_id", meetupId)
        .order("created_at", { ascending: true });

      if (error) { toast.error("Failed to load messages"); return; }

      setMessages(
        (data || []).map((m: any) => ({
          id: m.id,
          sender: m.sender?.username || "unknown",
          text: m.message_text,
          time: new Date(m.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
          verified: m.sender?.verified_status === "verified",
          isOwn: m.sender_id === profile?.id,
        }))
      );
      initialLoadDone.current = true;
    };

    fetchMessages();

    const channel = supabase
      .channel(`meetup-chat-${meetupId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `meetup_id=eq.${meetupId}` },
        async (payload) => {
          const newMsg = payload.new as any;
          const { data: senderData } = await supabase
            .from("profiles")
            .select("username, verified_status")
            .eq("id", newMsg.sender_id)
            .single();

          const mapped: Message = {
            id: newMsg.id,
            sender: senderData?.username || "unknown",
            text: newMsg.message_text,
            time: new Date(newMsg.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
            verified: senderData?.verified_status === "verified",
            isOwn: newMsg.sender_id === profile?.id,
          };

          setMessages((prev) => {
            if (prev.find((m) => m.id === mapped.id)) return prev;
            return [...prev, mapped];
          });

          // Mark as read since we're looking at the chat
          markChatRead(meetupId);

          // Send browser notification if page is hidden and message is from someone else
          if (!mapped.isOwn && document.hidden) {
            sendBrowserNotification(
              meetupTitle || "New message",
              `@${mapped.sender}: ${mapped.text.slice(0, 60)}${mapped.text.length > 60 ? "…" : ""}`
            );
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [meetupId, profile?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: initialLoadDone.current ? "smooth" : "auto",
    });
    // Keep marking read as new messages arrive while chat is open
    if (meetupId) markChatRead(meetupId);
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !profile || !meetupId) return;
    setSending(true);
    try {
      const { error } = await supabase.from("messages").insert({
        meetup_id: meetupId,
        sender_id: profile.id,
        message_text: input.trim(),
      });
      if (error) throw error;
      setInput("");
    } catch (err: any) {
      toast.error(err.message || "Failed to send");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="h-svh bg-background flex flex-col">
      <div className="shrink-0 border-b border-border px-4 py-3 flex items-center gap-3 bg-background/95 backdrop-blur-sm">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <div>
          <h1 className="text-sm font-black tracking-tight text-foreground uppercase">{meetupTitle || "Chat"}</h1>
          <p className="text-xs text-muted-foreground">{messages.length} messages</p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto py-4 space-y-1">
        {messages.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">
            No messages yet. Say something!
          </div>
        )}
        {messages.map((msg) => (
          <motion.div key={msg.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <ChatMessage message={msg} />
          </motion.div>
        ))}
      </div>

      <div className="shrink-0 border-t border-border px-4 py-3 bg-card">
        <div className="flex gap-2">
          <Input
            placeholder="Type a message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            className="h-11 bg-secondary border-border text-foreground flex-1"
          />
          <Button size="icon" className="h-11 w-11 shrink-0" onClick={handleSend} disabled={!input.trim() || sending}>
            <Send size={18} />
          </Button>
        </div>
      </div>
    </div>
  );
}
