import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAdminAction } from "@/lib/adminAudit";
import { toast } from "sonner";

interface Activity {
  id: string;
  name: string;
  emoji: string | null;
  is_active: boolean;
  meetup_count?: number;
}

function ActivityRow({
  activity,
  onSave,
  onDelete,
  onCancel,
  isEditing,
}: {
  activity: Activity;
  onSave: (id: string, name: string, emoji: string) => Promise<void>;
  onDelete: (activity: Activity) => void;
  onCancel?: () => void;
  isEditing: boolean;
}) {
  const [name, setName] = useState(activity.name);
  const [emoji, setEmoji] = useState(activity.emoji || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) { toast.error("Name required"); return; }
    setSaving(true);
    await onSave(activity.id, name.trim(), emoji.trim());
    setSaving(false);
  };

  if (!isEditing) {
    return (
      <tr className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">{activity.emoji || "🏃"}</span>
            <span className="font-bold text-foreground">{activity.name}</span>
          </div>
        </td>
        <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
          {activity.meetup_count ?? 0} meetups
        </td>
        <td className="px-4 py-3">
          <span className={`text-xs font-bold ${activity.is_active ? "text-green-500" : "text-muted-foreground"}`}>
            {activity.is_active ? "Active" : "Inactive"}
          </span>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => onSave(activity.id, "", "")} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
              <Pencil size={13} />
            </button>
            <button onClick={() => onDelete(activity)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
              <Trash2 size={13} />
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b border-border/50 bg-secondary/20">
      <td className="px-4 py-2">
        <div className="flex items-center gap-2">
          <input
            value={emoji}
            onChange={(e) => setEmoji(e.target.value)}
            placeholder="🏃"
            maxLength={4}
            className="w-12 px-2 py-1.5 bg-background border border-border rounded text-sm text-center focus:outline-none focus:border-primary"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Activity name"
            className="flex-1 px-3 py-1.5 bg-background border border-border rounded text-sm text-foreground focus:outline-none focus:border-primary"
            autoFocus
            onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape" && onCancel) onCancel(); }}
          />
        </div>
      </td>
      <td className="px-4 py-2" colSpan={2} />
      <td className="px-4 py-2">
        <div className="flex items-center justify-end gap-2">
          <button onClick={handleSave} disabled={saving} className="p-1.5 text-muted-foreground hover:text-green-500 transition-colors disabled:opacity-50">
            <Check size={14} />
          </button>
          {onCancel && (
            <button onClick={onCancel} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors">
              <X size={14} />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export default function Activities() {
  const { profile } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);

  const fetchActivities = async () => {
    setLoading(true);
    const { data: acts } = await supabase.from("activities").select("id, name, emoji, is_active").order("name");
    const { data: counts } = await supabase.from("meetups").select("activity_id").eq("is_active", true);

    const countMap: Record<string, number> = {};
    (counts || []).forEach((m: any) => {
      if (m.activity_id) countMap[m.activity_id] = (countMap[m.activity_id] || 0) + 1;
    });

    setActivities((acts || []).map((a) => ({ ...a, meetup_count: countMap[a.id] || 0 })));
    setLoading(false);
  };

  useEffect(() => { fetchActivities(); }, []);

  const adminId = profile?.id ?? "";

  const saveActivity = async (id: string, name: string, emoji: string) => {
    if (id === "new") {
      const { error } = await supabase.from("activities").insert({ name, emoji: emoji || null, is_active: true });
      if (error) { toast.error("Failed to create"); return; }
      await logAdminAction(adminId, `Created activity "${name}"`, "activity");
      toast.success(`Created "${name}"`);
      setAddingNew(false);
    } else if (!name) {
      // Signal to start editing
      setEditingId(id);
      return;
    } else {
      const { error } = await supabase.from("activities").update({ name, emoji: emoji || null }).eq("id", id);
      if (error) { toast.error("Failed to update"); return; }
      await logAdminAction(adminId, `Updated activity "${name}"`, "activity", id);
      toast.success(`Updated "${name}"`);
      setEditingId(null);
    }
    fetchActivities();
  };

  const deleteActivity = async (activity: Activity) => {
    if (!confirm(`Delete "${activity.name}"? This will affect ${activity.meetup_count} meetups.`)) return;
    const { error } = await supabase.from("activities").delete().eq("id", activity.id);
    if (error) { toast.error("Failed to delete"); return; }
    await logAdminAction(adminId, `Deleted activity "${activity.name}"`, "activity", activity.id);
    toast.success(`Deleted "${activity.name}"`);
    fetchActivities();
  };

  const toggleActive = async (activity: Activity) => {
    await supabase.from("activities").update({ is_active: !activity.is_active }).eq("id", activity.id);
    await logAdminAction(adminId, `${activity.is_active ? "Deactivated" : "Activated"} activity "${activity.name}"`, "activity", activity.id);
    fetchActivities();
  };

  const newActivity: Activity = { id: "new", name: "", emoji: "", is_active: true };

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tighter text-foreground">ACTIVITIES</h1>
          <p className="text-sm text-muted-foreground mt-1">{activities.length} activities</p>
        </div>
        <button
          onClick={() => { setAddingNew(true); setEditingId(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-bold hover:bg-primary/90 transition-colors"
        >
          <Plus size={14} />
          New Activity
        </button>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Name</th>
              <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Usage</th>
              <th className="text-left px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Status</th>
              <th className="text-right px-4 py-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {addingNew && (
              <ActivityRow
                activity={newActivity}
                isEditing={true}
                onSave={saveActivity}
                onDelete={() => {}}
                onCancel={() => setAddingNew(false)}
              />
            )}
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b border-border/50">
                  {[...Array(4)].map((_, j) => (
                    <td key={j} className="px-4 py-3"><div className="h-4 bg-secondary rounded animate-pulse w-20" /></td>
                  ))}
                </tr>
              ))
            ) : activities.length === 0 && !addingNew ? (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground text-sm">No activities yet</td></tr>
            ) : (
              activities.map((activity) => (
                <ActivityRow
                  key={activity.id}
                  activity={activity}
                  isEditing={editingId === activity.id}
                  onSave={saveActivity}
                  onDelete={deleteActivity}
                  onCancel={() => setEditingId(null)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
