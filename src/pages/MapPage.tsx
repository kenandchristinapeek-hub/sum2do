import { useState, useEffect, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.heat";
import "./map-styles.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import BottomNav from "@/components/BottomNav";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Plus, MapPin, Calendar, ExternalLink, Loader2, Flame, Zap, Clock } from "lucide-react";
import { format } from "date-fns";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const CATEGORIES = [
  { value: "all", label: "All" },
  { value: "event", label: "Events" },
  { value: "deal", label: "Deals" },
  { value: "store", label: "Stores" },
  { value: "meetup", label: "Meetups" },
];

const CATEGORY_COLORS: Record<string, string> = {
  event: "#D4FF00",
  deal: "#FF6B6B",
  store: "#4ECDC4",
  meetup: "#A78BFA",
  pending: "#888888",
};

function createColorIcon(color: string, opacity = 1) {
  return new L.DivIcon({
    className: "custom-marker",
    html: `<div style="width:28px;height:28px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4);opacity:${opacity};"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

interface MapPinData {
  id: string;
  title: string;
  description: string | null;
  category: string;
  sport_type: string | null;
  location_name: string;
  latitude: number;
  longitude: number;
  start_time: string | null;
  end_time: string | null;
  external_link: string | null;
  creator_id: string;
  created_at: string;
  is_approved: boolean;
}

function DropPinMode({ onPin }: { onPin: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onPin(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 12); }, [lat, lng, map]);
  return null;
}

function HeatmapLayer({ points }: { points: [number, number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const heat = L.heatLayer(points, {
      radius: 30, blur: 25, maxZoom: 15, minOpacity: 0.4,
      gradient: { 0.2: "#1a1a2e", 0.4: "#e94560", 0.6: "#ff6b35", 0.8: "#ffd166", 1.0: "#D4FF00" },
    }).addTo(map);
    return () => { map.removeLayer(heat); };
  }, [map, points]);
  return null;
}

export default function MapPage() {
  const { profile } = useAuth();
  const [pins, setPins] = useState<MapPinData[]>([]);
  const [meetupPins, setMeetupPins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [dropping, setDropping] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newPin, setNewPin] = useState({ lat: 0, lng: 0, title: "", description: "", category: "event", sport_type: "", location_name: "", external_link: "", start_time: "" });
  const [saving, setSaving] = useState(false);
  const [userLat, setUserLat] = useState(40.7128);
  const [userLng, setUserLng] = useState(-74.006);
  const [heatmapOn, setHeatmapOn] = useState(false);
  const [heatPoints, setHeatPoints] = useState<[number, number, number][]>([]);

  useEffect(() => {
    if (profile?.location_lat && profile?.location_lng) {
      setUserLat(profile.location_lat);
      setUserLng(profile.location_lng);
    } else {
      navigator.geolocation?.getCurrentPosition(
        (pos) => { setUserLat(pos.coords.latitude); setUserLng(pos.coords.longitude); },
        () => {}
      );
    }
  }, [profile]);

  const fetchHeatData = useCallback(async () => {
    const { data } = await supabase
      .from("activity_heat")
      .select("latitude, longitude, intensity")
      .gte("expires_at", new Date().toISOString());
    if (data) setHeatPoints(data.map((h: any) => [h.latitude, h.longitude, h.intensity]));
  }, []);

  const fetchPins = useCallback(async () => {
    try {
      // Approved pins visible to everyone
      const { data: approved } = await supabase
        .from("map_pins")
        .select("*")
        .eq("is_active", true)
        .eq("is_approved", true);

      // User's own pending pins
      let pending: any[] = [];
      if (profile) {
        const { data: mine } = await supabase
          .from("map_pins")
          .select("*")
          .eq("is_active", true)
          .eq("is_approved", false)
          .eq("creator_id", profile.id);
        pending = mine || [];
      }

      setPins([...(approved as MapPinData[] || []), ...(pending as MapPinData[])]);
    } catch {
      toast.error("Failed to load map pins");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  // Fetch upcoming meetups to show on map
  const fetchMeetupPins = useCallback(async () => {
    const { data } = await supabase
      .from("meetups")
      .select("id, title, location_name, start_time, latitude, longitude, activities ( name ), creator:profiles!meetups_creator_id_fkey ( username )")
      .eq("is_active", true)
      .gte("start_time", new Date().toISOString())
      .not("latitude", "is", null)
      .not("longitude", "is", null);
    setMeetupPins(data || []);
  }, []);

  useEffect(() => {
    fetchPins();
    fetchHeatData();
    fetchMeetupPins();
  }, [fetchPins, fetchHeatData, fetchMeetupPins]);

  useEffect(() => {
    const channel = supabase
      .channel("activity-heat-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity_heat" }, (payload) => {
        const h = payload.new as any;
        setHeatPoints((prev) => [...prev, [h.latitude, h.longitude, h.intensity]]);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleCheckIn = async () => {
    if (!profile) return;
    // Always use live GPS for check-in
    const doCheckIn = async (lat: number, lng: number) => {
      try {
        const { error } = await supabase.from("activity_heat").insert({
          latitude: lat,
          longitude: lng,
          intensity: 0.7,
          heat_type: "checkin",
          creator_id: profile.id,
        });
        if (error) throw error;
        toast.success("🔥 Checked in! Your heat is live.");
      } catch (err: any) {
        toast.error(err.message || "Check-in failed");
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => doCheckIn(pos.coords.latitude, pos.coords.longitude),
        () => doCheckIn(profile.location_lat || userLat, profile.location_lng || userLng)
      );
    } else {
      doCheckIn(profile.location_lat || userLat, profile.location_lng || userLng);
    }
  };

  const allPins = filter === "all"
    ? pins
    : filter === "meetup"
    ? []
    : pins.filter((p) => p.category === filter);

  const showMeetupMarkers = filter === "all" || filter === "meetup";

  const handleDropPin = (lat: number, lng: number) => {
    setNewPin((prev) => ({ ...prev, lat, lng }));
    setDropping(false);
    setCreateOpen(true);
  };

  const handleCreatePin = async () => {
    if (!profile || !newPin.title || !newPin.location_name) return toast.error("Fill in title and location");
    setSaving(true);
    try {
      const { error } = await supabase.from("map_pins").insert({
        creator_id: profile.id,
        title: newPin.title,
        description: newPin.description || null,
        category: newPin.category,
        sport_type: newPin.sport_type || null,
        location_name: newPin.location_name,
        latitude: newPin.lat,
        longitude: newPin.lng,
        start_time: newPin.start_time ? new Date(newPin.start_time).toISOString() : null,
        external_link: newPin.external_link || null,
      });
      if (error) throw error;
      toast.success("Pin submitted for approval! It will appear on the map once approved.");
      setCreateOpen(false);
      setNewPin({ lat: 0, lng: 0, title: "", description: "", category: "event", sport_type: "", location_name: "", external_link: "", start_time: "" });
      fetchPins();
    } catch (err: any) {
      toast.error(err.message || "Failed to create pin");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-svh bg-background pb-20 flex flex-col">
      <div className="sticky top-0 z-[1000] bg-background/95 backdrop-blur-sm border-b border-border px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-black tracking-tighter text-foreground">MAP</h1>
          <div className="flex gap-2">
            <Button variant={heatmapOn ? "default" : "outline"} size="sm" onClick={() => setHeatmapOn(!heatmapOn)} className="gap-1.5">
              <Flame size={14} />{heatmapOn ? "Pins" : "Heat"}
            </Button>
            <Button variant="outline" size="sm" onClick={handleCheckIn} className="gap-1.5">
              <Zap size={14} />Check In
            </Button>
            <Button variant={dropping ? "default" : "outline"} size="sm" onClick={() => setDropping(!dropping)} className="gap-1.5">
              <MapPin size={14} />{dropping ? "Cancel" : "Drop Pin"}
            </Button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-hide">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setFilter(cat.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase whitespace-nowrap transition-all active-press ${
                filter === cat.value
                  ? "bg-primary text-primary-foreground shadow-brutal-sm"
                  : "bg-secondary text-muted-foreground border border-border"
              }`}
            >
              {cat.value !== "all" && (
                <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: CATEGORY_COLORS[cat.value] }} />
              )}
              {cat.label}
              {cat.value === "meetup" && meetupPins.length > 0 && (
                <span className="ml-1 text-[10px] opacity-70">({meetupPins.length})</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {dropping && (
        <div className="bg-primary/20 border-b border-primary/30 px-4 py-2 text-center z-[999]">
          <p className="text-xs font-bold text-primary">TAP THE MAP TO DROP A PIN</p>
        </div>
      )}

      <div className="flex-1 relative" style={{ minHeight: "calc(100svh - 180px)" }}>
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="animate-spin text-primary" size={32} />
          </div>
        ) : (
          <MapContainer
            center={[userLat, userLng]}
            zoom={12}
            className="w-full h-full"
            style={{ height: "100%", minHeight: "400px" }}
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org">OSM</a>'
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            />
            <RecenterMap lat={userLat} lng={userLng} />
            {dropping && <DropPinMode onPin={handleDropPin} />}
            {heatmapOn && <HeatmapLayer points={heatPoints} />}

            {!heatmapOn && allPins.map((pin) => (
              <Marker
                key={pin.id}
                position={[pin.latitude, pin.longitude]}
                icon={createColorIcon(
                  pin.is_approved ? (CATEGORY_COLORS[pin.category] || "#D4FF00") : CATEGORY_COLORS.pending,
                  pin.is_approved ? 1 : 0.6
                )}
              >
                <Popup>
                  <div className="min-w-[200px] space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] uppercase">{pin.category}</Badge>
                      {!pin.is_approved && (
                        <Badge variant="secondary" className="text-[10px]">Pending Approval</Badge>
                      )}
                      {pin.sport_type && <span className="text-[10px] text-gray-500">{pin.sport_type}</span>}
                    </div>
                    <h3 className="font-bold text-sm text-gray-900">{pin.title}</h3>
                    <p className="text-xs text-gray-500">{pin.location_name}</p>
                    {pin.description && <p className="text-xs text-gray-600">{pin.description}</p>}
                    {pin.start_time && (
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Calendar size={10} />
                        {format(new Date(pin.start_time), "MMM d, h:mm a")}
                        {pin.end_time && (
                          <> – {format(new Date(pin.end_time), "h:mm a")}</>
                        )}
                      </div>
                    )}
                    {pin.external_link && (
                      <a href={pin.external_link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline">
                        <ExternalLink size={10} /> View Details
                      </a>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Meetup pins */}
            {!heatmapOn && showMeetupMarkers && meetupPins.map((meetup) => (
              meetup.latitude && meetup.longitude ? (
                <Marker
                  key={`meetup-${meetup.id}`}
                  position={[meetup.latitude, meetup.longitude]}
                  icon={createColorIcon(CATEGORY_COLORS.meetup)}
                >
                  <Popup>
                    <div className="min-w-[200px] space-y-1">
                      <Badge variant="outline" className="text-[10px] uppercase">Meetup</Badge>
                      <h3 className="font-bold text-sm text-gray-900">{meetup.title}</h3>
                      <p className="text-xs text-gray-500">{meetup.location_name}</p>
                      {meetup.activities?.name && (
                        <p className="text-xs text-gray-500">{meetup.activities.name}</p>
                      )}
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Clock size={10} />
                        {format(new Date(meetup.start_time), "MMM d, h:mm a")}
                      </div>
                      <p className="text-xs text-gray-500">by @{meetup.creator?.username}</p>
                    </div>
                  </Popup>
                </Marker>
              ) : null
            ))}
          </MapContainer>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground font-black">ADD PIN</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground -mt-2">Pins are reviewed before appearing on the map.</p>
          <div className="space-y-4">
            <Input placeholder="Title" value={newPin.title} onChange={(e) => setNewPin((p) => ({ ...p, title: e.target.value }))} className="bg-secondary border-border text-foreground" />
            <Select value={newPin.category} onValueChange={(v) => setNewPin((p) => ({ ...p, category: v }))}>
              <SelectTrigger className="bg-secondary border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="event">Event</SelectItem>
                <SelectItem value="deal">Deal</SelectItem>
                <SelectItem value="store">Store</SelectItem>
                <SelectItem value="meetup">Meetup</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Location name" value={newPin.location_name} onChange={(e) => setNewPin((p) => ({ ...p, location_name: e.target.value }))} className="bg-secondary border-border text-foreground" />
            <Input placeholder="Sport type (optional)" value={newPin.sport_type} onChange={(e) => setNewPin((p) => ({ ...p, sport_type: e.target.value }))} className="bg-secondary border-border text-foreground" />
            <Textarea placeholder="Description" value={newPin.description} onChange={(e) => setNewPin((p) => ({ ...p, description: e.target.value }))} className="bg-secondary border-border text-foreground resize-none" rows={2} />
            <Input type="datetime-local" value={newPin.start_time} onChange={(e) => setNewPin((p) => ({ ...p, start_time: e.target.value }))} className="bg-secondary border-border text-foreground" />
            <Input placeholder="External link (optional)" value={newPin.external_link} onChange={(e) => setNewPin((p) => ({ ...p, external_link: e.target.value }))} className="bg-secondary border-border text-foreground" />
            <p className="text-xs text-muted-foreground">📍 {newPin.lat.toFixed(4)}, {newPin.lng.toFixed(4)}</p>
            <Button variant="hero" size="xl" className="w-full" onClick={handleCreatePin} disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : "SUBMIT PIN"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <BottomNav />
    </div>
  );
}
