import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ChatMessage from "@/components/ChatMessage";
import { motion } from "framer-motion";

const MOCK_MESSAGES = [
  { id: "1", sender: "ironmike", text: "Who's ready for tomorrow? I'm thinking heavy bench day 💪", time: "4:32 PM", verified: true, isOwn: false },
  { id: "2", sender: "gymrat42", text: "I'm in. What weight are you working with?", time: "4:35 PM", verified: true, isOwn: false },
  { id: "3", sender: "you", text: "Let's aim for 225+ working sets. Warmup at 6:45?", time: "4:37 PM", verified: true, isOwn: true },
  { id: "4", sender: "ironmike", text: "Perfect. I'll bring the chalk. See you there.", time: "4:38 PM", verified: true, isOwn: false },
  { id: "5", sender: "liftqueen", text: "Count me in! Need a spot on OHP too", time: "4:45 PM", verified: false, isOwn: false },
];

export default function ChatPage() {
  const { meetupId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState(MOCK_MESSAGES);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        sender: "you",
        text: input.trim(),
        time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
        verified: true,
        isOwn: true,
      },
    ]);
    setInput("");
  };

  return (
    <div className="h-svh bg-background flex flex-col">
      {/* Header */}
      <div className="shrink-0 border-b border-border px-4 py-3 flex items-center gap-3 bg-background/95 backdrop-blur-sm">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <div>
          <h1 className="text-sm font-black tracking-tight text-foreground">MORNING PUSH/PULL</h1>
          <p className="text-xs text-muted-foreground">3 members</p>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto py-4 space-y-1">
        {messages.map((msg, i) => (
          <motion.div
            key={msg.id}
            initial={i >= MOCK_MESSAGES.length ? { opacity: 0, y: 10 } : false}
            animate={{ opacity: 1, y: 0 }}
          >
            <ChatMessage message={msg} />
          </motion.div>
        ))}
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-border px-4 py-3 bg-card">
        <div className="flex gap-2">
          <Input
            placeholder="Type a message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            className="h-11 bg-secondary border-border text-foreground flex-1"
          />
          <Button size="icon" className="h-11 w-11 shrink-0" onClick={handleSend} disabled={!input.trim()}>
            <Send size={18} />
          </Button>
        </div>
      </div>
    </div>
  );
}
