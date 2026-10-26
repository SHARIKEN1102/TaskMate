import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Alert as RNAlert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
  useColorScheme,
  useWindowDimensions,
  type AlertButton,
} from "react-native";
import AdminPanel from "../components/AdminPanel";
import AuthWide from "../components/AuthWide";
import LeafletMap, { type MapHandle } from "../components/LeafletMap";
import { LEGAL_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS, TERMS_VERSION } from "../components/LegalText";

const SUPABASE_URL = "https://uzztpfxswvuzzonbevhv.supabase.co";
const SUPABASE_KEY = "sb_publishable__hs5cjRg1XbGl2auJQWMfg_VY2M0thO";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Pop-up messages: normal phone pop-ups on the app, browser pop-ups on the web
const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS !== "web") {
      RNAlert.alert(title, message, buttons);
      return;
    }
    const w = globalThis as any;
    const text = message ? `${title}\n\n${message}` : title;
    if (!buttons || buttons.length <= 1) {
      w.alert(text);
      if (buttons && buttons[0] && buttons[0].onPress) buttons[0].onPress();
      return;
    }
    const cancel = buttons.find((b) => b.style === "cancel");
    const action = buttons.find((b) => b.style !== "cancel");
    if (w.confirm(text)) {
      if (action && action.onPress) action.onPress();
    } else if (cancel && cancel.onPress) {
      cancel.onPress();
    }
  },
};

type DbPro = {
  id: string;
  name: string;
  trade: string;
  specialty: string | null;
  rating: number | null;
  job_rating: number | null;
  review_count: number;
  lat: number;
  lng: number;
  avatar_url: string | null;
  verified: boolean;
  service_radius_km: number;
};
type Pro = DbPro & { km: number; mins: number };
type Profile = {
  full_name: string | null;
  role: string;
  avatar_url: string | null;
  phone: string | null;
  suspended: boolean;
};
type Req = {
  id: string;
  message: string | null;
  customer_name: string | null;
  customer_avatar_url: string | null;
  customer_lat: number | null;
  customer_lng: number | null;
  agreed_price: number | null;
  status: string;
  created_at: string;
};
type ProInfo = { name: string; trade: string; specialty?: string | null; avatar_url?: string | null };
type MyReq = {
  id: string;
  pro_id: string;
  message: string | null;
  agreed_price: number | null;
  status: string;
  created_at: string;
  pros: ProInfo | ProInfo[] | null;
  reviews: { id: string }[] | { id: string } | null;
};
type TrackRow = {
  status: string;
  customer_lat: number | null;
  customer_lng: number | null;
  pro_lat: number | null;
  pro_lng: number | null;
  pros: ProInfo | ProInfo[] | null;
};
type ReviewRow = {
  id: string;
  rating: number;
  job_rating: number | null;
  comment: string | null;
  customer_name: string | null;
  created_at: string;
};
type PortfolioItem = { id: string; image_url: string; caption: string | null };
type ReviewTarget = { requestId: string; proId: string; proName: string };
type ChatTarget = { requestId: string; title: string };
type Msg = { id: string; sender_id: string; body: string; created_at: string };
type Verification = {
  user_id: string;
  nrc_front_path: string;
  nrc_back_path: string;
  selfie_front_path: string | null;
  selfie_left_path: string | null;
  selfie_right_path: string | null;
  status: string;
};
type Task = {
  id: string;
  customer_name: string | null;
  title: string;
  description: string | null;
  category: string;
  budget: number | null;
  broadcast: boolean;
  lat: number | null;
  lng: number | null;
  status: string;
  created_at: string;
};
type OfferPro = {
  id: string;
  name: string;
  trade: string;
  specialty: string | null;
  avatar_url: string | null;
  rating: number | null;
  review_count: number;
  verified: boolean;
};
type Offer = {
  id: string;
  task_id: string;
  pro_id: string;
  price: number | null;
  note: string | null;
  status: string;
  created_at: string;
  pros: OfferPro | OfferPro[] | null;
};
type MyOffer = {
  id: string;
  task_id: string;
  price: number | null;
  note: string | null;
  status: string;
  created_at: string;
  tasks: { title: string; category: string; status: string } | { title: string; category: string; status: string }[] | null;
};
type AlertRow = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  task_id: string | null;
  request_id: string | null;
  is_read: boolean;
  created_at: string;
};
type TaskPin = {
  id: string;
  title: string;
  category: string;
  budget: number | null;
  km: number | null;
  lat: number;
  lng: number;
  broadcast: boolean;
};

const CATEGORIES = [
  "All",
  "Plumber",
  "Electrician",
  "Mechanic",
  "Painter",
  "Landscaper",
  "Hairstylist",
  "Photographer",
  "Gadget repair",
  "Metal fabricator",
  "Woodworker",
  "Tailor",
  "Caterer",
  "Other",
];

const RADIUS_OPTIONS = [5, 10, 25, 50];

const CHAT_OPEN = ["accepted", "on_the_way", "arrived"];
const CHAT_VISIBLE = ["accepted", "on_the_way", "arrived", "completed"];
const CANCELLABLE = ["pending", "accepted", "on_the_way"];

function mapPro(p: any): DbPro {
  return {
    ...p,
    specialty: p.specialty ?? null,
    rating: p.rating == null ? null : Number(p.rating),
    job_rating: p.job_rating == null ? null : Number(p.job_rating),
    review_count: p.review_count ?? 0,
    avatar_url: p.avatar_url ?? null,
    verified: !!p.verified,
    service_radius_km: p.service_radius_km ?? 5,
  };
}

function tradeLabel(p: { trade: string; specialty?: string | null }) {
  return p.trade === "Other" && p.specialty ? `Other: ${p.specialty}` : p.trade;
}

function isComplete(v: Verification | null) {
  return !!v && !!v.selfie_front_path && !!v.selfie_left_path && !!v.selfie_right_path;
}

function ratingText(r: number | null, count?: number) {
  if (!r) return "New";
  return count ? `⭐ ${r} (${count})` : `⭐ ${r}`;
}

function money(n: number | null | undefined) {
  return n == null ? "No budget set" : `K${Number(n)}`;
}

function priceText(n: number | null | undefined) {
  return n == null ? "Available" : `K${Number(n)}`;
}

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

function statusInfo(status: string) {
  switch (status) {
    case "accepted":
      return { label: "Accepted ✅", color: "#30d158" };
    case "declined":
      return { label: "Declined", color: "#ff453a" };
    case "on_the_way":
      return { label: "On the way 🚗", color: "#0a7cff" };
    case "arrived":
      return { label: "Arrived 📍", color: "#30d158" };
    case "completed":
      return { label: "Completed ✅", color: "#8e8e93" };
    case "cancelled":
      return { label: "Cancelled", color: "#8e8e93" };
    default:
      return { label: "Waiting for reply", color: "#ff9f0a" };
  }
}

// Zambian numbers: 0977123456 or 977123456 become +260977123456
function normalizePhone(raw: string): string | null {
  let p = raw.replace(/[\s\-()]/g, "");
  if (p.startsWith("+")) {
    // keep as is
  } else if (p.startsWith("00")) {
    p = "+" + p.slice(2);
  } else if (p.startsWith("0")) {
    p = "+260" + p.slice(1);
  } else if (p.startsWith("260")) {
    p = "+" + p;
  } else {
    p = "+260" + p;
  }
  return /^\+\d{9,15}$/.test(p) ? p : null;
}

// Dark mode uses navy blue instead of black
const DARK_BG = "#031636";
const DARK_CARD = "#0a2a5c";
const DARK_RAISED = "#123a78";

function useTheme() {
  const isDark = useColorScheme() === "dark";
  return {
    isDark,
    bg: isDark ? DARK_BG : "#ffffff",
    text: isDark ? "#ffffff" : "#000000",
    subtext: isDark ? "#a9c4ea" : "#555555",
    card: isDark ? DARK_CARD : "#f2f2f7",
  };
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Opens turn-by-turn directions in Google Maps (or the browser)
function openDirections(lat: number, lng: number) {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
  Linking.openURL(url).catch(() =>
    Alert.alert("Could not open maps", "Please install or open a maps app and try again.")
  );
}

// Safe way to put data inside a web page script
function safeJson(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

async function pickImage(mode: "square" | "wide" | "free") {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: mode !== "free",
    aspect: mode === "square" ? [1, 1] : [4, 3],
    quality: mode === "free" ? 0.7 : 0.6,
  });
  if (result.canceled) return null;
  return result.assets[0].uri;
}

// Opens the camera directly (no gallery), using the front camera
async function takeLivePhoto() {
  if (Platform.OS === "web") {
    Alert.alert(
      "Use the TaskMate app",
      "Verification photos must be taken live with the TaskMate Android app. Please open the app on your phone to finish verification."
    );
    return null;
  }
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    Alert.alert("Camera needed", "Please allow camera access to take your verification photos.");
    return null;
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.6,
    cameraType: ImagePicker.CameraType.front,
  });
  if (result.canceled) return null;
  return result.assets[0].uri;
}

async function uploadFile(bucket: string, path: string, uri: string) {
  const res = await fetch(uri);
  const buf = await res.arrayBuffer();
  const { error } = await supabase.storage.from(bucket).upload(path, buf, {
    contentType: "image/jpeg",
    upsert: true,
  });
  if (error) throw error;
}

async function uploadImage(bucket: string, path: string, uri: string) {
  await uploadFile(bucket, path, uri);
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return `${data.publicUrl}?t=${Date.now()}`;
}

function Avatar({ url, name, size = 48 }: { url?: string | null; name?: string | null; size?: number }) {
  const { card } = useTheme();
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: card }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#0a7cff",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#ffffff", fontWeight: "bold", fontSize: size * 0.4 }}>
        {(name || "?").trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

// A button that opens a pop-up list of choices (used for the Pros and distance filters)
function PickerButton({
  buttonLabel,
  title,
  options,
  value,
  onSelect,
  active,
  style,
}: {
  buttonLabel: string;
  title: string;
  options: { value: string; label: string }[];
  value: string;
  onSelect: (v: string) => void;
  active: boolean;
  style?: object;
}) {
  const { isDark, text, subtext, card } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        style={[
          {
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 14,
            borderRadius: 12,
            backgroundColor: active ? "#0a7cff" : card,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          },
          style,
        ]}
      >
        <Text numberOfLines={1} style={{ color: active ? "#ffffff" : text, fontWeight: "bold", flex: 1 }}>
          {buttonLabel}
        </Text>
        <Text style={{ color: active ? "#ffffff" : subtext, marginLeft: 8 }}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={{
              backgroundColor: isDark ? DARK_CARD : "#ffffff",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              maxHeight: "75%",
              paddingTop: 18,
              paddingBottom: 24,
            }}
          >
            <Text style={{ color: text, fontSize: 18, fontWeight: "bold", paddingHorizontal: 20, marginBottom: 6 }}>
              {title}
            </Text>
            <ScrollView>
              {options.map((o) => {
                const selected = o.value === value;
                return (
                  <TouchableOpacity
                    key={o.value}
                    onPress={() => {
                      onSelect(o.value);
                      setOpen(false);
                    }}
                    style={{
                      paddingVertical: 14,
                      paddingHorizontal: 20,
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? "#0a7cff" : text,
                        fontSize: 16,
                        fontWeight: selected ? "bold" : "normal",
                      }}
                    >
                      {o.label}
                    </Text>
                    {selected ? <Text style={{ color: "#0a7cff", fontSize: 18 }}>✓</Text> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              onPress={() => setOpen(false)}
              style={{ marginHorizontal: 20, marginTop: 8, padding: 14, borderRadius: 12, backgroundColor: card, alignItems: "center" }}
            >
              <Text style={{ color: text, fontWeight: "bold" }}>Close</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

// ---------- Alerts ----------

function useAlerts(userId: string) {
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [banner, setBanner] = useState<AlertRow | null>(null);
  const seen = useRef<Set<string> | null>(null);

  async function load() {
    const { data } = await supabase
      .from("alerts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    const rows = (data ?? []) as AlertRow[];
    setAlerts(rows);
    if (seen.current === null) {
      seen.current = new Set(rows.map((r) => r.id));
      return;
    }
    const known = seen.current;
    const fresh = rows.filter((r) => !r.is_read && !known.has(r.id));
    rows.forEach((r) => known.add(r.id));
    if (fresh.length > 0) {
      const urgent = fresh.find((r) => r.kind === "new_request");
      const pick = urgent ?? fresh[0];
      Vibration.vibrate(urgent ? [0, 400, 150, 400, 150, 400] : [0, 250, 120, 250]);
      setBanner(pick);
      setTimeout(() => setBanner(null), urgent ? 20000 : 6000);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [userId]);

  return {
    alerts,
    unread: alerts.filter((a) => !a.is_read).length,
    banner,
    dismissBanner: () => setBanner(null),
    reload: load,
  };
}

function AlertBell({ unread, onPress }: { unread: number; onPress: () => void }) {
  const { card } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        backgroundColor: card,
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 8,
      }}
    >
      <Text style={{ fontSize: 18 }}>🔔</Text>
      {unread > 0 ? (
        <View
          style={{
            position: "absolute",
            top: -2,
            right: -2,
            backgroundColor: "#ff453a",
            borderRadius: 9,
            minWidth: 18,
            height: 18,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 4,
          }}
        >
          <Text style={{ color: "#ffffff", fontSize: 11, fontWeight: "bold" }}>{unread > 9 ? "9+" : unread}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

function AlertBanner({ alert, onPress }: { alert: AlertRow; onPress: () => void }) {
  const urgent = alert.kind === "new_request";
  const fg = urgent ? "#000000" : "#ffffff";
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={{
        position: "absolute",
        top: 48,
        left: 12,
        right: 12,
        zIndex: 20,
        elevation: 20,
        backgroundColor: urgent ? "#ff9f0a" : "#0a7cff",
        borderRadius: 14,
        padding: 14,
      }}
    >
      <Text style={{ color: fg, fontWeight: "bold", fontSize: 15 }}>{alert.title}</Text>
      {alert.body ? (
        <Text style={{ color: fg, marginTop: 2 }} numberOfLines={2}>
          {alert.body}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

function AlertsScreen({
  alerts,
  onBack,
  onOpen,
  onChanged,
}: {
  alerts: AlertRow[];
  onBack: () => void;
  onOpen: (a: AlertRow) => void;
  onChanged: () => void;
}) {
  const { bg, text, subtext, card } = useTheme();

  // Unread new-request alerts stay pinned at the top
  const sorted = [...alerts].sort((a, b) => {
    const pa = !a.is_read && a.kind === "new_request" ? 0 : 1;
    const pb = !b.is_read && b.kind === "new_request" ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  async function open(a: AlertRow) {
    if (!a.is_read) {
      await supabase.from("alerts").update({ is_read: true }).eq("id", a.id);
      onChanged();
    }
    onOpen(a);
  }

  async function markAll() {
    await supabase.from("alerts").update({ is_read: true }).eq("is_read", false);
    onChanged();
  }

  return (
    <View style={{ flex: 1, paddingTop: 60, backgroundColor: bg }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16 }}>
        <TouchableOpacity onPress={onBack}>
          <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={markAll}>
          <Text style={{ color: "#0a7cff", fontSize: 16 }}>Mark all read</Text>
        </TouchableOpacity>
      </View>
      <Text style={{ color: text, fontSize: 26, fontWeight: "bold", marginHorizontal: 16, marginTop: 12, marginBottom: 8 }}>
        Alerts
      </Text>
      <FlatList
        data={sorted}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        ListEmptyComponent={
          <Text style={{ color: subtext, textAlign: "center", marginTop: 40 }}>No alerts yet</Text>
        }
        renderItem={({ item }) => {
          const pinned = !item.is_read && item.kind === "new_request";
          return (
            <TouchableOpacity
              onPress={() => open(item)}
              style={{
                backgroundColor: card,
                padding: 14,
                borderRadius: 12,
                marginBottom: 10,
                borderLeftWidth: 4,
                borderLeftColor: pinned ? "#ff9f0a" : item.is_read ? card : "#0a7cff",
              }}
            >
              <Text style={{ color: text, fontWeight: item.is_read ? "normal" : "bold", fontSize: 16 }}>{item.title}</Text>
              {item.body ? <Text style={{ color: subtext, marginTop: 2 }}>{item.body}</Text> : null}
              <Text style={{ color: subtext, marginTop: 4, fontSize: 12 }}>{timeAgo(item.created_at)}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

// Orange bar shown at the top of every pro screen while requests are waiting
function PendingBar({ requests, onPress }: { requests: Req[]; onPress: () => void }) {
  if (requests.length === 0) return null;
  const first = requests[0];
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={{
        backgroundColor: "#ff9f0a",
        marginHorizontal: 16,
        marginTop: 8,
        padding: 12,
        borderRadius: 12,
      }}
    >
      <Text style={{ color: "#000000", fontWeight: "bold", fontSize: 15 }}>
        🔔 {requests.length === 1 ? "New request waiting" : `${requests.length} requests waiting`}
      </Text>
      <Text style={{ color: "#000000", marginTop: 2 }} numberOfLines={1}>
        {first.customer_name ?? "A customer"}: {first.message ?? "wants to hire you"}
      </Text>
      <Text style={{ color: "#000000", marginTop: 2, fontWeight: "bold" }}>Tap to respond</Text>
    </TouchableOpacity>
  );
}

// ---------- Maps ----------

const MAP_HEAD = `<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"/>
<style>html, body, #map { height: 100%; margin: 0; }</style>`;

const MAP_SEND = `function sendToApp(msg) { if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(String(msg)); } else { window.parent.postMessage(String(msg), '*'); } }`;

const MAP_ESC = `function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }`;

function buildMapHtml(me: { lat: number; lng: number }, pros: Pro[]) {
  return `<!DOCTYPE html>
<html>
<head>
${MAP_HEAD}
</head>
<body>
<div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
  ${MAP_ESC}
  ${MAP_SEND}
  var me = ${safeJson(me)};
  var pros = ${safeJson(pros)};
  var map = L.map('map').setView([me.lat, me.lng], 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  L.circleMarker([me.lat, me.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#0a7cff', fillOpacity: 1 })
    .addTo(map).bindPopup('You are here');
  function openPro(id) { sendToApp(id); }
  pros.forEach(function (p) {
    var label = (p.trade === 'Other' && p.specialty) ? p.specialty : p.trade;
    L.marker([p.lat, p.lng]).addTo(map).bindPopup(
      '<b>' + esc(p.name) + (p.verified ? ' ✅' : '') + '</b><br>' + esc(label) + ' · ' + p.km.toFixed(1) + ' km<br>' +
      '<button data-id="' + esc(p.id) + '" onclick="openPro(this.dataset.id)" style="margin-top:6px;padding:6px 10px">View profile</button>'
    );
  });
</script>
</body>
</html>`;
}

// Map for pros: their service area plus approximate task areas
function buildTasksMapHtml(listing: { lat: number; lng: number; radiusKm: number }, pins: TaskPin[]) {
  return `<!DOCTYPE html>
<html>
<head>
${MAP_HEAD}
</head>
<body>
<div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
  ${MAP_ESC}
  ${MAP_SEND}
  var me = ${safeJson({ lat: listing.lat, lng: listing.lng })};
  var radiusKm = ${Number(listing.radiusKm)};
  var pins = ${safeJson(pins)};
  var map = L.map('map');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  var area = L.circle([me.lat, me.lng], { radius: radiusKm * 1000, color: '#0a7cff', weight: 1, fillColor: '#0a7cff', fillOpacity: 0.05 }).addTo(map);
  L.circleMarker([me.lat, me.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#0a7cff', fillOpacity: 1 })
    .addTo(map).bindPopup('Your listing');
  function openTask(id) { sendToApp(id); }
  pins.forEach(function (p) {
    L.circle([p.lat, p.lng], { radius: 700, color: '#ff9f0a', weight: 1, fillColor: '#ff9f0a', fillOpacity: 0.15 }).addTo(map);
    var budget = p.budget == null ? 'No budget set' : 'K' + p.budget;
    var dist = p.km == null ? '' : ' · about ' + p.km.toFixed(1) + ' km away';
    L.marker([p.lat, p.lng]).addTo(map).bindPopup(
      '<b>' + (p.broadcast ? '📣 ' : '') + esc(p.title) + '</b><br>' + esc(p.category) + ' · ' + budget + dist +
      '<br><span style="color:#666">Approximate area only</span><br>' +
      '<button data-id="' + esc(p.id) + '" onclick="openTask(this.dataset.id)" style="margin-top:6px;padding:6px 10px">View task</button>'
    );
  });
  map.fitBounds(area.getBounds());
</script>
</body>
</html>`;
}

// Map for an accepted job: the customer's exact spot and the pro's position
function buildJobHtml(customer: { lat: number; lng: number }, me: { lat: number; lng: number } | null) {
  return `<!DOCTYPE html>
<html>
<head>
${MAP_HEAD}
</head>
<body>
<div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
  var cust = ${safeJson(customer)};
  var me = ${safeJson(me)};
  var map = L.map('map').setView([cust.lat, cust.lng], 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  L.marker([cust.lat, cust.lng]).addTo(map).bindPopup('Customer location').openPopup();
  if (me) {
    L.circleMarker([me.lat, me.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#0a7cff', fillOpacity: 1 })
      .addTo(map).bindPopup('You');
    map.fitBounds([[me.lat, me.lng], [cust.lat, cust.lng]], { padding: [50, 50], maxZoom: 17 });
  }
</script>
</body>
</html>`;
}

function buildTrackHtml(
  cust: { lat: number; lng: number } | null,
  pro: { lat: number; lng: number } | null
) {
  return `<!DOCTYPE html>
<html>
<head>
${MAP_HEAD}
</head>
<body>
<div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
  var cust = ${safeJson(cust)};
  var pro = ${safeJson(pro)};
  var start = cust || pro || { lat: -15.4167, lng: 28.2833 };
  var map = L.map('map').setView([start.lat, start.lng], 14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  if (cust) {
    L.circleMarker([cust.lat, cust.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#0a7cff', fillOpacity: 1 })
      .addTo(map).bindPopup('You');
  }
  var proMarker = null;
  function updatePro(lat, lng) {
    if (!proMarker) {
      proMarker = L.marker([lat, lng]).addTo(map).bindPopup('Your pro');
    } else {
      proMarker.setLatLng([lat, lng]);
    }
    if (cust) {
      map.fitBounds([[lat, lng], [cust.lat, cust.lng]], { padding: [50, 50], maxZoom: 17 });
    } else {
      map.setView([lat, lng], 15);
    }
  }
  if (pro) updatePro(pro.lat, pro.lng);
  window.addEventListener('message', function (e) {
    if (e.data && e.data.fn === 'updatePro') updatePro(e.data.lat, e.data.lng);
  });
</script>
</body>
</html>`;
}

// ---------- Auth ----------

// ---------- Login screen look (follows the phone's light / dark setting) ----------

const LOGO_IMAGE = require("../../assets/images/login-logo.png");
const LOGO_RATIO = 1.254;
const SCRIPT_FONT = Platform.select({ ios: "Snell Roundhand", android: "cursive", default: "cursive" });

type IconName = keyof typeof Ionicons.glyphMap;

const AUTH_CHIPS: { label: string; icon: IconName }[] = [
  { label: "Electricians", icon: "flash-outline" },
  { label: "Plumbers", icon: "water-outline" },
  { label: "Mechanics", icon: "construct-outline" },
  { label: "Carpenters", icon: "hammer-outline" },
  { label: "Painters", icon: "brush-outline" },
  { label: "Cleaners", icon: "sparkles-outline" },
];

function useAuthColors() {
  const isDark = useColorScheme() === "dark";
  return isDark
    ? {
        isDark,
        page: "#031636",
        card: "#041d4a",
        text: "#ffffff",
        sub: "#a9c8ee",
        inputBg: "#08285a",
        inputBorder: "#0a64c2",
        placeholder: "#7fa0cf",
        blue: "#0bb8fd",
        blueDisabled: "#2a7fb0",
        blueText: "#2ec2ff",
        chipBg: "#0a2f66",
        note: "#062f68",
        deco: "#08275a",
        dot: "#1b4a8f",
        divider: "#12407f",
      }
    : {
        isDark,
        page: "#eaf3fd",
        card: "#ffffff",
        text: "#0b1b3f",
        sub: "#5d6f93",
        inputBg: "#f7faff",
        inputBorder: "#cfdcf3",
        placeholder: "#8a9bbd",
        blue: "#0a6cff",
        blueDisabled: "#7fb0ff",
        blueText: "#0a6cff",
        chipBg: "#dce9fb",
        note: "#e8f1fd",
        deco: "#d6e6fb",
        dot: "#b9d1f5",
        divider: "#d6e0f2",
      };
}

function AuthField({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboardType,
  autoCapitalize,
  maxLength,
}: {
  label: string;
  icon: IconName;
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  secure?: boolean;
  keyboardType?: "default" | "email-address" | "phone-pad" | "number-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  maxLength?: number;
}) {
  const c = useAuthColors();
  const [hidden, setHidden] = useState(!!secure);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: c.text, fontWeight: "bold", marginBottom: 6 }}>{label}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: c.inputBg,
          borderWidth: 1,
          borderColor: c.inputBorder,
          borderRadius: 14,
          paddingHorizontal: 12,
        }}
      >
        <Ionicons name={icon} size={20} color={c.sub} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.placeholder}
          secureTextEntry={!!secure && hidden}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize ?? "none"}
          maxLength={maxLength}
          style={
            {
              flex: 1,
              color: c.text,
              paddingVertical: 14,
              paddingHorizontal: 10,
              fontSize: 15,
              ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
            } as any
          }
        />
        {secure ? (
          <TouchableOpacity onPress={() => setHidden(!hidden)}>
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={c.sub} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function AuthButton({
  label,
  icon,
  onPress,
  disabled,
  outline,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  outline?: boolean;
}) {
  const c = useAuthColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 15,
        borderRadius: 14,
        backgroundColor: outline ? "transparent" : disabled ? c.blueDisabled : c.blue,
        borderWidth: outline ? 1.5 : 0,
        borderColor: c.blueText,
      }}
    >
      {icon ? <Ionicons name={icon} size={20} color={outline ? c.blueText : "#ffffff"} /> : null}
      <Text
        style={{
          marginLeft: icon ? 8 : 0,
          fontSize: 16,
          fontWeight: "bold",
          color: outline ? c.blueText : "#ffffff",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function AuthDivider() {
  const c = useAuthColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 14 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: c.divider }} />
      <Text style={{ color: c.sub, marginHorizontal: 12, fontWeight: "bold", fontSize: 12 }}>OR</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: c.divider }} />
    </View>
  );
}

function AuthSecureNote() {
  const c = useAuthColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: c.note,
        borderRadius: 14,
        padding: 12,
        marginTop: 16,
      }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: c.chipBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="shield-checkmark" size={20} color={c.blueText} />
      </View>
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={{ color: c.text, fontWeight: "bold", fontSize: 13 }}>Your data is secure with Supabase</Text>
        <Text style={{ color: c.sub, fontSize: 12, marginTop: 2 }}>
          We use industry-standard security to protect your information.
        </Text>
      </View>
    </View>
  );
}

function AuthChips({ center }: { center?: boolean }) {
  const c = useAuthColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: center ? "center" : "flex-start" }}>
      {AUTH_CHIPS.map((ch) => (
        <View key={ch.label} style={{ width: center ? "33.33%" : undefined, padding: 4 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: c.chipBg,
              borderRadius: 20,
              paddingHorizontal: 10,
              paddingVertical: 9,
            }}
          >
            <Ionicons name={ch.icon} size={15} color={c.blueText} />
            <Text numberOfLines={1} style={{ color: c.text, fontWeight: "600", marginLeft: 5, fontSize: 12 }}>
              {ch.label}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function AuthLogo({ width }: { width: number }) {
  return (
    <View style={{ backgroundColor: "#ffffff", borderRadius: 18, padding: 8 }}>
      <Image source={LOGO_IMAGE} resizeMode="contain" style={{ width, height: width / LOGO_RATIO }} />
    </View>
  );
}

// The page around the login card. Phone: one column. Computer browser: photos on the left, card on the right.
function AuthShell({ children }: { children: ReactNode }) {
  const c = useAuthColors();
  const { width, height } = useWindowDimensions();
  const wide = Platform.OS === "web" && width >= 1000 && width / height >= 1.2;

  const cardStyle = {
    backgroundColor: c.card,
    borderRadius: 24,
    padding: 22,
    shadowColor: "#0a3a8f",
    shadowOpacity: c.isDark ? 0 : 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: c.isDark ? 0 : 6,
    borderWidth: c.isDark ? 1 : 0,
    borderColor: c.inputBorder,
  };
  const card = <View style={cardStyle}>{children}</View>;

  // On the website only: a button that downloads the Android app (the file is /TaskMate.apk)
  const downloadApp =
    Platform.OS === "web" ? (
      <TouchableOpacity
        onPress={() => Linking.openURL("/TaskMate.apk")}
        style={{
          marginTop: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          padding: 14,
          borderRadius: 14,
          backgroundColor: c.chipBg,
        }}
      >
        <Ionicons name="logo-android" size={20} color={c.blueText} />
        <Text style={{ marginLeft: 8, color: c.text, fontWeight: "bold" }}>Download the Android app</Text>
      </TouchableOpacity>
    ) : null;

  if (wide) {
    return (
      <AuthWide isDark={c.isDark} cardStyle={cardStyle} footer={downloadApp}>
        {children}
      </AuthWide>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <View
        pointerEvents="none"
        style={{ position: "absolute", top: 60, left: -70, width: 150, height: 240, borderRadius: 120, backgroundColor: c.deco }}
      />
      <View pointerEvents="none" style={{ position: "absolute", top: 90, right: 22, width: 60, flexDirection: "row", flexWrap: "wrap" }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
          <View key={n} style={{ width: 6, height: 6, borderRadius: 3, margin: 6, backgroundColor: c.dot }} />
        ))}
      </View>
      <View
        pointerEvents="none"
        style={{ position: "absolute", bottom: -130, left: -60, right: -60, height: 200, borderRadius: 300, backgroundColor: c.blue, opacity: 0.85 }}
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 56, paddingHorizontal: 16, paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center" }}>
          <AuthLogo width={190} />
        </View>
        <Text
          style={{
            fontSize: 30,
            fontWeight: "800",
            color: c.text,
            textAlign: "center",
            lineHeight: 36,
            marginTop: 18,
            marginBottom: 14,
          }}
        >
          Find the right hands for <Text style={{ color: c.blueText }}>every job.</Text>
        </Text>
        <AuthChips center />
        <View style={{ marginTop: 22 }}>
          {card}
          {downloadApp}
        </View>
      </ScrollView>
    </View>
  );
}

// ---------- Terms & Conditions and Privacy Policy ----------

function LegalScreen({ kind, onBack }: { kind: "terms" | "privacy"; onBack: () => void }) {
  const { bg, text, subtext, card } = useTheme();
  const sections = kind === "terms" ? TERMS_SECTIONS : PRIVACY_SECTIONS;
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: 56 }}>
      <TouchableOpacity onPress={onBack} style={{ marginHorizontal: 16 }}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        <View style={{ width: "100%", maxWidth: 760, alignSelf: "center" }}>
          <Text style={{ color: text, fontSize: 28, fontWeight: "800", marginTop: 8 }}>
            {kind === "terms" ? "Terms & Conditions" : "Privacy Policy"}
          </Text>
          <Text style={{ color: subtext, marginTop: 4, marginBottom: 12 }}>Last updated {LEGAL_UPDATED}</Text>
          {sections.map((sec) => (
            <View key={sec.heading} style={{ backgroundColor: card, borderRadius: 14, padding: 16, marginBottom: 12 }}>
              <Text style={{ color: text, fontWeight: "bold", fontSize: 16, marginBottom: 6 }}>{sec.heading}</Text>
              {sec.paragraphs.map((para, i) => (
                <Text key={i} style={{ color: text, lineHeight: 21, marginBottom: 6 }}>
                  {para}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

// The tick box on the sign-up form and on the "please accept" screen
function ConsentRow({
  checked,
  onToggle,
  onTerms,
  onPrivacy,
}: {
  checked: boolean;
  onToggle: () => void;
  onTerms: () => void;
  onPrivacy: () => void;
}) {
  const c = useAuthColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 16 }}>
      <TouchableOpacity
        onPress={onToggle}
        style={{
          width: 24,
          height: 24,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: checked ? c.blue : c.inputBorder,
          backgroundColor: checked ? c.blue : "transparent",
          alignItems: "center",
          justifyContent: "center",
          marginRight: 10,
          marginTop: 1,
        }}
      >
        {checked ? <Ionicons name="checkmark" size={16} color="#ffffff" /> : null}
      </TouchableOpacity>
      <Text style={{ flex: 1, color: c.sub, fontSize: 13, lineHeight: 19 }}>
        I am 18 or older and I agree to the{" "}
        <Text onPress={onTerms} style={{ color: c.blueText, fontWeight: "bold" }}>
          Terms & Conditions
        </Text>{" "}
        and{" "}
        <Text onPress={onPrivacy} style={{ color: c.blueText, fontWeight: "bold" }}>
          Privacy Policy
        </Text>
        .
      </Text>
    </View>
  );
}

// Shown to people who already have an account but have not accepted the current terms yet
function TermsGate({ onAccepted }: { onAccepted: () => void }) {
  const c = useAuthColors();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [legal, setLegal] = useState<"terms" | "privacy" | null>(null);

  async function accept() {
    if (!agree) {
      Alert.alert("Please tick the box", "You need to agree to the Terms & Conditions and Privacy Policy to continue.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({
      data: { terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() },
    });
    setBusy(false);
    if (error) {
      Alert.alert("Could not save", error.message);
      return;
    }
    onAccepted();
  }

  if (legal) return <LegalScreen kind={legal} onBack={() => setLegal(null)} />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentContainerStyle={{ paddingTop: 100, paddingHorizontal: 20, paddingBottom: 40 }}
    >
      <View style={{ width: "100%", maxWidth: 480, alignSelf: "center" }}>
        <Text style={{ fontSize: 28, fontWeight: "800", color: c.text }}>Before you continue</Text>
        <Text style={{ color: c.sub, marginTop: 8, marginBottom: 20 }}>
          Please read and accept the TaskMate Terms & Conditions and Privacy Policy to keep using the app.
        </Text>
        <ConsentRow
          checked={agree}
          onToggle={() => setAgree(!agree)}
          onTerms={() => setLegal("terms")}
          onPrivacy={() => setLegal("privacy")}
        />
        <AuthButton label={busy ? "Saving..." : "Accept and continue"} icon="checkmark-outline" onPress={accept} disabled={busy} />
        <TouchableOpacity onPress={() => supabase.auth.signOut()} style={{ marginTop: 20 }}>
          <Text style={{ color: c.sub, textAlign: "center" }}>Log out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function AuthScreen({ onResetStart }: { onResetStart: (value: boolean) => void }) {
  const c = useAuthColors();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [resetStep, setResetStep] = useState<"email" | "code">("email");
  const [role, setRole] = useState<"customer" | "pro">("customer");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);
  const [legal, setLegal] = useState<"terms" | "privacy" | null>(null);

  async function submit() {
    if (!email.trim() || !password) {
      Alert.alert("Missing details", "Please enter your email and password.");
      return;
    }
    if (mode === "signup") {
      if (!fullName.trim()) {
        Alert.alert("Missing details", "Please enter your full name.");
        return;
      }
      const normalized = normalizePhone(phone);
      if (!normalized) {
        Alert.alert("Check your phone number", "Enter a valid phone number, for example 0977 123 456.");
        return;
      }
      if (password.length < 8) {
        Alert.alert("Password too short", "Please use at least 8 characters.");
        return;
      }
      if (!agree) {
        Alert.alert(
          "Please accept the terms",
          "You need to tick the box to agree to the Terms & Conditions and Privacy Policy before you can create an account."
        );
        return;
      }
      setBusy(true);
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role,
            phone: normalized,
            terms_version: TERMS_VERSION,
            terms_accepted_at: new Date().toISOString(),
          },
        },
      });
      if (error) Alert.alert("Sign up failed", error.message);
      setBusy(false);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) Alert.alert("Login failed", error.message);
    setBusy(false);
  }

  // Forgot password, step 1: email a code to the person
  async function sendResetCode() {
    if (!email.trim()) {
      Alert.alert("Enter your email", "Type the email address you used to create your account.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (error) {
      Alert.alert("Could not send the code", error.message);
      return;
    }
    setCode("");
    setResetStep("code");
    Alert.alert(
      "Check your email",
      `We sent a code to ${email.trim()}. It can take a minute to arrive. Please also look in your spam folder.`
    );
  }

  // Forgot password, step 2: check the code. The app then asks for the new password.
  async function confirmResetCode() {
    if (!code.trim()) {
      Alert.alert("Enter the code", "Type the code from the email we sent you.");
      return;
    }
    setBusy(true);
    onResetStart(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "recovery",
    });
    if (error) {
      onResetStart(false);
      setBusy(false);
      Alert.alert("Code not accepted", "The code is wrong or has expired. Check it, or go back and ask for a new code.");
      return;
    }
    setBusy(false);
  }

  function openForgot() {
    setMode("forgot");
    setResetStep("email");
    setCode("");
  }

  const title = (text: string, sub: string) => (
    <>
      <Text style={{ color: c.text, fontSize: 30, fontWeight: "800" }}>{text}</Text>
      <Text style={{ color: c.sub, fontSize: 15, marginTop: 4, marginBottom: 20 }}>{sub}</Text>
    </>
  );

  if (legal) {
    return <LegalScreen kind={legal} onBack={() => setLegal(null)} />;
  }

  if (mode === "forgot") {
    return (
      <AuthShell>
        {title(
          "Reset your password",
          resetStep === "email"
            ? "Enter the email you signed up with and we will send you a code."
            : `We sent a code to ${email.trim()}. If you cannot find it, check your spam folder.`
        )}
        {resetStep === "email" ? (
          <>
            <AuthField
              label="Email address"
              icon="mail-outline"
              value={email}
              onChangeText={setEmail}
              placeholder="Enter your email address"
              keyboardType="email-address"
            />
            <AuthButton label={busy ? "Please wait..." : "Send code"} icon="paper-plane-outline" onPress={sendResetCode} disabled={busy} />
          </>
        ) : (
          <>
            <AuthField
              label="Code from the email"
              icon="keypad-outline"
              value={code}
              onChangeText={setCode}
              placeholder="Enter the code"
              keyboardType="number-pad"
              maxLength={10}
            />
            <AuthButton label={busy ? "Please wait..." : "Continue"} icon="arrow-forward-outline" onPress={confirmResetCode} disabled={busy} />
            <TouchableOpacity onPress={sendResetCode} disabled={busy} style={{ marginTop: 16 }}>
              <Text style={{ color: c.blueText, textAlign: "center", fontWeight: "bold" }}>Send a new code</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity onPress={() => setMode("login")} style={{ marginTop: 18 }}>
          <Text style={{ color: c.sub, textAlign: "center" }}>← Back to log in</Text>
        </TouchableOpacity>
        <AuthSecureNote />
      </AuthShell>
    );
  }

  if (mode === "signup") {
    return (
      <AuthShell>
        {title("Create your account", "Join TaskMate today.")}
        <View style={{ flexDirection: "row", marginBottom: 16 }}>
          {(["customer", "pro"] as const).map((r) => (
            <TouchableOpacity
              key={r}
              onPress={() => setRole(r)}
              style={{
                flex: 1,
                paddingVertical: 12,
                alignItems: "center",
                borderRadius: 12,
                marginRight: r === "customer" ? 8 : 0,
                backgroundColor: role === r ? c.blue : c.inputBg,
                borderWidth: 1,
                borderColor: role === r ? c.blue : c.inputBorder,
              }}
            >
              <Text style={{ color: role === r ? "#ffffff" : c.text, fontWeight: "bold" }}>
                {r === "customer" ? "I need a pro" : "I am a pro"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <AuthField
          label="Full name"
          icon="person-outline"
          value={fullName}
          onChangeText={setFullName}
          placeholder="Enter your full name"
          autoCapitalize="words"
        />
        <AuthField
          label="Phone number"
          icon="call-outline"
          value={phone}
          onChangeText={setPhone}
          placeholder="e.g. 0977 123 456"
          keyboardType="phone-pad"
        />
        <AuthField
          label="Email address"
          icon="mail-outline"
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email address"
          keyboardType="email-address"
        />
        <AuthField
          label="Password"
          icon="lock-closed-outline"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 8 characters"
          secure
        />
        <ConsentRow
          checked={agree}
          onToggle={() => setAgree(!agree)}
          onTerms={() => setLegal("terms")}
          onPrivacy={() => setLegal("privacy")}
        />
        <AuthButton label={busy ? "Please wait..." : "Sign up"} icon="person-add-outline" onPress={submit} disabled={busy} />
        <AuthDivider />
        <AuthButton label="I already have an account" icon="log-in-outline" outline onPress={() => setMode("login")} />
        <AuthSecureNote />
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      {title("Welcome back!", "Log in to your TaskMate account.")}
      <AuthField
        label="Email address"
        icon="mail-outline"
        value={email}
        onChangeText={setEmail}
        placeholder="Enter your email address"
        keyboardType="email-address"
      />
      <AuthField
        label="Password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        placeholder="Enter your password"
        secure
      />
      <TouchableOpacity onPress={openForgot} style={{ alignSelf: "flex-end", marginBottom: 16 }}>
        <Text style={{ color: c.blueText, fontWeight: "bold" }}>Forgot password?</Text>
      </TouchableOpacity>
      <AuthButton label={busy ? "Please wait..." : "Log in"} icon="log-in-outline" onPress={submit} disabled={busy} />
      <AuthDivider />
      <AuthButton label="Create an account" icon="person-add-outline" outline onPress={() => setMode("signup")} />
      <AuthSecureNote />
    </AuthShell>
  );
}

// Shown after the reset code is accepted: the person chooses a new password
function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const { bg, text, subtext, card } = useTheme();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (password.length < 8) {
      Alert.alert("Password too short", "Please use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      Alert.alert("Passwords do not match", "Type the same new password in both boxes.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      Alert.alert("Could not change password", error.message);
      return;
    }
    Alert.alert("Password changed ✅", "Your new password is saved. You are now logged in.");
    onDone();
  }

  async function cancel() {
    await supabase.auth.signOut();
    onDone();
  }

  const inputStyle = { backgroundColor: card, color: text, padding: 14, borderRadius: 12, marginBottom: 12 };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={{ paddingTop: 100, paddingHorizontal: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={{ fontSize: 28, fontWeight: "bold", color: text }}>Choose a new password</Text>
      <Text style={{ color: subtext, marginTop: 8, marginBottom: 20 }}>
        Your code was accepted. Type the new password you want to use.
      </Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="New password (at least 8 characters)"
        placeholderTextColor={subtext}
        secureTextEntry
        autoCapitalize="none"
        style={inputStyle}
      />
      <TextInput
        value={confirm}
        onChangeText={setConfirm}
        placeholder="Type it again"
        placeholderTextColor={subtext}
        secureTextEntry
        autoCapitalize="none"
        style={inputStyle}
      />
      <TouchableOpacity
        onPress={save}
        disabled={busy}
        style={{
          backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
          padding: 16,
          borderRadius: 12,
          alignItems: "center",
          marginTop: 4,
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>{busy ? "Saving..." : "Save new password"}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={cancel} style={{ marginTop: 20 }}>
        <Text style={{ color: subtext, textAlign: "center" }}>Cancel</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function PhoneScreen({ userId, onSaved }: { userId: string; onSaved: (phone: string) => void }) {
  const { bg, text, subtext, card } = useTheme();
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    const normalized = normalizePhone(phone);
    if (!normalized) {
      Alert.alert("Check your phone number", "Enter a valid phone number, for example 0977 123 456.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ phone: normalized }).eq("id", userId);
    setBusy(false);
    if (error) {
      Alert.alert("Could not save", error.message);
      return;
    }
    onSaved(normalized);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={{ paddingTop: 100, paddingHorizontal: 20 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={{ fontSize: 28, fontWeight: "bold", color: text }}>Add your phone number</Text>
      <Text style={{ color: subtext, marginTop: 8, marginBottom: 20 }}>
        TaskMate needs a phone number for every account. It is kept private and is not shown to other users.
      </Text>
      <TextInput
        value={phone}
        onChangeText={setPhone}
        placeholder="e.g. 0977 123 456"
        placeholderTextColor={subtext}
        keyboardType="phone-pad"
        style={{ backgroundColor: card, color: text, padding: 14, borderRadius: 12 }}
      />
      <TouchableOpacity
        onPress={save}
        disabled={busy}
        style={{
          backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
          padding: 16,
          borderRadius: 12,
          alignItems: "center",
          marginTop: 20,
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>{busy ? "Saving..." : "Continue"}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => supabase.auth.signOut()} style={{ marginTop: 20 }}>
        <Text style={{ color: subtext, textAlign: "center" }}>Log out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function SuspendedScreen() {
  const { bg, text, subtext } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: bg, justifyContent: "center", padding: 24 }}>
      <Text style={{ color: text, fontSize: 26, fontWeight: "bold" }}>Account suspended</Text>
      <Text style={{ color: subtext, marginTop: 10 }}>
        This account has been suspended by TaskMate. If you think this is a mistake, please contact TaskMate support.
      </Text>
      <TouchableOpacity
        onPress={() => supabase.auth.signOut()}
        style={{ backgroundColor: "#0a7cff", padding: 14, borderRadius: 12, alignItems: "center", marginTop: 24 }}
      >
        <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Log out</Text>
      </TouchableOpacity>
    </View>
  );
}

// ---------- Chat ----------

function ChatScreen({
  target,
  userId,
  onBack,
}: {
  target: ChatTarget;
  userId: string;
  onBack: () => void;
}) {
  const { bg, text, subtext, card } = useTheme();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Msg>>(null);

  async function load() {
    const [m, r] = await Promise.all([
      supabase
        .from("messages")
        .select("id, sender_id, body, created_at")
        .eq("request_id", target.requestId)
        .order("created_at", { ascending: true }),
      supabase.from("requests").select("status").eq("id", target.requestId).single(),
    ]);
    if (m.data) setMessages(m.data as Msg[]);
    if (r.data) setStatus(r.data.status);
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [target.requestId]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    }
  }, [messages.length]);

  const open = CHAT_OPEN.includes(status);

  async function send() {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    const { error } = await supabase.from("messages").insert({ request_id: target.requestId, body });
    setSending(false);
    if (error) {
      Alert.alert("Could not send", error.message);
      return;
    }
    setDraft("");
    load();
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ paddingTop: 60, paddingHorizontal: 16, paddingBottom: 12 }}>
        <TouchableOpacity onPress={onBack}>
          <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
        </TouchableOpacity>
        <Text style={{ color: text, fontSize: 22, fontWeight: "bold", marginTop: 12 }}>{target.title}</Text>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}
        ListEmptyComponent={
          <Text style={{ color: subtext, textAlign: "center", marginTop: 30 }}>
            {open ? "No messages yet. Say hello 👋" : "No messages in this chat."}
          </Text>
        }
        renderItem={({ item }) => {
          const mine = item.sender_id === userId;
          return (
            <View style={{ alignItems: mine ? "flex-end" : "flex-start", marginBottom: 8 }}>
              <View
                style={{
                  maxWidth: "80%",
                  backgroundColor: mine ? "#0a7cff" : card,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 16,
                }}
              >
                <Text style={{ color: mine ? "#ffffff" : text }}>{item.body}</Text>
              </View>
              <Text style={{ color: subtext, fontSize: 11, marginTop: 2 }}>
                {new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
          );
        }}
      />

      {open ? (
        <View style={{ flexDirection: "row", padding: 12, paddingBottom: 24, alignItems: "flex-end" }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Type a message"
            placeholderTextColor={subtext}
            multiline
            maxLength={2000}
            style={{
              flex: 1,
              backgroundColor: card,
              color: text,
              borderRadius: 20,
              paddingHorizontal: 14,
              paddingVertical: 10,
              maxHeight: 120,
            }}
          />
          <TouchableOpacity
            onPress={send}
            disabled={sending}
            style={{
              backgroundColor: sending ? "#6aa9f5" : "#0a7cff",
              borderRadius: 20,
              paddingHorizontal: 16,
              paddingVertical: 12,
              marginLeft: 8,
            }}
          >
            <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Send</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ backgroundColor: card, padding: 14, paddingBottom: 28 }}>
          <Text style={{ color: subtext, textAlign: "center" }}>
            {!status
              ? "Loading..."
              : status === "cancelled"
              ? "This chat is closed because the request was cancelled. Messages are kept for records."
              : "This chat is closed because the job is finished. Messages are kept for records."}
          </Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

// ---------- Pro verification ----------

function PhotoSlot({
  label,
  uri,
  onPress,
  last,
}: {
  label: string;
  uri: string | null;
  onPress: () => void;
  last?: boolean;
}) {
  const { bg } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        flex: 1,
        height: 110,
        backgroundColor: bg === DARK_BG ? DARK_RAISED : "#e5e5ea",
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        marginRight: last ? 0 : 8,
        overflow: "hidden",
        padding: 4,
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
      ) : (
        <Text style={{ color: "#0a7cff", fontWeight: "bold", textAlign: "center" }}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

function VerificationUpload({
  userId,
  existing,
  onDone,
}: {
  userId: string;
  existing: Verification | null;
  onDone: (v: Verification) => void;
}) {
  const { text, subtext, card } = useTheme();
  const [nrcFront, setNrcFront] = useState<string | null>(null);
  const [nrcBack, setNrcBack] = useState<string | null>(null);
  const [selfieFront, setSelfieFront] = useState<string | null>(null);
  const [selfieLeft, setSelfieLeft] = useState<string | null>(null);
  const [selfieRight, setSelfieRight] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needNrc = !existing;

  async function chooseNrc(side: "front" | "back") {
    const uri = await pickImage("free");
    if (!uri) return;
    if (side === "front") setNrcFront(uri);
    else setNrcBack(uri);
  }

  async function snap(which: "front" | "left" | "right") {
    const uri = await takeLivePhoto();
    if (!uri) return;
    if (which === "front") setSelfieFront(uri);
    else if (which === "left") setSelfieLeft(uri);
    else setSelfieRight(uri);
  }

  async function submit() {
    if (needNrc && (!nrcFront || !nrcBack)) {
      Alert.alert("Both sides needed", "Please add a photo of the front and the back of your NRC.");
      return;
    }
    if (!selfieFront || !selfieLeft || !selfieRight) {
      Alert.alert("Three live photos needed", "Please take a front, a left and a right photo of your face.");
      return;
    }
    setBusy(true);
    try {
      const paths = {
        front: `${userId}/selfie_front.jpg`,
        left: `${userId}/selfie_left.jpg`,
        right: `${userId}/selfie_right.jpg`,
      };
      await uploadFile("nrc", paths.front, selfieFront);
      await uploadFile("nrc", paths.left, selfieLeft);
      await uploadFile("nrc", paths.right, selfieRight);

      if (needNrc && nrcFront && nrcBack) {
        const nrcFrontPath = `${userId}/front.jpg`;
        const nrcBackPath = `${userId}/back.jpg`;
        await uploadFile("nrc", nrcFrontPath, nrcFront);
        await uploadFile("nrc", nrcBackPath, nrcBack);
        const { data, error } = await supabase
          .from("pro_verifications")
          .insert({
            user_id: userId,
            nrc_front_path: nrcFrontPath,
            nrc_back_path: nrcBackPath,
            selfie_front_path: paths.front,
            selfie_left_path: paths.left,
            selfie_right_path: paths.right,
          })
          .select()
          .single();
        if (error) throw error;
        onDone(data as Verification);
      } else {
        const { data, error } = await supabase
          .from("pro_verifications")
          .update({
            selfie_front_path: paths.front,
            selfie_left_path: paths.left,
            selfie_right_path: paths.right,
          })
          .eq("user_id", userId)
          .select()
          .single();
        if (error) throw error;
        onDone(data as Verification);
      }
    } catch (e: any) {
      Alert.alert("Could not submit", e.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginTop: 12 }}>
      <Text style={{ color: text, fontSize: 18, fontWeight: "bold" }}>Verify your identity</Text>
      <Text style={{ color: subtext, marginTop: 4, marginBottom: 12 }}>
        These photos are stored privately and can only be seen by you and the TaskMate admin.
      </Text>

      {needNrc ? (
        <>
          <Text style={{ color: text, fontWeight: "bold", marginBottom: 6 }}>1. Your NRC</Text>
          <View style={{ flexDirection: "row" }}>
            <PhotoSlot label="+ Front of NRC" uri={nrcFront} onPress={() => chooseNrc("front")} />
            <PhotoSlot label="+ Back of NRC" uri={nrcBack} onPress={() => chooseNrc("back")} last />
          </View>
        </>
      ) : null}

      <Text style={{ color: text, fontWeight: "bold", marginTop: needNrc ? 16 : 0, marginBottom: 4 }}>
        {needNrc ? "2. Live photos of your face" : "Live photos of your face"}
      </Text>
      <Text style={{ color: subtext, marginBottom: 6 }}>
        Take each photo with the camera now. Use good light, no hat or sunglasses. Face the camera, then turn your head to
        the left, then to the right.
      </Text>
      <View style={{ flexDirection: "row" }}>
        <PhotoSlot label="📷 Facing front" uri={selfieFront} onPress={() => snap("front")} />
        <PhotoSlot label="📷 Turn left" uri={selfieLeft} onPress={() => snap("left")} />
        <PhotoSlot label="📷 Turn right" uri={selfieRight} onPress={() => snap("right")} last />
      </View>

      <TouchableOpacity
        onPress={submit}
        disabled={busy}
        style={{
          backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
          padding: 14,
          borderRadius: 10,
          alignItems: "center",
          marginTop: 14,
        }}
      >
        <Text style={{ color: "#ffffff", fontWeight: "bold" }}>{busy ? "Uploading..." : "Submit for verification"}</Text>
      </TouchableOpacity>
    </View>
  );
}

// ---------- Tasks (customer) ----------

function TaskForm({
  name,
  me,
  onDone,
  onCancel,
}: {
  name: string;
  me: { lat: number; lng: number } | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { text, subtext, card } = useTheme();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Plumber");
  const [budget, setBudget] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (title.trim().length < 3) {
      Alert.alert("Add a title", "Please describe the task in a few words.");
      return;
    }
    if (!me) {
      Alert.alert("Location needed", "We could not find your location yet. Please try again in a moment.");
      return;
    }
    let budgetValue: number | null = null;
    if (budget.trim()) {
      budgetValue = Number(budget.replace(/[^0-9.]/g, ""));
      if (!isFinite(budgetValue)) {
        Alert.alert("Check the budget", "Please enter the budget as a number, for example 150.");
        return;
      }
    }
    setBusy(true);
    const { error } = await supabase.from("tasks").insert({
      customer_name: name,
      title: title.trim(),
      description: description.trim() || null,
      category,
      budget: budgetValue,
      lat: me.lat,
      lng: me.lng,
    });
    setBusy(false);
    if (error) {
      Alert.alert("Could not post task", error.message);
      return;
    }
    onDone();
  }

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={onCancel}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={{ color: text, fontSize: 22, fontWeight: "bold", marginTop: 12 }}>Post a task</Text>
      <Text style={{ color: subtext, marginTop: 4, marginBottom: 14 }}>
        The nearest pros of that type will be alerted and can send you offers. Only your approximate area is shown to them.
      </Text>

      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="What do you need? e.g. Fix a leaking tap"
        placeholderTextColor={subtext}
        maxLength={80}
        style={{ backgroundColor: card, color: text, padding: 12, borderRadius: 12, marginBottom: 10 }}
      />
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="More details (optional)"
        placeholderTextColor={subtext}
        multiline
        maxLength={1000}
        style={{
          backgroundColor: card,
          color: text,
          padding: 12,
          borderRadius: 12,
          minHeight: 90,
          textAlignVertical: "top",
          marginBottom: 10,
        }}
      />
      <TextInput
        value={budget}
        onChangeText={setBudget}
        placeholder="Budget in Kwacha (optional)"
        placeholderTextColor={subtext}
        keyboardType="numeric"
        style={{ backgroundColor: card, color: text, padding: 12, borderRadius: 12, marginBottom: 14 }}
      />

      <Text style={{ color: text, fontWeight: "bold", marginBottom: 8 }}>Type of pro needed</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {CATEGORIES.slice(1).map((c) => (
          <TouchableOpacity
            key={c}
            onPress={() => setCategory(c)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 20,
              marginRight: 8,
              marginBottom: 8,
              backgroundColor: category === c ? "#0a7cff" : card,
            }}
          >
            <Text style={{ color: category === c ? "#ffffff" : text }}>{c}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        onPress={submit}
        disabled={busy}
        style={{
          backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
          padding: 16,
          borderRadius: 12,
          alignItems: "center",
          marginTop: 12,
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>{busy ? "Posting..." : "Post task"}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function BroadcastForm({
  category,
  name,
  me,
  onDone,
  onCancel,
}: {
  category: string;
  name: string;
  me: { lat: number; lng: number } | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { bg, text, subtext, card } = useTheme();
  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (description.trim().length < 3) {
      Alert.alert("Describe what you need", "Please tell the pros what you need done.");
      return;
    }
    if (!me) {
      Alert.alert("Location needed", "We could not find your location yet. Please try again in a moment.");
      return;
    }
    let budgetValue: number | null = null;
    if (budget.trim()) {
      budgetValue = Number(budget.replace(/[^0-9.]/g, ""));
      if (!isFinite(budgetValue)) {
        Alert.alert("Check the budget", "Please enter the budget as a number, for example 150.");
        return;
      }
    }
    setBusy(true);
    const { error } = await supabase.from("tasks").insert({
      customer_name: name,
      title: category === "Other" ? "Help needed" : `${category} needed`,
      description: description.trim(),
      category,
      budget: budgetValue,
      broadcast: true,
      lat: me.lat,
      lng: me.lng,
    });
    setBusy(false);
    if (error) {
      Alert.alert("Could not send request", error.message);
      return;
    }
    Alert.alert(
      "Request sent 📣",
      "The nearest pros have been alerted. You will see everyone who responds under Tasks, and you can choose one."
    );
    onDone();
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={{ paddingTop: 60, paddingHorizontal: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={onCancel}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={{ color: text, fontSize: 24, fontWeight: "bold", marginTop: 16 }}>
        Ask all {category} pros near you
      </Text>
      <Text style={{ color: subtext, marginTop: 6, marginBottom: 16 }}>
        The nearest {category} pros whose service area covers you are alerted at once. Whoever is available can respond, and you choose who to hire.
      </Text>

      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="What do you need done?"
        placeholderTextColor={subtext}
        multiline
        maxLength={1000}
        style={{
          backgroundColor: card,
          color: text,
          padding: 12,
          borderRadius: 12,
          minHeight: 110,
          textAlignVertical: "top",
          marginBottom: 10,
        }}
      />
      <TextInput
        value={budget}
        onChangeText={setBudget}
        placeholder="Budget in Kwacha (optional)"
        placeholderTextColor={subtext}
        keyboardType="numeric"
        style={{ backgroundColor: card, color: text, padding: 12, borderRadius: 12 }}
      />

      <TouchableOpacity
        onPress={submit}
        disabled={busy}
        style={{
          backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
          padding: 16,
          borderRadius: 12,
          alignItems: "center",
          marginTop: 20,
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>
          {busy ? "Sending..." : "📣 Send to nearby pros"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function CustomerTaskDetail({
  task,
  me,
  onBack,
  onChanged,
  onAccepted,
}: {
  task: Task;
  me: { lat: number; lng: number } | null;
  onBack: () => void;
  onChanged: () => void;
  onAccepted: () => void;
}) {
  const { text, subtext, card } = useTheme();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const { data, error: err } = await supabase
      .from("task_offers")
      .select("*, pros(id, name, trade, specialty, avatar_url, rating, review_count, verified)")
      .eq("task_id", task.id)
      .order("price", { ascending: true, nullsFirst: false });
    if (err) setError(err.message);
    else {
      setError("");
      setOffers((data ?? []) as unknown as Offer[]);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [task.id]);

  function accept(offer: Offer, proName: string) {
    const priceLine = offer.price != null ? ` for K${Number(offer.price)}` : "";
    Alert.alert(
      "Choose this pro?",
      `${proName} will do "${task.title}"${priceLine}. Other responses will be declined.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Choose",
          onPress: async () => {
            const { error: err } = await supabase.rpc("accept_offer", {
              offer_id: offer.id,
              cust_lat: me?.lat ?? null,
              cust_lng: me?.lng ?? null,
            });
            if (err) {
              Alert.alert("Could not accept", err.message);
              return;
            }
            Alert.alert("Job started 🎉", "Chat with your pro and follow them on the map from My requests.");
            onChanged();
            onAccepted();
          },
        },
      ]
    );
  }

  function cancelTask() {
    Alert.alert("Cancel this task?", "Pros will no longer see it.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel task",
        style: "destructive",
        onPress: async () => {
          const { error: err } = await supabase.from("tasks").update({ status: "cancelled" }).eq("id", task.id);
          if (err) {
            Alert.alert("Could not cancel", err.message);
            return;
          }
          onChanged();
          onBack();
        },
      },
    ]);
  }

  const statusColor = task.status === "open" ? "#30d158" : task.status === "assigned" ? "#0a7cff" : "#8e8e93";

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
      <TouchableOpacity onPress={onBack}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>

      <Text style={{ color: text, fontSize: 22, fontWeight: "bold", marginTop: 12 }}>{task.title}</Text>
      <Text style={{ color: subtext, marginTop: 4 }}>
        {task.category} · {money(task.budget)} · {timeAgo(task.created_at)}
      </Text>
      {task.broadcast ? <Text style={{ color: subtext }}>📣 Sent to the nearest {task.category} pros</Text> : null}
      <Text style={{ color: statusColor, fontWeight: "bold", marginTop: 4 }}>
        {task.status === "open" ? "Open for responses" : task.status === "assigned" ? "Assigned" : "Cancelled"}
      </Text>
      {task.description ? <Text style={{ color: text, marginTop: 10 }}>{task.description}</Text> : null}

      <Text style={{ color: text, fontSize: 18, fontWeight: "bold", marginTop: 24, marginBottom: 8 }}>Responses</Text>
      {error ? (
        <Text style={{ color: "#ff453a" }}>Could not load responses: {error}</Text>
      ) : !offers ? (
        <Text style={{ color: subtext }}>Loading...</Text>
      ) : offers.length === 0 ? (
        <Text style={{ color: subtext }}>No responses yet. Nearby pros have been alerted, so check back soon.</Text>
      ) : (
        offers.map((o) => {
          const pro = Array.isArray(o.pros) ? o.pros[0] : o.pros;
          const accepted = o.status === "accepted";
          return (
            <View
              key={o.id}
              style={{
                backgroundColor: card,
                padding: 14,
                borderRadius: 12,
                marginBottom: 10,
                borderWidth: accepted ? 2 : 0,
                borderColor: "#30d158",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Avatar url={pro?.avatar_url} name={pro?.name} size={46} />
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={{ color: text, fontWeight: "bold", fontSize: 16 }}>
                    {pro?.name ?? "Pro"}
                    {pro?.verified ? " ✅" : ""}
                  </Text>
                  <Text style={{ color: subtext }}>
                    {pro ? tradeLabel(pro) : ""} · {ratingText(pro?.rating != null ? Number(pro.rating) : null, pro?.review_count)}
                  </Text>
                </View>
                <Text style={{ color: text, fontWeight: "bold", fontSize: 18 }}>{priceText(o.price)}</Text>
              </View>
              {o.note ? <Text style={{ color: text, marginTop: 8 }}>{o.note}</Text> : null}
              {task.status === "open" ? (
                <TouchableOpacity
                  onPress={() => accept(o, pro?.name ?? "This pro")}
                  style={{ backgroundColor: "#30d158", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 10 }}
                >
                  <Text style={{ color: "#ffffff", fontWeight: "bold" }}>
                    {task.broadcast ? "Choose this pro" : "Accept offer"}
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text style={{ color: accepted ? "#30d158" : subtext, marginTop: 8, fontWeight: "bold" }}>
                  {accepted ? "Chosen ✅" : "Not chosen"}
                </Text>
              )}
            </View>
          );
        })
      )}

      {task.status === "open" && (
        <TouchableOpacity
          onPress={cancelTask}
          style={{ backgroundColor: card, padding: 14, borderRadius: 12, alignItems: "center", marginTop: 16 }}
        >
          <Text style={{ color: "#ff453a", fontWeight: "bold" }}>Cancel this task</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

function CustomerTasks({
  name,
  me,
  onAccepted,
}: {
  name: string;
  me: { lat: number; lng: number } | null;
  onAccepted: () => void;
}) {
  const { text, subtext, card } = useTheme();
  const [tasks, setTasks] = useState<(Task & { task_offers: { id: string }[] })[] | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"list" | "form" | "detail">("list");
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  async function load(showSpinner: boolean) {
    if (showSpinner) setRefreshing(true);
    const { data, error: err } = await supabase
      .from("tasks")
      .select("*, task_offers(id)")
      .order("created_at", { ascending: false });
    if (err) setError(err.message);
    else {
      setError("");
      setTasks((data ?? []) as any);
    }
    if (showSpinner) setRefreshing(false);
  }

  useEffect(() => {
    load(false);
    const timer = setInterval(() => load(false), 10000);
    return () => clearInterval(timer);
  }, []);

  if (mode === "form") {
    return (
      <TaskForm
        name={name}
        me={me}
        onCancel={() => setMode("list")}
        onDone={() => {
          setMode("list");
          load(false);
        }}
      />
    );
  }

  if (mode === "detail" && openTask) {
    return (
      <CustomerTaskDetail
        task={openTask}
        me={me}
        onBack={() => {
          setMode("list");
          setOpenTask(null);
        }}
        onChanged={() => load(false)}
        onAccepted={onAccepted}
      />
    );
  }

  return (
    <FlatList
      data={tasks ?? []}
      keyExtractor={(t) => t.id}
      refreshing={refreshing}
      onRefresh={() => load(true)}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
      ListHeaderComponent={
        <View style={{ marginBottom: 12 }}>
          <TouchableOpacity
            onPress={() => setMode("form")}
            style={{ backgroundColor: "#0a7cff", padding: 14, borderRadius: 12, alignItems: "center" }}
          >
            <Text style={{ color: "#ffffff", fontWeight: "bold", fontSize: 16 }}>+ Post a task</Text>
          </TouchableOpacity>
          <Text style={{ color: subtext, marginTop: 8 }}>
            Post what you need and the nearest pros are alerted. Requests you sent to all pros in a category also show up here.
          </Text>
          {error ? <Text style={{ color: "#ff453a", marginTop: 8 }}>Could not load tasks: {error}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        tasks ? <Text style={{ color: subtext, textAlign: "center", marginTop: 30 }}>You have not posted any tasks yet.</Text> : (
          <Text style={{ color: subtext, textAlign: "center", marginTop: 30 }}>Loading...</Text>
        )
      }
      renderItem={({ item }) => {
        const count = item.task_offers?.length ?? 0;
        const color = item.status === "open" ? "#30d158" : item.status === "assigned" ? "#0a7cff" : "#8e8e93";
        return (
          <TouchableOpacity
            onPress={() => {
              setOpenTask(item);
              setMode("detail");
            }}
            style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginBottom: 12 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: text, fontWeight: "bold", fontSize: 16, flex: 1 }}>{item.title}</Text>
              <Text style={{ color, fontWeight: "bold", marginLeft: 8 }}>
                {item.status === "open" ? "Open" : item.status === "assigned" ? "Assigned" : "Cancelled"}
              </Text>
            </View>
            <Text style={{ color: subtext, marginTop: 4 }}>
              {item.broadcast ? "📣 " : ""}
              {item.category} · {money(item.budget)} · {timeAgo(item.created_at)}
            </Text>
            <Text style={{ color: text, marginTop: 6 }}>
              {count === 0 ? "No responses yet" : count === 1 ? "1 response" : `${count} responses`}
            </Text>
          </TouchableOpacity>
        );
      }}
    />
  );
}

// ---------- Tasks (pro) ----------

function ProTaskDetail({
  task,
  listing,
  myOffer,
  onBack,
  onSent,
}: {
  task: Task;
  listing: DbPro;
  myOffer: MyOffer | null;
  onBack: () => void;
  onSent: () => void;
}) {
  const { text, subtext, card } = useTheme();
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const km =
    task.lat != null && task.lng != null ? distanceKm(listing.lat, listing.lng, task.lat, task.lng) : null;

  async function send() {
    let value: number | null = null;
    if (price.trim()) {
      value = Number(price.replace(/[^0-9.]/g, ""));
      if (!isFinite(value) || value < 0) {
        Alert.alert("Check your price", "Please enter your price in Kwacha, for example 150.");
        return;
      }
    } else if (!task.broadcast) {
      Alert.alert("Enter your price", "Please enter your price in Kwacha, for example 150.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("task_offers").insert({
      task_id: task.id,
      pro_id: listing.id,
      price: value,
      note: note.trim() || null,
    });
    setBusy(false);
    if (error) {
      Alert.alert("Could not send", error.message);
      return;
    }
    Alert.alert("Sent ✅", "The customer can now see your response and may choose you.");
    onSent();
  }

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={onBack}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={{ color: text, fontSize: 22, fontWeight: "bold", marginTop: 12 }}>{task.title}</Text>
      <Text style={{ color: subtext, marginTop: 4 }}>
        {task.broadcast ? "📣 " : ""}
        {task.category} · {money(task.budget)}
      </Text>
      <Text style={{ color: subtext }}>
        {km != null ? `About ${km.toFixed(1)} km from you · ` : ""}
        {timeAgo(task.created_at)} · posted by {task.customer_name || "a customer"}
      </Text>
      {task.description ? <Text style={{ color: text, marginTop: 12 }}>{task.description}</Text> : null}

      {task.lat != null && task.lng != null ? (
        <TouchableOpacity
          onPress={() => openDirections(task.lat as number, task.lng as number)}
          style={{ backgroundColor: card, padding: 12, borderRadius: 12, alignItems: "center", marginTop: 14 }}
        >
          <Text style={{ color: "#0a7cff", fontWeight: "bold" }}>🧭 Directions to this area</Text>
        </TouchableOpacity>
      ) : null}
      <Text style={{ color: subtext, marginTop: 8 }}>
        This is an approximate area (within about 1 km). The exact spot is shared only if the customer chooses you.
      </Text>

      {task.status !== "open" && !myOffer ? (
        <Text style={{ color: "#ff9f0a", marginTop: 20, fontWeight: "bold" }}>This task is no longer open.</Text>
      ) : myOffer ? (
        <View style={{ backgroundColor: card, padding: 14, borderRadius: 12, marginTop: 20 }}>
          <Text style={{ color: text, fontWeight: "bold" }}>
            {myOffer.price != null ? `Your offer: K${Number(myOffer.price)}` : "You said you can do this"}
          </Text>
          {myOffer.note ? <Text style={{ color: subtext, marginTop: 4 }}>{myOffer.note}</Text> : null}
          <Text
            style={{
              marginTop: 6,
              fontWeight: "bold",
              color: myOffer.status === "accepted" ? "#30d158" : myOffer.status === "declined" ? "#ff453a" : "#ff9f0a",
            }}
          >
            {myOffer.status === "accepted"
              ? "You got the job! Open your Requests tab to chat, get the exact location and start."
              : myOffer.status === "declined"
              ? "Not chosen"
              : "Waiting for the customer"}
          </Text>
        </View>
      ) : (
        <>
          <Text style={{ color: text, fontWeight: "bold", marginTop: 20, marginBottom: 8 }}>
            {task.broadcast ? "Are you available?" : "Make an offer"}
          </Text>
          <TextInput
            value={price}
            onChangeText={setPrice}
            placeholder={task.broadcast ? "Your price in Kwacha (optional)" : "Your price in Kwacha, e.g. 150"}
            placeholderTextColor={subtext}
            keyboardType="numeric"
            style={{ backgroundColor: card, color: text, padding: 12, borderRadius: 12, marginBottom: 10 }}
          />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Short note: when you can come, what is included..."
            placeholderTextColor={subtext}
            multiline
            maxLength={500}
            style={{
              backgroundColor: card,
              color: text,
              padding: 12,
              borderRadius: 12,
              minHeight: 80,
              textAlignVertical: "top",
            }}
          />
          <TouchableOpacity
            onPress={send}
            disabled={busy}
            style={{
              backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
              padding: 16,
              borderRadius: 12,
              alignItems: "center",
              marginTop: 16,
            }}
          >
            <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>
              {busy ? "Sending..." : task.broadcast ? "I can do this" : "Send offer"}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

function ProTasks({ listing }: { listing: DbPro }) {
  const { text, subtext, card } = useTheme();
  const [sub, setSub] = useState<"browse" | "offers">("browse");
  const [view, setView] = useState<"list" | "map">("list");
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [offers, setOffers] = useState<MyOffer[]>([]);
  const [onlyMine, setOnlyMine] = useState(true);
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function load(showSpinner: boolean) {
    if (showSpinner) setRefreshing(true);
    const [t, o] = await Promise.all([
      supabase.from("tasks").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(100),
      supabase
        .from("task_offers")
        .select("id, task_id, price, note, status, created_at, tasks(title, category, status)")
        .eq("pro_id", listing.id)
        .order("created_at", { ascending: false }),
    ]);
    if (t.error) setError(t.error.message);
    else {
      setError("");
      setTasks((t.data ?? []) as Task[]);
    }
    if (o.data) setOffers(o.data as unknown as MyOffer[]);
    if (showSpinner) setRefreshing(false);
  }

  useEffect(() => {
    load(false);
    const timer = setInterval(() => load(false), 10000);
    return () => clearInterval(timer);
  }, [listing.id]);

  const offeredIds = new Set(offers.map((o) => o.task_id));

  // Only tasks inside this pro's service area
  const visible = (tasks ?? [])
    .filter((t) => !onlyMine || listing.trade === "Other" || t.category === listing.trade)
    .map((t) => ({
      task: t,
      km: t.lat != null && t.lng != null ? distanceKm(listing.lat, listing.lng, t.lat, t.lng) : null,
    }))
    .filter((v) => v.km == null || v.km <= listing.service_radius_km)
    .sort((a, b) => (a.km ?? 9999) - (b.km ?? 9999));

  const pins: TaskPin[] = visible
    .filter((v) => v.task.lat != null && v.task.lng != null)
    .map((v) => ({
      id: v.task.id,
      title: v.task.title,
      category: v.task.category,
      budget: v.task.budget == null ? null : Number(v.task.budget),
      km: v.km,
      lat: v.task.lat as number,
      lng: v.task.lng as number,
      broadcast: v.task.broadcast,
    }));

  const pinKey = pins.map((p) => p.id).join(",");
  const mapHtml = useMemo(
    () => buildTasksMapHtml({ lat: listing.lat, lng: listing.lng, radiusKm: listing.service_radius_km }, pins),
    [pinKey, listing.lat, listing.lng, listing.service_radius_km]
  );

  if (openTask) {
    return (
      <ProTaskDetail
        task={openTask}
        listing={listing}
        myOffer={offers.find((o) => o.task_id === openTask.id) ?? null}
        onBack={() => setOpenTask(null)}
        onSent={() => {
          setOpenTask(null);
          load(false);
        }}
      />
    );
  }

  const tabButton = (key: "browse" | "offers", label: string) => (
    <TouchableOpacity
      onPress={() => setSub(key)}
      style={{
        flex: 1,
        padding: 10,
        alignItems: "center",
        borderRadius: 10,
        marginRight: key === "browse" ? 8 : 0,
        backgroundColor: sub === key ? "#0a7cff" : card,
      }}
    >
      <Text style={{ color: sub === key ? "#ffffff" : text, fontWeight: "bold" }}>{label}</Text>
    </TouchableOpacity>
  );

  const viewButton = (key: "list" | "map", label: string) => (
    <TouchableOpacity
      onPress={() => setView(key)}
      style={{
        paddingHorizontal: 18,
        paddingVertical: 7,
        borderRadius: 16,
        marginRight: 8,
        backgroundColor: view === key ? "#0a7cff" : card,
      }}
    >
      <Text style={{ color: view === key ? "#ffffff" : text, fontWeight: "bold" }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", marginHorizontal: 16, marginBottom: 10 }}>
        {tabButton("browse", "Browse tasks")}
        {tabButton("offers", `My responses (${offers.length})`)}
      </View>

      {sub === "browse" ? (
        <>
          <View style={{ flexDirection: "row", marginHorizontal: 16, marginBottom: 8 }}>
            {viewButton("list", "List")}
            {viewButton("map", "Map")}
          </View>

          {view === "map" ? (
            <View style={{ flex: 1 }}>
              <Text style={{ color: subtext, marginHorizontal: 16, marginBottom: 6 }}>
                Blue circle: your {listing.service_radius_km} km service area. Orange pins: open tasks (approximate areas).
              </Text>
              {error ? <Text style={{ color: "#ff453a", marginHorizontal: 16 }}>Could not load tasks: {error}</Text> : null}
              <LeafletMap
                html={mapHtml}
                onMessage={(id) => {
                  const t = (tasks ?? []).find((x) => x.id === id);
                  if (t) setOpenTask(t);
                }}
              />
            </View>
          ) : (
            <FlatList
              data={visible}
              keyExtractor={(v) => v.task.id}
              refreshing={refreshing}
              onRefresh={() => load(true)}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
              ListHeaderComponent={
                <View style={{ marginBottom: 10 }}>
                  <Text style={{ color: subtext }}>
                    Showing tasks within {listing.service_radius_km} km of your listing. You can change your service area on your Profile tab.
                  </Text>
                  {listing.trade !== "Other" && (
                    <TouchableOpacity onPress={() => setOnlyMine(!onlyMine)} style={{ marginTop: 6 }}>
                      <Text style={{ color: "#0a7cff" }}>
                        {onlyMine ? `Showing ${listing.trade} tasks only. Tap to show all` : "Showing all tasks. Tap to show only mine"}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {error ? <Text style={{ color: "#ff453a", marginTop: 6 }}>Could not load tasks: {error}</Text> : null}
                </View>
              }
              ListEmptyComponent={
                <Text style={{ color: subtext, textAlign: "center", marginTop: 30 }}>
                  {tasks ? "No open tasks in your service area right now. Pull down to refresh." : "Loading..."}
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => setOpenTask(item.task)}
                  style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginBottom: 12 }}
                >
                  <Text style={{ color: text, fontWeight: "bold", fontSize: 16 }}>{item.task.title}</Text>
                  <Text style={{ color: subtext, marginTop: 4 }}>
                    {item.task.broadcast ? "📣 " : ""}
                    {item.task.category} · {money(item.task.budget)}
                  </Text>
                  <Text style={{ color: subtext }}>
                    {item.km != null ? `About ${item.km.toFixed(1)} km away · ` : ""}
                    {timeAgo(item.task.created_at)}
                  </Text>
                  {item.task.description ? (
                    <Text style={{ color: text, marginTop: 6 }} numberOfLines={2}>
                      {item.task.description}
                    </Text>
                  ) : null}
                  {offeredIds.has(item.task.id) ? (
                    <Text style={{ color: "#30d158", fontWeight: "bold", marginTop: 6 }}>You responded ✅</Text>
                  ) : null}
                </TouchableOpacity>
              )}
            />
          )}
        </>
      ) : (
        <FlatList
          data={offers}
          keyExtractor={(o) => o.id}
          refreshing={refreshing}
          onRefresh={() => load(true)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          ListEmptyComponent={
            <Text style={{ color: subtext, textAlign: "center", marginTop: 30 }}>You have not responded to any tasks yet.</Text>
          }
          renderItem={({ item }) => {
            const t = Array.isArray(item.tasks) ? item.tasks[0] : item.tasks;
            const color = item.status === "accepted" ? "#30d158" : item.status === "declined" ? "#ff453a" : "#ff9f0a";
            return (
              <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginBottom: 12 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ color: text, fontWeight: "bold", fontSize: 16, flex: 1 }}>{t?.title ?? "Task"}</Text>
                  <Text style={{ color: text, fontWeight: "bold" }}>{priceText(item.price)}</Text>
                </View>
                <Text style={{ color, fontWeight: "bold", marginTop: 4 }}>
                  {item.status === "accepted"
                    ? "You got the job! Open your Requests tab to chat and start."
                    : item.status === "declined"
                    ? "Not chosen"
                    : "Waiting for the customer"}
                </Text>
                <Text style={{ color: subtext, marginTop: 4 }}>{timeAgo(item.created_at)}</Text>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

// ---------- Pro: job location and directions ----------

function JobMapScreen({ req, onBack }: { req: Req; onBack: () => void }) {
  const { bg, text, subtext, card } = useTheme();
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({});
      setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    })();
  }, []);

  const cLat = req.customer_lat;
  const cLng = req.customer_lng;
  const hasCoords = cLat != null && cLng != null;
  const km = hasCoords && me ? distanceKm(me.lat, me.lng, cLat as number, cLng as number) : null;
  const html = useMemo(
    () => (hasCoords ? buildJobHtml({ lat: cLat as number, lng: cLng as number }, me) : ""),
    [me, req.id]
  );

  return (
    <View style={{ flex: 1, paddingTop: 60, backgroundColor: bg }}>
      <TouchableOpacity onPress={onBack} style={{ marginHorizontal: 16 }}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>

      <View style={{ backgroundColor: card, margin: 16, padding: 16, borderRadius: 12 }}>
        <Text style={{ color: text, fontWeight: "bold", fontSize: 18 }}>{req.customer_name ?? "Customer"}</Text>
        <Text style={{ color: text, marginTop: 4 }}>{req.message ?? "No description"}</Text>
        <Text style={{ color: subtext, marginTop: 6 }}>
          {km != null ? `About ${km.toFixed(1)} km from you (straight line). ` : ""}
          Location shared by the customer when they sent the request.
        </Text>
        {hasCoords ? (
          <TouchableOpacity
            onPress={() => openDirections(cLat as number, cLng as number)}
            style={{ backgroundColor: "#0a7cff", padding: 14, borderRadius: 12, alignItems: "center", marginTop: 12 }}
          >
            <Text style={{ color: "#ffffff", fontWeight: "bold", fontSize: 16 }}>🧭 Start navigation</Text>
          </TouchableOpacity>
        ) : (
          <Text style={{ color: "#ff9f0a", marginTop: 10, fontWeight: "bold" }}>
            The customer's location is not available. Please ask them in the chat.
          </Text>
        )}
      </View>

      {hasCoords ? (
        <LeafletMap html={html} />
      ) : null}
    </View>
  );
}

// ---------- Pro home ----------

function ProHome({ name, userId }: { name: string; userId: string }) {
  const { bg, text, subtext, card } = useTheme();
  const [listing, setListing] = useState<DbPro | null>(null);
  const [loading, setLoading] = useState(true);
  const [trade, setTrade] = useState("Plumber");
  const [specialty, setSpecialty] = useState("");
  const [saving, setSaving] = useState(false);
  const [requests, setRequests] = useState<Req[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [verif, setVerif] = useState<Verification | null>(null);
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [chat, setChat] = useState<ChatTarget | null>(null);
  const [jobMap, setJobMap] = useState<Req | null>(null);
  const [proTab, setProTab] = useState<"requests" | "tasks" | "profile">("requests");
  const [showAlerts, setShowAlerts] = useState(false);
  const { alerts, unread, banner, dismissBanner, reload: reloadAlerts } = useAlerts(userId);

  async function loadRequests(proId: string, silent = false) {
    if (!silent) setRefreshing(true);
    const { data, error } = await supabase
      .from("requests")
      .select("*")
      .eq("pro_id", proId)
      .order("created_at", { ascending: false });
    if (error) {
      if (!silent) Alert.alert("Could not load requests", error.message);
    } else {
      setRequests(data ?? []);
    }
    if (!silent) setRefreshing(false);
  }

  async function loadPortfolio(proId: string) {
    const { data } = await supabase
      .from("portfolio")
      .select("id, image_url, caption")
      .eq("pro_id", proId)
      .order("created_at", { ascending: false });
    setPortfolio((data ?? []) as PortfolioItem[]);
  }

  useEffect(() => {
    (async () => {
      const [pro, v] = await Promise.all([
        supabase.from("pros").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("pro_verifications").select("*").eq("user_id", userId).maybeSingle(),
      ]);
      setVerif((v.data as Verification) ?? null);
      if (pro.data) {
        setListing(mapPro(pro.data));
        await Promise.all([loadRequests(pro.data.id), loadPortfolio(pro.data.id)]);
      }
      setLoading(false);
    })();
  }, [userId]);

  // Keep the request list fresh so new, cancelled and updated requests show up
  useEffect(() => {
    if (!listing) return;
    const timer = setInterval(() => loadRequests(listing.id, true), 10000);
    return () => clearInterval(timer);
  }, [listing?.id]);

  // Let the owner see their own verification photos (private, short-lived links)
  useEffect(() => {
    if (!verif) {
      setProofUrls({});
      return;
    }
    const entries: [string, string | null][] = [
      ["nrcFront", verif.nrc_front_path],
      ["nrcBack", verif.nrc_back_path],
      ["selfieFront", verif.selfie_front_path],
      ["selfieLeft", verif.selfie_left_path],
      ["selfieRight", verif.selfie_right_path],
    ];
    (async () => {
      const out: Record<string, string> = {};
      await Promise.all(
        entries.map(async ([key, path]) => {
          if (!path) return;
          const { data } = await supabase.storage.from("nrc").createSignedUrl(path, 3600);
          if (data?.signedUrl) out[key] = data.signedUrl;
        })
      );
      setProofUrls(out);
    })();
  }, [verif?.nrc_front_path, verif?.selfie_front_path, verif?.selfie_left_path, verif?.selfie_right_path]);

  // While a trip is active, share this phone's location every few seconds
  const activeId = requests.find((r) => r.status === "on_the_way")?.id;
  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted" || cancelled) return;
      const watcher = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
        async (pos) => {
          await supabase
            .from("requests")
            .update({
              pro_lat: pos.coords.latitude,
              pro_lng: pos.coords.longitude,
              pro_updated_at: new Date().toISOString(),
            })
            .eq("id", activeId);
        }
      );
      if (cancelled) watcher.remove();
      else sub = watcher;
    })();
    return () => {
      cancelled = true;
      if (sub) sub.remove();
    };
  }, [activeId]);

  // Waiting requests come first, then active jobs, then the rest
  const rank = (s: string) => (s === "pending" ? 0 : s === "on_the_way" ? 1 : s === "accepted" ? 2 : s === "arrived" ? 3 : 4);
  const sortedRequests = [...requests].sort(
    (a, b) => rank(a.status) - rank(b.status) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const pendingReqs = sortedRequests.filter((r) => r.status === "pending");

  function openAlert(a: AlertRow) {
    dismissBanner();
    setShowAlerts(false);
    if (a.kind === "new_task" || a.kind === "offer_declined") {
      setProTab("tasks");
    } else {
      setProTab("requests");
      if (listing) loadRequests(listing.id, true);
    }
  }

  async function createListing() {
    if (trade === "Other" && !specialty.trim()) {
      Alert.alert("Tell us what you do", "Please type what kind of work you do, for example 'DJ' or 'Welder'.");
      return;
    }
    setSaving(true);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      setSaving(false);
      Alert.alert("Location needed", "Please allow location so customers can find you on the map.");
      return;
    }
    const pos = await Location.getCurrentPositionAsync({});
    const { data, error } = await supabase
      .from("pros")
      .insert({
        user_id: userId,
        name,
        trade,
        specialty: trade === "Other" ? specialty.trim() : null,
        rating: null,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      })
      .select()
      .single();
    setSaving(false);
    if (error) {
      Alert.alert("Could not create listing", error.message);
      return;
    }
    setListing(mapPro(data));
  }

  async function changeRadius(km: number) {
    if (!listing || listing.service_radius_km === km) return;
    const { error } = await supabase.from("pros").update({ service_radius_km: km }).eq("id", listing.id);
    if (error) {
      Alert.alert("Could not change service area", error.message);
      return;
    }
    setListing({ ...listing, service_radius_km: km });
  }

  async function changeAvatar() {
    if (!listing) return;
    try {
      const uri = await pickImage("square");
      if (!uri) return;
      const url = await uploadImage("avatars", `${userId}/avatar.jpg`, uri);
      const { error } = await supabase.from("pros").update({ avatar_url: url }).eq("id", listing.id);
      if (error) throw error;
      setListing({ ...listing, avatar_url: url });
    } catch (e: any) {
      Alert.alert("Could not update photo", e.message ?? "Something went wrong");
    }
  }

  async function addJobPhoto() {
    if (!listing) return;
    try {
      const uri = await pickImage("wide");
      if (!uri) return;
      setUploading(true);
      const url = await uploadImage("portfolio", `${userId}/${Date.now()}.jpg`, uri);
      const { error } = await supabase
        .from("portfolio")
        .insert({ pro_id: listing.id, image_url: url, caption: caption.trim() || null });
      if (error) throw error;
      setCaption("");
      await loadPortfolio(listing.id);
    } catch (e: any) {
      Alert.alert("Could not add photo", e.message ?? "Something went wrong");
    } finally {
      setUploading(false);
    }
  }

  function removeJobPhoto(item: PortfolioItem) {
    Alert.alert("Remove this photo?", item.caption ?? "", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("portfolio").delete().eq("id", item.id);
          if (error) Alert.alert("Could not remove", error.message);
          else setPortfolio((prev) => prev.filter((p) => p.id !== item.id));
        },
      },
    ]);
  }

  async function answer(id: string, status: "accepted" | "declined" | "on_the_way" | "arrived" | "completed") {
    if (status === "on_the_way" && activeId && activeId !== id) {
      Alert.alert("Finish your current trip first", "Tap 'I've arrived' on your active job before starting another.");
      return;
    }
    const { error } = await supabase.from("requests").update({ status }).eq("id", id);
    if (error) {
      Alert.alert("Could not update request", error.message);
      if (listing) loadRequests(listing.id, true);
      return;
    }
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));

    if (status === "on_the_way") {
      const r = requests.find((x) => x.id === id);
      if (r && r.customer_lat != null && r.customer_lng != null) {
        const lat = r.customer_lat;
        const lng = r.customer_lng;
        Alert.alert("Start navigation?", "Open directions to the customer's location now?", [
          { text: "Not now", style: "cancel" },
          { text: "Open directions", onPress: () => openDirections(lat, lng) },
        ]);
      }
    }
  }

  const header = (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={{ fontSize: 28, fontWeight: "bold", color: text }}>TaskMate</Text>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <AlertBell unread={unread} onPress={() => setShowAlerts(true)} />
        <TouchableOpacity
          onPress={() => supabase.auth.signOut()}
          style={{ backgroundColor: card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}
        >
          <Text style={{ color: text }}>Log out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const proofImage = (key: string, last?: boolean) =>
    proofUrls[key] ? (
      <Image
        source={{ uri: proofUrls[key] }}
        style={{ flex: 1, height: 80, borderRadius: 8, marginRight: last ? 0 : 6, backgroundColor: card }}
      />
    ) : (
      <View style={{ flex: 1, height: 80, marginRight: last ? 0 : 6 }} />
    );

  if (showAlerts) {
    return (
      <AlertsScreen
        alerts={alerts}
        onBack={() => setShowAlerts(false)}
        onOpen={openAlert}
        onChanged={reloadAlerts}
      />
    );
  }

  if (chat) {
    return <ChatScreen target={chat} userId={userId} onBack={() => setChat(null)} />;
  }

  if (jobMap) {
    return <JobMapScreen req={jobMap} onBack={() => setJobMap(null)} />;
  }

  if (loading) {
    return (
      <View style={{ flex: 1, paddingTop: 60, paddingHorizontal: 16, backgroundColor: bg }}>
        {header}
        <Text style={{ color: subtext, textAlign: "center", marginTop: 40 }}>Loading...</Text>
      </View>
    );
  }

  if (!listing) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: bg }}
        contentContainerStyle={{ paddingTop: 60, paddingHorizontal: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {header}
        <Text style={{ color: subtext, marginBottom: 8 }}>Welcome, {name}</Text>

        {!isComplete(verif) ? (
          <VerificationUpload userId={userId} existing={verif} onDone={setVerif} />
        ) : (
          <>
            <View style={{ backgroundColor: card, padding: 14, borderRadius: 12, marginTop: 12 }}>
              <Text style={{ color: "#30d158", fontWeight: "bold" }}>✅ Verification photos submitted</Text>
              <Text style={{ color: subtext, marginTop: 4 }}>
                The TaskMate admin will review them. You can set up your listing now.
              </Text>
            </View>

            <Text style={{ color: text, fontSize: 18, fontWeight: "bold", marginTop: 24, marginBottom: 6 }}>
              Set up your listing
            </Text>
            <Text style={{ color: subtext, marginBottom: 14 }}>
              Choose your trade. Your current location will be used so customers can find you on the map. Your service area starts at 5 km and you can change it later.
            </Text>

            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {CATEGORIES.slice(1).map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setTrade(c)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 20,
                    marginRight: 8,
                    marginBottom: 8,
                    backgroundColor: trade === c ? "#0a7cff" : card,
                  }}
                >
                  <Text style={{ color: trade === c ? "#ffffff" : text }}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {trade === "Other" && (
              <TextInput
                value={specialty}
                onChangeText={setSpecialty}
                placeholder="What do you do? e.g. DJ, Welder, Event decorator"
                placeholderTextColor={subtext}
                maxLength={40}
                style={{ backgroundColor: card, color: text, padding: 12, borderRadius: 12, marginTop: 4 }}
              />
            )}

            <TouchableOpacity
              onPress={createListing}
              disabled={saving}
              style={{
                backgroundColor: saving ? "#6aa9f5" : "#0a7cff",
                padding: 16,
                borderRadius: 12,
                marginTop: 16,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>
                {saving ? "Creating..." : "Create my listing"}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    );
  }

  const tabLabel = (t: "requests" | "tasks" | "profile") =>
    t === "requests"
      ? pendingReqs.length > 0
        ? `Requests (${pendingReqs.length})`
        : "Requests"
      : t === "tasks"
      ? "Tasks"
      : "Profile";

  return (
    <View style={{ flex: 1, paddingTop: 60, backgroundColor: bg }}>
      {banner ? <AlertBanner alert={banner} onPress={() => openAlert(banner)} /> : null}

      <View style={{ paddingHorizontal: 16 }}>{header}</View>

      <PendingBar
        requests={pendingReqs}
        onPress={() => {
          setProTab("requests");
        }}
      />

      <View style={{ flexDirection: "row", marginHorizontal: 16, marginTop: 10, marginBottom: 10 }}>
        {(["requests", "tasks", "profile"] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setProTab(t)}
            style={{
              flex: 1,
              padding: 10,
              alignItems: "center",
              borderRadius: 10,
              marginRight: t === "profile" ? 0 : 8,
              backgroundColor: proTab === t ? "#0a7cff" : card,
            }}
          >
            <Text style={{ color: proTab === t ? "#ffffff" : text, fontWeight: "bold" }}>{tabLabel(t)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {proTab === "tasks" ? (
        <ProTasks listing={listing} />
      ) : proTab === "profile" ? (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={{
              backgroundColor: card,
              padding: 16,
              borderRadius: 12,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <TouchableOpacity onPress={changeAvatar}>
              <Avatar url={listing.avatar_url} name={listing.name} size={64} />
            </TouchableOpacity>
            <View style={{ marginLeft: 14, flex: 1 }}>
              <Text style={{ color: text, fontSize: 18, fontWeight: "bold" }}>
                {listing.name}
                {listing.verified ? " ✅" : ""}
              </Text>
              <Text style={{ color: subtext }}>
                {tradeLabel(listing)} · {ratingText(listing.rating, listing.review_count)}
              </Text>
              {listing.job_rating ? <Text style={{ color: subtext }}>🔧 Job quality {listing.job_rating}</Text> : null}
              <Text style={{ color: "#0a7cff", marginTop: 4 }}>Tap photo to change</Text>
            </View>
          </View>

          <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginTop: 12 }}>
            <Text style={{ color: text, fontWeight: "bold", fontSize: 16 }}>Service area</Text>
            <Text style={{ color: subtext, marginTop: 2, marginBottom: 10 }}>
              Customers farther than this will not see you, and you will only get tasks and alerts inside it.
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {RADIUS_OPTIONS.map((km) => (
                <TouchableOpacity
                  key={km}
                  onPress={() => changeRadius(km)}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 20,
                    marginRight: 8,
                    backgroundColor: listing.service_radius_km === km ? "#0a7cff" : bg === DARK_BG ? DARK_RAISED : "#e5e5ea",
                  }}
                >
                  <Text style={{ color: listing.service_radius_km === km ? "#ffffff" : text }}>{km} km</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {!isComplete(verif) ? (
            <VerificationUpload userId={userId} existing={verif} onDone={setVerif} />
          ) : (
            <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginTop: 12 }}>
              <Text style={{ color: text, fontWeight: "bold", fontSize: 16 }}>Verification</Text>
              <Text
                style={{
                  color: listing.verified ? "#30d158" : verif?.status === "rejected" ? "#ff453a" : "#ff9f0a",
                  marginTop: 4,
                }}
              >
                {listing.verified
                  ? "Fully verified ✅"
                  : verif?.status === "rejected"
                  ? "Rejected. Please contact TaskMate support."
                  : "Under review by the TaskMate admin"}
              </Text>
              <View style={{ flexDirection: "row", marginTop: 10 }}>
                {proofImage("nrcFront")}
                {proofImage("nrcBack", true)}
              </View>
              <View style={{ flexDirection: "row", marginTop: 6 }}>
                {proofImage("selfieFront")}
                {proofImage("selfieLeft")}
                {proofImage("selfieRight", true)}
              </View>
              <Text style={{ color: subtext, marginTop: 8 }}>
                Only you and the TaskMate admin can see these photos.
              </Text>
            </View>
          )}

          <Text style={{ color: text, fontSize: 18, fontWeight: "bold", marginTop: 20 }}>My work</Text>
          <Text style={{ color: subtext, marginBottom: 10 }}>
            Show customers jobs you have finished. Press and hold a photo to remove it.
          </Text>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            placeholder="Caption (optional), e.g. Fixed a kitchen sink"
            placeholderTextColor={subtext}
            style={{ backgroundColor: card, color: text, padding: 12, borderRadius: 12 }}
          />
          <TouchableOpacity
            onPress={addJobPhoto}
            disabled={uploading}
            style={{
              backgroundColor: uploading ? "#6aa9f5" : "#0a7cff",
              padding: 12,
              borderRadius: 10,
              alignItems: "center",
              marginTop: 10,
            }}
          >
            <Text style={{ color: "#ffffff", fontWeight: "bold" }}>
              {uploading ? "Uploading..." : "+ Add a job photo"}
            </Text>
          </TouchableOpacity>

          {portfolio.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
              {portfolio.map((p) => (
                <TouchableOpacity key={p.id} onLongPress={() => removeJobPhoto(p)} style={{ marginRight: 10, width: 160 }}>
                  <Image source={{ uri: p.image_url }} style={{ width: 160, height: 120, borderRadius: 10, backgroundColor: card }} />
                  {p.caption ? (
                    <Text style={{ color: subtext, marginTop: 4 }} numberOfLines={2}>
                      {p.caption}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </ScrollView>
      ) : (
        <FlatList
          data={sortedRequests}
          keyExtractor={(r) => r.id}
          refreshing={refreshing}
          onRefresh={() => {
            loadRequests(listing.id);
            loadPortfolio(listing.id);
          }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          ListHeaderComponent={
            <Text style={{ color: subtext, marginBottom: 10 }}>
              Waiting requests are shown first. Pull down to refresh. Keep this app open while you are on the way.
            </Text>
          }
          ListEmptyComponent={
            <Text style={{ color: subtext, textAlign: "center", marginTop: 30 }}>No requests yet</Text>
          }
          renderItem={({ item }) => {
            const km =
              item.customer_lat != null && item.customer_lng != null
                ? distanceKm(listing.lat, listing.lng, item.customer_lat, item.customer_lng).toFixed(1)
                : null;
            const info = statusInfo(item.status);
            const waiting = item.status === "pending";
            const active = item.status === "accepted" || item.status === "on_the_way" || item.status === "arrived";
            return (
              <View
                style={{
                  backgroundColor: card,
                  padding: 16,
                  borderRadius: 12,
                  marginBottom: 12,
                  borderWidth: waiting ? 2 : 0,
                  borderColor: "#ff9f0a",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Avatar url={item.customer_avatar_url} name={item.customer_name} size={40} />
                  <Text style={{ color: text, fontWeight: "bold", fontSize: 16, marginLeft: 10, flex: 1 }}>
                    {item.customer_name || "Customer"}
                  </Text>
                  <Text style={{ color: info.color, fontWeight: "bold" }}>{info.label}</Text>
                </View>
                <Text style={{ color: text, marginTop: 8 }}>{item.message || "No description"}</Text>
                <Text style={{ color: subtext, marginTop: 8 }}>
                  {item.agreed_price != null ? `Agreed price: K${Number(item.agreed_price)} · ` : ""}
                  {km ? `${km} km from your listing · ` : ""}
                  {new Date(item.created_at).toLocaleString()}
                </Text>

                {waiting && (
                  <View style={{ flexDirection: "row", marginTop: 12 }}>
                    <TouchableOpacity
                      onPress={() => answer(item.id, "accepted")}
                      style={{ flex: 1, backgroundColor: "#30d158", padding: 12, borderRadius: 10, alignItems: "center", marginRight: 8 }}
                    >
                      <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => answer(item.id, "declined")}
                      style={{ flex: 1, backgroundColor: "#ff453a", padding: 12, borderRadius: 10, alignItems: "center" }}
                    >
                      <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {item.status === "accepted" && (
                  <TouchableOpacity
                    onPress={() => answer(item.id, "on_the_way")}
                    style={{ backgroundColor: "#0a7cff", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 12 }}
                  >
                    <Text style={{ color: "#ffffff", fontWeight: "bold" }}>I'm on my way</Text>
                  </TouchableOpacity>
                )}

                {item.status === "on_the_way" && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={{ color: subtext, marginBottom: 8 }}>Sharing your live location with this customer</Text>
                    <TouchableOpacity
                      onPress={() => answer(item.id, "arrived")}
                      style={{ backgroundColor: "#30d158", padding: 12, borderRadius: 10, alignItems: "center" }}
                    >
                      <Text style={{ color: "#ffffff", fontWeight: "bold" }}>I've arrived</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {item.status === "arrived" && (
                  <TouchableOpacity
                    onPress={() => answer(item.id, "completed")}
                    style={{ backgroundColor: "#30d158", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 12 }}
                  >
                    <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Mark job as done</Text>
                  </TouchableOpacity>
                )}

                {active && (
                  <TouchableOpacity
                    onPress={() => setJobMap(item)}
                    style={{ backgroundColor: card === DARK_CARD ? DARK_RAISED : "#e5e5ea", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 8 }}
                  >
                    <Text style={{ color: text, fontWeight: "bold" }}>📍 Location & directions</Text>
                  </TouchableOpacity>
                )}

                {CHAT_VISIBLE.includes(item.status) && (
                  <TouchableOpacity
                    onPress={() => setChat({ requestId: item.id, title: item.customer_name || "Customer" })}
                    style={{ backgroundColor: card === DARK_CARD ? DARK_RAISED : "#e5e5ea", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 8 }}
                  >
                    <Text style={{ color: text, fontWeight: "bold" }}>
                      {item.status === "completed" ? "💬 View chat history" : "💬 Chat"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

// ---------- Customer: tracking, reviews, requests ----------

function TrackScreen({ requestId, onBack }: { requestId: string; onBack: () => void }) {
  const { bg, text, subtext, card } = useTheme();
  const mapRef = useRef<MapHandle>(null);
  const [row, setRow] = useState<TrackRow | null>(null);
  const [error, setError] = useState("");
  const [html, setHtml] = useState("");

  async function load() {
    const { data, error: err } = await supabase
      .from("requests")
      .select("status, customer_lat, customer_lng, pro_lat, pro_lng, pros(name, trade, specialty, avatar_url)")
      .eq("id", requestId)
      .single();
    if (err) {
      setError(err.message);
      return;
    }
    setError("");
    setRow(data as unknown as TrackRow);
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [requestId]);

  useEffect(() => {
    if (!row) return;
    if (!html) {
      setHtml(
        buildTrackHtml(
          row.customer_lat != null && row.customer_lng != null ? { lat: row.customer_lat, lng: row.customer_lng } : null,
          row.pro_lat != null && row.pro_lng != null ? { lat: row.pro_lat, lng: row.pro_lng } : null
        )
      );
    } else if (row.pro_lat != null && row.pro_lng != null) {
      mapRef.current?.updatePro(row.pro_lat, row.pro_lng);
    }
  }, [row]);

  const pro = row ? (Array.isArray(row.pros) ? row.pros[0] : row.pros) : null;

  let line = "Loading...";
  if (row) {
    if (row.status === "arrived") {
      line = "Your pro has arrived 📍";
    } else if (row.status === "completed") {
      line = "This job is complete ✅";
    } else if (row.status === "cancelled") {
      line = "This request was cancelled";
    } else if (row.status === "on_the_way") {
      if (row.pro_lat != null && row.pro_lng != null && row.customer_lat != null && row.customer_lng != null) {
        const km = distanceKm(row.pro_lat, row.pro_lng, row.customer_lat, row.customer_lng);
        const mins = Math.max(1, Math.round((km / 30) * 60));
        line = `${km.toFixed(1)} km away · about ${mins} min`;
      } else {
        line = "Waiting for the pro's location...";
      }
    } else if (row.status === "accepted") {
      line = "Accepted. Waiting for the pro to start the trip.";
    } else {
      line = statusInfo(row.status).label;
    }
  }

  return (
    <View style={{ flex: 1, paddingTop: 60, backgroundColor: bg }}>
      <TouchableOpacity onPress={onBack} style={{ marginHorizontal: 16 }}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>

      <View style={{ backgroundColor: card, margin: 16, padding: 16, borderRadius: 12, flexDirection: "row", alignItems: "center" }}>
        <Avatar url={pro?.avatar_url} name={pro?.name} size={52} />
        <View style={{ marginLeft: 12, flex: 1 }}>
          <Text style={{ color: text, fontWeight: "bold", fontSize: 18 }}>{pro?.name ?? "Your pro"}</Text>
          {pro?.trade ? <Text style={{ color: subtext }}>{tradeLabel(pro)}</Text> : null}
          <Text style={{ color: text, marginTop: 6 }}>{line}</Text>
        </View>
      </View>

      {error ? (
        <Text style={{ color: "#ff453a", textAlign: "center", marginHorizontal: 16 }}>Could not load: {error}</Text>
      ) : html ? (
        <LeafletMap ref={mapRef} html={html} />
      ) : (
        <Text style={{ color: subtext, textAlign: "center", marginTop: 40 }}>Loading map...</Text>
      )}
    </View>
  );
}

function StarRow({ label, hint, value, onChange }: { label: string; hint: string; value: number; onChange: (n: number) => void }) {
  const { text, subtext } = useTheme();
  return (
    <View style={{ marginTop: 22 }}>
      <Text style={{ color: text, fontWeight: "bold", fontSize: 16 }}>{label}</Text>
      <Text style={{ color: subtext, marginTop: 2 }}>{hint}</Text>
      <View style={{ flexDirection: "row", marginTop: 8 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity key={n} onPress={() => onChange(n)} style={{ marginRight: 8 }}>
            <Text style={{ fontSize: 38, color: n <= value ? "#ffcc00" : subtext }}>{n <= value ? "★" : "☆"}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function ReviewScreen({
  target,
  customerName,
  onBack,
}: {
  target: ReviewTarget;
  customerName: string;
  onBack: () => void;
}) {
  const { bg, text, subtext, card } = useTheme();
  const [proStars, setProStars] = useState(0);
  const [jobStars, setJobStars] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (proStars === 0 || jobStars === 0) {
      Alert.alert("Two ratings needed", "Please rate both the pro and the job.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("reviews").insert({
      request_id: target.requestId,
      pro_id: target.proId,
      customer_name: customerName,
      rating: proStars,
      job_rating: jobStars,
      comment: comment.trim() || null,
    });
    setBusy(false);
    if (error) {
      Alert.alert("Could not save review", error.message);
      return;
    }
    Alert.alert("Thank you!", "Your review has been saved.");
    onBack();
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={{ paddingTop: 60, paddingHorizontal: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={onBack}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>

      <Text style={{ fontSize: 26, fontWeight: "bold", color: text, marginTop: 24 }}>Review {target.proName}</Text>

      <StarRow label="Rate the pro" hint="Punctuality, communication and behaviour" value={proStars} onChange={setProStars} />
      <StarRow label="Rate the job" hint="Quality of the finished work" value={jobStars} onChange={setJobStars} />

      <TextInput
        value={comment}
        onChangeText={setComment}
        placeholder="Write a short review (optional)"
        placeholderTextColor={subtext}
        multiline
        style={{
          backgroundColor: card,
          color: text,
          padding: 12,
          borderRadius: 12,
          minHeight: 100,
          textAlignVertical: "top",
          marginTop: 24,
        }}
      />

      <TouchableOpacity
        onPress={submit}
        disabled={busy}
        style={{
          backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
          padding: 16,
          borderRadius: 12,
          marginTop: 24,
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>
          {busy ? "Saving..." : "Submit review"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function MyRequests({
  onTrack,
  onReview,
  onChat,
}: {
  onTrack: (id: string) => void;
  onReview: (t: ReviewTarget) => void;
  onChat: (t: ChatTarget) => void;
}) {
  const { text, subtext, card } = useTheme();
  const [items, setItems] = useState<MyReq[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function load(showSpinner: boolean) {
    if (showSpinner) setRefreshing(true);
    const { data, error: err } = await supabase
      .from("requests")
      .select("id, pro_id, message, agreed_price, status, created_at, pros(name, trade, specialty, avatar_url), reviews(id)")
      .order("created_at", { ascending: false });
    if (err) {
      setError(err.message);
    } else {
      setError("");
      setItems((data ?? []) as unknown as MyReq[]);
    }
    if (showSpinner) setRefreshing(false);
  }

  useEffect(() => {
    load(false);
    const timer = setInterval(() => load(false), 10000);
    return () => clearInterval(timer);
  }, []);

  function cancelRequest(id: string, proName: string) {
    Alert.alert("Cancel this request?", `${proName} will be told that you cancelled.`, [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel request",
        style: "destructive",
        onPress: async () => {
          const { error: err } = await supabase.rpc("cancel_request", { rid: id });
          if (err) Alert.alert("Could not cancel", err.message);
          load(false);
        },
      },
    ]);
  }

  if (error) {
    return (
      <Text style={{ color: "#ff453a", textAlign: "center", marginTop: 40, marginHorizontal: 16 }}>
        Could not load requests: {error}
      </Text>
    );
  }
  if (!items) {
    return <Text style={{ color: subtext, textAlign: "center", marginTop: 40 }}>Loading...</Text>;
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(r) => r.id}
      refreshing={refreshing}
      onRefresh={() => load(true)}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 }}
      ListEmptyComponent={
        <Text style={{ color: subtext, textAlign: "center", marginTop: 40 }}>
          You have not sent any requests yet.
        </Text>
      }
      renderItem={({ item }) => {
        const pro = Array.isArray(item.pros) ? item.pros[0] : item.pros;
        const info = statusInfo(item.status);
        const canTrack = item.status === "on_the_way" || item.status === "arrived";
        const canReview = item.status === "arrived" || item.status === "completed";
        const reviewed = Array.isArray(item.reviews) ? item.reviews.length > 0 : !!item.reviews;
        return (
          <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginBottom: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Avatar url={pro?.avatar_url} name={pro?.name} size={44} />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={{ color: text, fontWeight: "bold", fontSize: 16 }}>{pro?.name ?? "Pro"}</Text>
                {pro?.trade ? <Text style={{ color: subtext }}>{tradeLabel(pro)}</Text> : null}
              </View>
              <Text style={{ color: info.color, fontWeight: "bold" }}>{info.label}</Text>
            </View>
            <Text style={{ color: text, marginTop: 8 }}>{item.message || "No description"}</Text>
            <Text style={{ color: subtext, marginTop: 8 }}>
              {item.agreed_price != null ? `Agreed price: K${Number(item.agreed_price)} · ` : ""}
              {new Date(item.created_at).toLocaleString()}
            </Text>

            {canTrack && (
              <TouchableOpacity
                onPress={() => onTrack(item.id)}
                style={{ backgroundColor: "#0a7cff", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 12 }}
              >
                <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Track on map</Text>
              </TouchableOpacity>
            )}

            {CHAT_VISIBLE.includes(item.status) && (
              <TouchableOpacity
                onPress={() => onChat({ requestId: item.id, title: pro?.name ?? "Pro" })}
                style={{ backgroundColor: card === DARK_CARD ? DARK_RAISED : "#e5e5ea", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 8 }}
              >
                <Text style={{ color: text, fontWeight: "bold" }}>
                  {item.status === "completed" ? "💬 View chat history" : "💬 Chat"}
                </Text>
              </TouchableOpacity>
            )}

            {canReview && !reviewed && (
              <TouchableOpacity
                onPress={() => onReview({ requestId: item.id, proId: item.pro_id, proName: pro?.name ?? "this pro" })}
                style={{ backgroundColor: "#ffcc00", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 8 }}
              >
                <Text style={{ color: "#000000", fontWeight: "bold" }}>⭐ Rate the pro and the job</Text>
              </TouchableOpacity>
            )}

            {canReview && reviewed && (
              <Text style={{ color: subtext, marginTop: 10 }}>Thanks for your review ⭐</Text>
            )}

            {CANCELLABLE.includes(item.status) && (
              <TouchableOpacity
                onPress={() => cancelRequest(item.id, pro?.name ?? "The pro")}
                style={{ borderWidth: 1, borderColor: "#ff453a", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 8 }}
              >
                <Text style={{ color: "#ff453a", fontWeight: "bold" }}>Cancel request</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      }}
    />
  );
}

// ---------- Customer home ----------

function CustomerHome({
  name,
  userId,
  avatarUrl,
  onAvatarChange,
}: {
  name: string;
  userId: string;
  avatarUrl: string | null;
  onAvatarChange: (url: string) => void;
}) {
  const { bg, text, subtext, card } = useTheme();

  const [tab, setTab] = useState<"find" | "tasks" | "requests">("find");
  const [tracking, setTracking] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<ReviewTarget | null>(null);
  const [chatting, setChatting] = useState<ChatTarget | null>(null);
  const [broadcasting, setBroadcasting] = useState<string | null>(null);
  const [showAlerts, setShowAlerts] = useState(false);
  const [category, setCategory] = useState("All");
  const [maxKm, setMaxKm] = useState(5);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Pro | null>(null);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [view, setView] = useState<"list" | "map">("list");
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [status, setStatus] = useState("Finding your location...");
  const [dbPros, setDbPros] = useState<DbPro[] | null>(null);
  const [dbError, setDbError] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const { alerts, unread, banner, dismissBanner, reload: reloadAlerts } = useAlerts(userId);

  useEffect(() => {
    (async () => {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== "granted") {
        setStatus("Location permission denied. Please allow it in your phone settings.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("pros").select("*");
      if (error) {
        setDbError(error.message);
      } else {
        setDbPros((data ?? []).map(mapPro));
      }
    })();
  }, []);

  useEffect(() => {
    if (!selected) {
      setReviews([]);
      setPortfolio([]);
      return;
    }
    (async () => {
      const [rev, port] = await Promise.all([
        supabase
          .from("reviews")
          .select("id, rating, job_rating, comment, customer_name, created_at")
          .eq("pro_id", selected.id)
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("portfolio")
          .select("id, image_url, caption")
          .eq("pro_id", selected.id)
          .order("created_at", { ascending: false }),
      ]);
      setReviews((rev.data ?? []) as ReviewRow[]);
      setPortfolio((port.data ?? []) as PortfolioItem[]);
    })();
  }, [selected?.id]);

  const pros: Pro[] =
    me && dbPros
      ? dbPros
          .map((p) => {
            const km = distanceKm(me.lat, me.lng, p.lat, p.lng);
            return { ...p, km, mins: Math.max(1, Math.round((km / 30) * 60)) };
          })
          .sort((a, b) => a.km - b.km)
      : [];

  // A pro shows up only if you are inside their service area and inside your chosen distance
  const results = pros.filter(
    (p) =>
      (category === "All" || p.trade === category) &&
      p.name.toLowerCase().includes(search.toLowerCase()) &&
      p.km <= Math.min(maxKm, p.service_radius_km)
  );

  const mapHtml = useMemo(() => (me ? buildMapHtml(me, results) : ""), [me, dbPros, category, search, maxKm]);

  function openAlert(a: AlertRow) {
    dismissBanner();
    setShowAlerts(false);
    setSelected(null);
    setTracking(null);
    setChatting(null);
    setReviewing(null);
    setTab(a.kind === "new_offer" ? "tasks" : "requests");
  }

  async function changeAvatar() {
    try {
      const uri = await pickImage("square");
      if (!uri) return;
      const url = await uploadImage("avatars", `${userId}/avatar.jpg`, uri);
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId);
      if (error) throw error;
      onAvatarChange(url);
    } catch (e: any) {
      Alert.alert("Could not update photo", e.message ?? "Something went wrong");
    }
  }

  async function sendRequest() {
    if (!selected) return;
    setSending(true);
    const { error } = await supabase.from("requests").insert({
      pro_id: selected.id,
      message: message.trim() || null,
      customer_name: name,
      customer_avatar_url: avatarUrl,
      customer_lat: me?.lat ?? null,
      customer_lng: me?.lng ?? null,
    });
    setSending(false);
    if (error) {
      Alert.alert("Could not send request", error.message);
      return;
    }
    Alert.alert("Request sent", `${selected.name} has been alerted and will reply soon.`);
    setMessage("");
    setSelected(null);
    setTab("requests");
  }

  if (showAlerts) {
    return (
      <AlertsScreen
        alerts={alerts}
        onBack={() => setShowAlerts(false)}
        onOpen={openAlert}
        onChanged={reloadAlerts}
      />
    );
  }

  if (chatting) {
    return <ChatScreen target={chatting} userId={userId} onBack={() => setChatting(null)} />;
  }

  if (tracking) {
    return <TrackScreen requestId={tracking} onBack={() => setTracking(null)} />;
  }

  if (reviewing) {
    return <ReviewScreen target={reviewing} customerName={name} onBack={() => setReviewing(null)} />;
  }

  if (broadcasting) {
    return (
      <BroadcastForm
        category={broadcasting}
        name={name}
        me={me}
        onCancel={() => setBroadcasting(null)}
        onDone={() => {
          setBroadcasting(null);
          setSelected(null);
          setTab("tasks");
        }}
      />
    );
  }

  if (selected) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: bg }}
        contentContainerStyle={{ paddingTop: 60, paddingHorizontal: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() => {
            setSelected(null);
            setMessage("");
          }}
        >
          <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 24 }}>
          <Avatar url={selected.avatar_url} name={selected.name} size={80} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={{ fontSize: 26, fontWeight: "bold", color: text }}>
              {selected.name}
              {selected.verified ? " ✅" : ""}
            </Text>
            <Text style={{ color: subtext, fontSize: 16 }}>
              {tradeLabel(selected)} · {ratingText(selected.rating, selected.review_count)}
            </Text>
            {selected.job_rating ? <Text style={{ color: subtext }}>🔧 Job quality {selected.job_rating}</Text> : null}
            {selected.verified ? <Text style={{ color: "#30d158" }}>Verified by TaskMate</Text> : null}
          </View>
        </View>

        <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginTop: 20 }}>
          <Text style={{ color: text }}>{selected.km.toFixed(1)} km away</Text>
          <Text style={{ color: text, marginTop: 4 }}>Arrives in about {selected.mins} min</Text>
          <Text style={{ color: subtext, marginTop: 4 }}>Serves customers within {selected.service_radius_km} km</Text>
        </View>

        <Text style={{ color: text, fontWeight: "bold", marginTop: 24, marginBottom: 8 }}>Describe the job</Text>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="e.g. My kitchen sink is leaking"
          placeholderTextColor={subtext}
          multiline
          style={{
            backgroundColor: card,
            color: text,
            padding: 12,
            borderRadius: 12,
            minHeight: 100,
            textAlignVertical: "top",
          }}
        />

        <TouchableOpacity
          onPress={sendRequest}
          disabled={sending}
          style={{
            backgroundColor: sending ? "#6aa9f5" : "#0a7cff",
            padding: 16,
            borderRadius: 12,
            marginTop: 24,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>
            {sending ? "Sending..." : `Request ${selected.trade === "Other" ? "this pro" : selected.trade}`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setBroadcasting(selected.trade)}
          style={{ backgroundColor: card, padding: 14, borderRadius: 12, marginTop: 10, alignItems: "center" }}
        >
          <Text style={{ color: "#0a7cff", fontWeight: "bold" }}>📣 Ask all {selected.trade} pros near me instead</Text>
        </TouchableOpacity>

        <Text style={{ color: text, fontSize: 18, fontWeight: "bold", marginTop: 32, marginBottom: 8 }}>Past work</Text>
        {portfolio.length === 0 ? (
          <Text style={{ color: subtext }}>No job photos yet</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {portfolio.map((p) => (
              <View key={p.id} style={{ marginRight: 10, width: 200 }}>
                <Image source={{ uri: p.image_url }} style={{ width: 200, height: 150, borderRadius: 10, backgroundColor: card }} />
                {p.caption ? (
                  <Text style={{ color: subtext, marginTop: 4 }} numberOfLines={2}>
                    {p.caption}
                  </Text>
                ) : null}
              </View>
            ))}
          </ScrollView>
        )}

        <Text style={{ color: text, fontSize: 18, fontWeight: "bold", marginTop: 32, marginBottom: 8 }}>Reviews</Text>
        {reviews.length === 0 ? (
          <Text style={{ color: subtext }}>No reviews yet</Text>
        ) : (
          reviews.map((r) => (
            <View key={r.id} style={{ backgroundColor: card, padding: 14, borderRadius: 12, marginBottom: 10 }}>
              <Text style={{ color: "#ffcc00", fontSize: 16 }}>
                Pro {"★".repeat(r.rating)}
                {"☆".repeat(5 - r.rating)}
              </Text>
              {r.job_rating ? (
                <Text style={{ color: "#ffcc00", fontSize: 16 }}>
                  Job {"★".repeat(r.job_rating)}
                  {"☆".repeat(5 - r.job_rating)}
                </Text>
              ) : null}
              {r.comment ? <Text style={{ color: text, marginTop: 6 }}>{r.comment}</Text> : null}
              <Text style={{ color: subtext, marginTop: 6 }}>
                {r.customer_name || "Customer"} · {new Date(r.created_at).toLocaleDateString()}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1, paddingTop: 60, backgroundColor: bg }}>
      {banner ? <AlertBanner alert={banner} onPress={() => openAlert(banner)} /> : null}

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginHorizontal: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity onPress={changeAvatar}>
            <Avatar url={avatarUrl} name={name} size={44} />
          </TouchableOpacity>
          <Text style={{ fontSize: 28, fontWeight: "bold", color: text, marginLeft: 12 }}>TaskMate</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <AlertBell unread={unread} onPress={() => setShowAlerts(true)} />
          <TouchableOpacity
            onPress={() => supabase.auth.signOut()}
            style={{ backgroundColor: card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}
          >
            <Text style={{ color: text }}>Log out</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Text style={{ color: subtext, marginLeft: 16, marginTop: 6, marginBottom: 12 }}>
        Hi {name}, here are pros near you (tap your photo to change it)
      </Text>

      <View style={{ flexDirection: "row", marginHorizontal: 16, marginBottom: 12 }}>
        {(["find", "tasks", "requests"] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={{
              flex: 1,
              padding: 10,
              alignItems: "center",
              borderRadius: 10,
              marginRight: t === "requests" ? 0 : 8,
              backgroundColor: tab === t ? "#0a7cff" : card,
            }}
          >
            <Text style={{ color: tab === t ? "#ffffff" : text, fontWeight: "bold" }}>
              {t === "find" ? "Find pros" : t === "tasks" ? "Tasks" : "My requests"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "requests" ? (
        <MyRequests onTrack={setTracking} onReview={setReviewing} onChat={setChatting} />
      ) : tab === "tasks" ? (
        <CustomerTasks name={name} me={me} onAccepted={() => setTab("requests")} />
      ) : (
        <>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name"
            placeholderTextColor={subtext}
            style={{ backgroundColor: card, color: text, marginHorizontal: 16, padding: 12, borderRadius: 12 }}
          />

          <View style={{ flexDirection: "row", marginHorizontal: 16, marginTop: 12, marginBottom: 10 }}>
            <PickerButton
              buttonLabel={category === "All" ? "Pros" : `Pros: ${category}`}
              title="Choose the type of pro"
              options={CATEGORIES.map((c) => ({ value: c, label: c === "All" ? "All pros" : c }))}
              value={category}
              onSelect={setCategory}
              active={category !== "All"}
              style={{ marginRight: 8 }}
            />
            <PickerButton
              buttonLabel={`Within ${maxKm} km`}
              title="How far should we look?"
              options={RADIUS_OPTIONS.map((km) => ({ value: String(km), label: `Within ${km} km` }))}
              value={String(maxKm)}
              onSelect={(v) => setMaxKm(Number(v))}
              active={false}
            />
          </View>

          {category !== "All" && (
            <TouchableOpacity
              onPress={() => setBroadcasting(category)}
              style={{
                backgroundColor: "#0a7cff",
                marginHorizontal: 16,
                marginBottom: 8,
                padding: 12,
                borderRadius: 12,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#ffffff", fontWeight: "bold" }}>📣 Ask all {category} pros near me</Text>
            </TouchableOpacity>
          )}

          <View style={{ flexDirection: "row", marginHorizontal: 16, marginBottom: 8 }}>
            {(["list", "map"] as const).map((v) => (
              <TouchableOpacity
                key={v}
                onPress={() => setView(v)}
                style={{
                  flex: 1,
                  padding: 10,
                  alignItems: "center",
                  borderRadius: 10,
                  marginRight: v === "list" ? 8 : 0,
                  backgroundColor: view === v ? "#0a7cff" : card,
                }}
              >
                <Text style={{ color: view === v ? "#ffffff" : text, fontWeight: "bold" }}>{v === "list" ? "List" : "Map"}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {!me ? (
            <Text style={{ color: subtext, textAlign: "center", marginTop: 40, marginHorizontal: 16 }}>{status}</Text>
          ) : dbError ? (
            <Text style={{ color: "#ff453a", textAlign: "center", marginTop: 40, marginHorizontal: 16 }}>
              Could not load pros: {dbError}
            </Text>
          ) : !dbPros ? (
            <Text style={{ color: subtext, textAlign: "center", marginTop: 40 }}>Loading pros...</Text>
          ) : view === "map" ? (
            <LeafletMap
              html={mapHtml}
              onMessage={(id) => {
                const pro = results.find((p) => p.id === id);
                if (pro) setSelected(pro);
              }}
            />
          ) : (
            <FlatList
              data={results}
              keyExtractor={(item) => item.id}
              ListEmptyComponent={
                <Text style={{ color: subtext, textAlign: "center", marginTop: 40, marginHorizontal: 24 }}>
                  No pros within {maxKm} km. Try a wider distance. Pros only appear when you are inside their service area.
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => setSelected(item)}
                  style={{
                    marginVertical: 8,
                    marginHorizontal: 16,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: card,
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  <Avatar url={item.avatar_url} name={item.name} size={56} />
                  <View style={{ marginLeft: 14, flex: 1 }}>
                    <Text style={{ fontSize: 18, fontWeight: "bold", color: text }}>
                      {item.name}
                      {item.verified ? " ✅" : ""}
                    </Text>
                    <Text style={{ color: subtext }}>
                      {tradeLabel(item)} · {ratingText(item.rating, item.review_count)}
                    </Text>
                    <Text style={{ color: text, marginTop: 4 }}>
                      {item.km.toFixed(1)} km away · about {item.mins} min
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
            />
          )}
        </>
      )}
    </View>
  );
}

// ---------- App ----------

function AppInner({ onAuthScreen }: { onAuthScreen: (value: boolean) => void }) {
  const { bg, subtext } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminMode, setAdminMode] = useState(true);
  // True while someone is resetting a forgotten password (after the emailed code is accepted)
  const [resetting, setResetting] = useState(false);
  // True after this person accepts the current Terms on this phone
  const [termsDone, setTermsDone] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      setIsAdmin(false);
      setAdminMode(true);
      setTermsDone(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, role, avatar_url, phone, suspended")
        .eq("id", session.user.id)
        .single();
      setProfile(data ?? { full_name: null, role: "customer", avatar_url: null, phone: null, suspended: false });
    })();
    supabase.rpc("is_admin").then(({ data }) => setIsAdmin(data === true));
  }, [session?.user.id]);

  // Tell the web page when the login screen is showing so it can use the full width
  useEffect(() => {
    onAuthScreen(!session);
  }, [session]);

  if (session && resetting) {
    return <NewPasswordScreen onDone={() => setResetting(false)} />;
  }

  if (!ready || (session && !profile)) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: bg }}>
        <Text style={{ color: subtext }}>Loading...</Text>
      </View>
    );
  }

  if (!session || !profile) return <AuthScreen onResetStart={setResetting} />;

  if (profile.suspended && !isAdmin) return <SuspendedScreen />;

  // Everyone must accept the current Terms & Privacy Policy (older accounts are asked once)
  const termsOk = termsDone || session.user.user_metadata?.terms_version === TERMS_VERSION;
  if (!termsOk) return <TermsGate onAccepted={() => setTermsDone(true)} />;

  if (isAdmin && adminMode) {
    return <AdminPanel supabase={supabase} onExit={() => setAdminMode(false)} />;
  }

  if (!profile.phone) {
    return <PhoneScreen userId={session.user.id} onSaved={(phone) => setProfile({ ...profile, phone })} />;
  }

  const name = profile.full_name || "there";
  const home =
    profile.role === "pro" ? (
      <ProHome name={name} userId={session.user.id} />
    ) : (
      <CustomerHome
        name={name}
        userId={session.user.id}
        avatarUrl={profile.avatar_url}
        onAvatarChange={(url) => setProfile({ ...profile, avatar_url: url })}
      />
    );

  if (!isAdmin) return home;

  return (
    <View style={{ flex: 1 }}>
      {home}
      <TouchableOpacity
        onPress={() => setAdminMode(true)}
        style={{
          position: "absolute",
          top: 28,
          left: 12,
          zIndex: 50,
          elevation: 50,
          backgroundColor: "#0a7cff",
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: 14,
        }}
      >
        <Text style={{ color: "#ffffff", fontWeight: "bold" }}>🛡 Admin</Text>
      </TouchableOpacity>
    </View>
  );
}

// On a computer browser, keep the app a phone-sized column in the middle of the screen
function WebShell({ children, full }: { children: ReactNode; full: boolean }) {
  const { bg } = useTheme();
  if (Platform.OS !== "web") return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: bg, alignItems: "center" }}>
      <View style={{ flex: 1, width: "100%", maxWidth: full ? undefined : 560 }}>{children}</View>
    </View>
  );
}

export default function App() {
  const [authScreen, setAuthScreen] = useState(true);
  return (
    <WebShell full={authScreen}>
      <AppInner onAuthScreen={setAuthScreen} />
    </WebShell>
  );
}
