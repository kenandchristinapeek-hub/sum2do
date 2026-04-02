import { useState, useEffect } from "react";
import { ArrowLeft, Eye, Ban, Trash2, Shield, MessageSquareX, UserX, CheckCircle, MapPin, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/hooks/useAdmin";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const [reports, setReports] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [pendingPins, setPendingPins] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalUsers: 0, activeReports: 0, bannedUsers: 0 });
  const [loading, setLoading] = useState(true);
  const [banReason, setBanReason] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      toast.error("Access denied");
      navigate("/", { replace: true });
    }
  }, [isAdmin, adminLoading, navigate]);

  useEffect(() => {
    if (isAdmin) fetchData();
  }, [isAdmin]);

  const fetchData = async () => {
    try {
      const [reportsRes, usersRes, pinsRes] = await Promise.all([
        supabase
          .from("reports")
          .select(`*, reporter:profiles!reports_reporter_id_fkey ( username ), reported:profiles!reports_reported_user_id_fkey ( username, is_banned )`)
          .order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("map_pins")
          .select("*")
          .eq("is_approved", false)
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
      ]);

      setReports(reportsRes.data || []);
      setUsers(usersRes.data || []);
      setPendingPins(pinsRes.data || []);

      const allUsers = usersRes.data || [];
      const openReports = (reportsRes.data || []).filter((r: any) => r.status === "open").length;
      const banned = allUsers.filter((u: any) => u.is_banned).length;

      setStats({
        totalUsers: allUsers.length,
        activeReports: openReports,
        bannedUsers: banned,
      });
    } catch {
      toast.error("Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  const banUser = async (profileId: string, reason: string) => {
    const { error } = await supabase
      .from("profiles")
      .update({ is_banned: true, ban_reason: reason } as any)
      .eq("id", profileId);
    if (error) { toast.error("Failed to ban user"); return; }
    toast.success("User banned");
    setBanReason("");
    fetchData();
  };

  const unbanUser = async (profileId: string) => {
    const { error } = await supabase
      .from("profiles")
      .update({ is_banned: false, ban_reason: null } as any)
      .eq("id", profileId);
    if (error) { toast.error("Failed to unban user"); return; }
    toast.success("User unbanned");
    fetchData();
  };

  const dismissReport = async (reportId: string) => {
    const { error } = await supabase.from("reports").update({ status: "dismissed" } as any).eq("id", reportId);
    if (error) { toast.error("Failed to dismiss report"); return; }
    toast.success("Report dismissed");
    fetchData();
  };

  const resolveReport = async (reportId: string) => {
    const report = reports.find((r) => r.id === reportId);
    const { error } = await supabase.from("reports").update({ status: "resolved" } as any).eq("id", reportId);
    if (error) { toast.error("Failed to resolve report"); return; }
    // Increment red_flags on the reported user
    if (report?.reported_user_id) {
      const { data: prof } = await supabase.from("profiles").select("red_flags").eq("id", report.reported_user_id).single();
      await supabase.from("profiles").update({ red_flags: (prof?.red_flags || 0) + 1 } as any).eq("id", report.reported_user_id);
    }
    toast.success("Report resolved");
    fetchData();
  };

  const deleteMessage = async (messageId: string) => {
    const { error } = await supabase.from("messages").delete().eq("id", messageId);
    if (error) { toast.error("Failed to delete message"); return; }
    toast.success("Message deleted");
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  };

  const searchMessages = async () => {
    if (!searchQuery.trim()) return;
    const { data, error } = await supabase
      .from("messages")
      .select(`*, sender:profiles!messages_sender_id_fkey ( username ), meetup:meetups!messages_meetup_id_fkey ( title )`)
      .ilike("message_text", `%${searchQuery}%`)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) { toast.error("Search failed"); return; }
    setMessages(data || []);
  };

  const approvePin = async (pinId: string) => {
    const { error } = await supabase.from("map_pins").update({ is_approved: true } as any).eq("id", pinId);
    if (error) { toast.error("Failed to approve pin"); return; }
    toast.success("Pin approved — now visible on map");
    setPendingPins((prev) => prev.filter((p) => p.id !== pinId));
  };

  const rejectPin = async (pinId: string) => {
    const { error } = await supabase.from("map_pins").update({ is_active: false } as any).eq("id", pinId);
    if (error) { toast.error("Failed to reject pin"); return; }
    toast.success("Pin rejected");
    setPendingPins((prev) => prev.filter((p) => p.id !== pinId));
  };

  if (adminLoading || loading) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin) return null;

  const filteredUsers = users.filter(
    (u) => u.username?.toLowerCase().includes(searchQuery.toLowerCase()) || u.bio?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-svh bg-background">
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground active-press">
          <ArrowLeft size={22} />
        </button>
        <Shield size={20} className="text-primary" />
        <h1 className="text-lg font-black tracking-tight text-foreground">ADMIN PANEL</h1>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-4xl mx-auto pb-24">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Total Users", value: stats.totalUsers.toLocaleString() },
            { label: "Open Reports", value: stats.activeReports.toString() },
            { label: "Banned", value: stats.bannedUsers.toString() },
          ].map((stat) => (
            <div key={stat.label} className="border border-border rounded-lg p-4 bg-card">
              <p className="text-2xl font-black font-mono text-foreground">{stat.value}</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        <Tabs defaultValue="reports" className="w-full">
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="pins" className="relative">
              Pins
              {pendingPins.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive rounded-full text-[10px] font-bold text-white flex items-center justify-center">
                  {pendingPins.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-3 mt-4">
            {reports.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No reports. All clear!</p>
            ) : (
              reports.map((report) => (
                <div key={report.id} className="border border-border rounded-lg p-4 bg-card space-y-3">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest bg-destructive/10 text-destructive">
                      {report.reason}
                    </span>
                    <span className={`ml-2 inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
                      report.status === "open" ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"
                    }`}>
                      {report.status}
                    </span>
                    {report.description && (
                      <p className="text-sm text-foreground mt-2">{report.description}</p>
                    )}
                    <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                      <span>By: <span className="text-foreground font-semibold">@{report.reporter?.username}</span></span>
                      <span>Against: <span className="text-foreground font-semibold">@{report.reported?.username}</span></span>
                      <span className="font-mono">{new Date(report.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Button variant="outline" size="sm" className="gap-1" onClick={() => navigate(`/profile/${report.reported_user_id}`)}>
                      <Eye size={14} /> View
                    </Button>
                    {report.status === "open" && (
                      <>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm" className="gap-1">
                              <Ban size={14} /> Ban User
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Ban @{report.reported?.username}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will prevent the user from using the app. You can unban them later.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <Input
                              placeholder="Ban reason (optional)"
                              value={banReason}
                              onChange={(e) => setBanReason(e.target.value)}
                              className="bg-secondary"
                            />
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => {
                                  banUser(report.reported_user_id, banReason);
                                  resolveReport(report.id);
                                }}
                              >
                                Ban
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                        <Button variant="ghost" size="sm" className="gap-1" onClick={() => resolveReport(report.id)}>
                          <CheckCircle size={14} /> Resolve
                        </Button>
                        <Button variant="ghost" size="sm" className="gap-1" onClick={() => dismissReport(report.id)}>
                          <Trash2 size={14} /> Dismiss
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-3 mt-4">
            <Input
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-secondary border-border"
            />
            {filteredUsers.map((user) => (
              <div key={user.id} className="border border-border rounded-lg p-4 bg-card flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center shrink-0 overflow-hidden">
                    {user.profile_image ? (
                      <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-sm font-bold text-muted-foreground">{user.username?.[0]?.toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">
                      @{user.username}
                      {(user as any).is_banned && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive font-bold uppercase">Banned</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{user.bio || "No bio"}</p>
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  {(user as any).is_banned ? (
                    <Button variant="outline" size="sm" onClick={() => unbanUser(user.id)}>
                      Unban
                    </Button>
                  ) : (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm" className="text-destructive">
                          <UserX size={16} />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Ban @{user.username}?</AlertDialogTitle>
                          <AlertDialogDescription>They will be unable to use the app.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <Input placeholder="Reason..." value={banReason} onChange={(e) => setBanReason(e.target.value)} className="bg-secondary" />
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => banUser(user.id, banReason)}>
                            Ban
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </div>
            ))}
          </TabsContent>

          {/* Messages Tab */}
          <TabsContent value="messages" className="space-y-3 mt-4">
            <div className="flex gap-2">
              <Input
                placeholder="Search messages..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchMessages()}
                className="bg-secondary border-border"
              />
              <Button onClick={searchMessages} size="sm">Search</Button>
            </div>
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Search for messages to moderate</p>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="border border-border rounded-lg p-3 bg-card flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">@{msg.sender?.username}</span>
                      {" in "}
                      <span className="text-foreground">{msg.meetup?.title}</span>
                      <span className="ml-2 font-mono">{new Date(msg.created_at).toLocaleString()}</span>
                    </p>
                    <p className="text-sm text-foreground mt-1">{msg.message_text}</p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-destructive shrink-0">
                        <MessageSquareX size={16} />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete message?</AlertDialogTitle>
                        <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => deleteMessage(msg.id)}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))
            )}
          </TabsContent>

          {/* Pins Tab */}
          <TabsContent value="pins" className="space-y-3 mt-4">
            {pendingPins.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No pins pending approval.</p>
            ) : (
              pendingPins.map((pin) => (
                <div key={pin.id} className="border border-border rounded-lg p-4 bg-card space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <MapPin size={16} className="text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground truncate">{pin.title}</p>
                      <p className="text-xs text-muted-foreground">{pin.location_name}</p>
                      <div className="flex gap-2 mt-1">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest bg-secondary text-muted-foreground">
                          {pin.category}
                        </span>
                        {pin.sport_type && (
                          <span className="text-[10px] text-muted-foreground">{pin.sport_type}</span>
                        )}
                      </div>
                      {pin.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{pin.description}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1 font-mono">
                        {pin.latitude.toFixed(4)}, {pin.longitude.toFixed(4)} · {new Date(pin.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" className="gap-1 flex-1" onClick={() => approvePin(pin.id)}>
                      <Check size={14} /> Approve
                    </Button>
                    <Button variant="destructive" size="sm" className="gap-1 flex-1" onClick={() => rejectPin(pin.id)}>
                      <X size={14} /> Reject
                    </Button>
                  </div>
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
