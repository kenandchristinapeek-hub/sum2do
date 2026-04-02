import { useEffect, useState, useCallback } from "react";
import { Search, Trash2, Ban, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import { format } from "date-fns";
import { toast } from "sonner";

interface Message {
  id: string;
  content: string;
  created_at: string;
  meetup_id: string;
  sender: { id: string; username: string; is_banned: boolean } | null;
  meetup: { title: string } | null;
}

export default function Messages() {
  const { profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const PAGE_SIZE = 30;

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("messages")
      .select(
        "id, content, created_at, meetup_id, sender:profiles!messages_sender_id_fkey(id, username, is_banned), meetup:meetups(title)",
        { count: "exact" }
      )
      .order("created_at", { ascending: false });

    if (search) query = query.ilike("content", `%${search}%`);
    query = query.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    const { data, count, error } = await query;
    if (error) { toast.error("Failed to load messages"); setLoading(false); return; }
    setMessages((data as any) || []);
    setTotal(count || 0);
    setLoading(false);
  }, [search, page]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);
  useEffect(() => { setPage(0); }, [search]);

  const adminId = profile?.id ?? "";

  const deleteMessage = async (msg: Message) => {
    setActionLoading(msg.id + "_del");
    const { error } = await supabase.from("messages").delete().eq("id", msg.id);
    if (error) { toast.error("Failed to delete"); setActionLoading(null); return; }
    await logAdminAction(adminId, `Deleted message in meetup "${msg.meetup?.title || msg.meetup_id}"`, "message", msg.id);
    toast.success("Message deleted");
    setActionLoading(null);
    fetchMessages();
  };

  const banSender = async (msg: Message) => {
    if (!msg.sender) return;
    if (!confirm(`Ban @${msg.sender.username}?`)) return;
    setActionLoading(msg.id + "_ban");
    const { error } = await supabase.from("profiles").update({ is_banned: true }).eq("id", msg.sender.id);
    if (error) { toast.error("Failed to ban"); setActionLoading(null); return; }
    await logAdminAction(adminId, `Banned @${msg.sender.username} via message moderation`, "user", msg.sender.id);
    toast.success(`Banned @${msg.sender.username}`);
    setActionLoading(null);
    fetchMessages();
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tighter text-foreground">MESSAGES</h1>
        <p className="text-sm text-muted-foreground mt-1">{total.toLocaleString()} total</p>
      </div>

      <div className="relative max-w-md">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search message content…"
          className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
        />
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Sender</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Content</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Meetup</th>
                <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Sent</th>
                <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    {[...Array(5)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-secondary rounded animate-pulse w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : messages.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground text-sm">No messages found</td></tr>
              ) : (
                messages.map((msg) => (
                  <tr key={msg.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${msg.sender?.is_banned ? "text-destructive" : "text-primary"}`}>
                          @{msg.sender?.username || "?"}
                        </span>
                        {msg.sender?.is_banned && <span className="text-[10px] font-bold text-destructive bg-destructive/10 px-1 rounded">banned</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm text-foreground max-w-[300px] truncate">{msg.content}</p>
                    </td>
                    <td className="px-4 py-3">
                      <a href={`/meetup/${msg.meetup_id}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors max-w-[160px] truncate">
                        {msg.meetup?.title || msg.meetup_id.slice(0, 8)}
                        <ExternalLink size={10} className="shrink-0" />
                      </a>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                      {format(new Date(msg.created_at), "MMM d HH:mm")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {msg.sender && !msg.sender.is_banned && (
                          <button
                            onClick={() => banSender(msg)}
                            disabled={actionLoading === msg.id + "_ban"}
                            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                            title="Ban sender"
                          >
                            <Ban size={13} />
                          </button>
                        )}
                        <button
                          onClick={() => deleteMessage(msg)}
                          disabled={actionLoading === msg.id + "_del"}
                          className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                          title="Delete message"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => p - 1)} disabled={page === 0} className="px-3 py-1.5 text-xs bg-secondary rounded-lg disabled:opacity-40">Prev</button>
              <button onClick={() => setPage((p) => p + 1)} disabled={(page + 1) * PAGE_SIZE >= total} className="px-3 py-1.5 text-xs bg-secondary rounded-lg disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
