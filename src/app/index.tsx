import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, FlatList, Image, ScrollView, Text, TextInput, TouchableOpacity, View, useColorScheme } from "react-native";
import { WebView } from "react-native-webview";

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

type DbPro = {
  id: string;
  name: string;
  trade: string;
  rating: number | null;
  job_rating: number | null;
  review_count: number;
  lat: number;
  lng: number;
  avatar_url: string | null;
};
type Pro = DbPro & { km: number; mins: number };
type Profile = { full_name: string | null; role: string; avatar_url: string | null };
type Req = {
  id: string;
  message: string | null;
  customer_name: string | null;
  customer_avatar_url: string | null;
  customer_lat: number | null;
  customer_lng: number | null;
  status: string;
  created_at: string;
};
type ProInfo = { name: string; trade: string; avatar_url?: string | null };
type MyReq = {
  id: string;
  pro_id: string;
  message: string | null;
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
];

function mapPro(p: any): DbPro {
  return {
    ...p,
    rating: p.rating == null ? null : Number(p.rating),
    job_rating: p.job_rating == null ? null : Number(p.job_rating),
    review_count: p.review_count ?? 0,
    avatar_url: p.avatar_url ?? null,
  };
}

function ratingText(r: number | null, count?: number) {
  if (!r) return "New";
  return count ? `⭐ ${r} (${count})` : `⭐ ${r}`;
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
    default:
      return { label: "Waiting for reply", color: "#ff9f0a" };
  }
}

function useTheme() {
  const isDark = useColorScheme() === "dark";
  return {
    isDark,
    bg: isDark ? "#000000" : "#ffffff",
    text: isDark ? "#ffffff" : "#000000",
    subtext: isDark ? "#bbbbbb" : "#555555",
    card: isDark ? "#1c1c1e" : "#f2f2f7",
  };
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function pickImage(square: boolean) {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: square ? [1, 1] : [4, 3],
    quality: 0.6,
  });
  if (result.canceled) return null;
  return result.assets[0].uri;
}

async function uploadImage(bucket: string, path: string, uri: string) {
  const res = await fetch(uri);
  const buf = await res.arrayBuffer();
  const { error } = await supabase.storage.from(bucket).upload(path, buf, {
    contentType: "image/jpeg",
    upsert: true,
  });
  if (error) throw error;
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

function buildMapHtml(me: { lat: number; lng: number }, pros: Pro[]) {
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"/>
<style>html, body, #map { height: 100%; margin: 0; }</style>
</head>
<body>
<div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
  var me = ${JSON.stringify(me)};
  var pros = ${JSON.stringify(pros)};
  var map = L.map('map').setView([me.lat, me.lng], 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  L.circleMarker([me.lat, me.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#0a7cff', fillOpacity: 1 })
    .addTo(map).bindPopup('You are here');
  function openPro(id) { window.ReactNativeWebView.postMessage(String(id)); }
  pros.forEach(function (p) {
    L.marker([p.lat, p.lng]).addTo(map).bindPopup(
      '<b>' + p.name + '</b><br>' + p.trade + ' · ' + p.km.toFixed(1) + ' km<br>' +
      '<button data-id="' + p.id + '" onclick="openPro(this.dataset.id)" style="margin-top:6px;padding:6px 10px">View profile</button>'
    );
  });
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
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"/>
<style>html, body, #map { height: 100%; margin: 0; }</style>
</head>
<body>
<div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
  var cust = ${JSON.stringify(cust)};
  var pro = ${JSON.stringify(pro)};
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
</script>
</body>
</html>`;
}

function AuthScreen() {
  const { bg, text, subtext, card } = useTheme();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [role, setRole] = useState<"customer" | "pro">("customer");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || !password) {
      Alert.alert("Missing details", "Please enter your email and password.");
      return;
    }
    if (mode === "signup" && !fullName.trim()) {
      Alert.alert("Missing details", "Please enter your full name.");
      return;
    }
    setBusy(true);
    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim(), role } },
      });
      if (error) Alert.alert("Sign up failed", error.message);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) Alert.alert("Login failed", error.message);
    }
    setBusy(false);
  }

  const inputStyle = { backgroundColor: card, color: text, padding: 14, borderRadius: 12, marginBottom: 12 };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={{ paddingTop: 90, paddingHorizontal: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={{ fontSize: 36, fontWeight: "bold", color: text }}>TaskMate</Text>
      <Text style={{ color: subtext, marginBottom: 28 }}>Find trusted pros near you</Text>

      <Text style={{ fontSize: 20, fontWeight: "bold", color: text, marginBottom: 14 }}>
        {mode === "login" ? "Log in" : "Create your account"}
      </Text>

      {mode === "signup" && (
        <>
          <View style={{ flexDirection: "row", marginBottom: 12 }}>
            {(["customer", "pro"] as const).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setRole(r)}
                style={{
                  flex: 1,
                  padding: 12,
                  alignItems: "center",
                  borderRadius: 10,
                  marginRight: r === "customer" ? 8 : 0,
                  backgroundColor: role === r ? "#0a7cff" : card,
                }}
              >
                <Text style={{ color: role === r ? "#ffffff" : text, fontWeight: "bold" }}>
                  {r === "customer" ? "I need a pro" : "I am a pro"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Full name"
            placeholderTextColor={subtext}
            style={inputStyle}
          />
        </>
      )}

      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={subtext}
        autoCapitalize="none"
        keyboardType="email-address"
        style={inputStyle}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Password (at least 6 characters)"
        placeholderTextColor={subtext}
        secureTextEntry
        autoCapitalize="none"
        style={inputStyle}
      />

      <TouchableOpacity
        onPress={submit}
        disabled={busy}
        style={{
          backgroundColor: busy ? "#6aa9f5" : "#0a7cff",
          padding: 16,
          borderRadius: 12,
          alignItems: "center",
          marginTop: 4,
        }}
      >
        <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "bold" }}>
          {busy ? "Please wait..." : mode === "login" ? "Log in" : "Sign up"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setMode(mode === "login" ? "signup" : "login")} style={{ marginTop: 20 }}>
        <Text style={{ color: "#0a7cff", textAlign: "center" }}>
          {mode === "login" ? "New here? Create an account" : "Already have an account? Log in"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function ProHome({ name, userId }: { name: string; userId: string }) {
  const { bg, text, subtext, card } = useTheme();
  const [listing, setListing] = useState<DbPro | null>(null);
  const [loading, setLoading] = useState(true);
  const [trade, setTrade] = useState("Plumber");
  const [saving, setSaving] = useState(false);
  const [requests, setRequests] = useState<Req[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);

  async function loadRequests(proId: string) {
    setRefreshing(true);
    const { data, error } = await supabase
      .from("requests")
      .select("*")
      .eq("pro_id", proId)
      .order("created_at", { ascending: false });
    if (error) Alert.alert("Could not load requests", error.message);
    else setRequests(data ?? []);
    setRefreshing(false);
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
      const { data } = await supabase.from("pros").select("*").eq("user_id", userId).maybeSingle();
      if (data) {
        setListing(mapPro(data));
        await Promise.all([loadRequests(data.id), loadPortfolio(data.id)]);
      }
      setLoading(false);
    })();
  }, [userId]);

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

  async function createListing() {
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
      .insert({ user_id: userId, name, trade, rating: null, lat: pos.coords.latitude, lng: pos.coords.longitude })
      .select()
      .single();
    setSaving(false);
    if (error) {
      Alert.alert("Could not create listing", error.message);
      return;
    }
    setListing(mapPro(data));
  }

  async function changeAvatar() {
    if (!listing) return;
    try {
      const uri = await pickImage(true);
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
      const uri = await pickImage(false);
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

  async function answer(id: string, status: "accepted" | "declined" | "on_the_way" | "arrived") {
    if (status === "on_the_way" && activeId && activeId !== id) {
      Alert.alert("Finish your current trip first", "Tap 'I've arrived' on your active job before starting another.");
      return;
    }
    const { error } = await supabase.from("requests").update({ status }).eq("id", id);
    if (error) {
      Alert.alert("Could not update request", error.message);
      return;
    }
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  const header = (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={{ fontSize: 28, fontWeight: "bold", color: text }}>TaskMate</Text>
      <TouchableOpacity
        onPress={() => supabase.auth.signOut()}
        style={{ backgroundColor: card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}
      >
        <Text style={{ color: text }}>Log out</Text>
      </TouchableOpacity>
    </View>
  );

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
      >
        {header}
        <Text style={{ color: subtext, marginBottom: 20 }}>Welcome, {name}</Text>

        <Text style={{ color: text, fontSize: 18, fontWeight: "bold", marginBottom: 6 }}>Set up your listing</Text>
        <Text style={{ color: subtext, marginBottom: 14 }}>
          Choose your trade. Your current location will be used so customers can find you on the map.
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
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1, paddingTop: 60, backgroundColor: bg }}>
      <View style={{ paddingHorizontal: 16 }}>{header}</View>
      <FlatList
        data={requests}
        keyExtractor={(r) => r.id}
        refreshing={refreshing}
        onRefresh={() => {
          loadRequests(listing.id);
          loadPortfolio(listing.id);
        }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 12 }}>
            <View
              style={{
                backgroundColor: card,
                padding: 16,
                borderRadius: 12,
                marginTop: 12,
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <TouchableOpacity onPress={changeAvatar}>
                <Avatar url={listing.avatar_url} name={listing.name} size={64} />
              </TouchableOpacity>
              <View style={{ marginLeft: 14, flex: 1 }}>
                <Text style={{ color: text, fontSize: 18, fontWeight: "bold" }}>{listing.name}</Text>
                <Text style={{ color: subtext }}>
                  {listing.trade} · {ratingText(listing.rating, listing.review_count)}
                </Text>
                {listing.job_rating ? (
                  <Text style={{ color: subtext }}>🔧 Job quality {listing.job_rating}</Text>
                ) : null}
                <Text style={{ color: "#0a7cff", marginTop: 4 }}>Tap photo to change</Text>
              </View>
            </View>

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

            <Text style={{ color: text, fontSize: 18, fontWeight: "bold", marginTop: 24 }}>Requests</Text>
            <Text style={{ color: subtext }}>Pull down to refresh. Keep this app open while you are on the way.</Text>
          </View>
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
          return (
            <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginBottom: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Avatar url={item.customer_avatar_url} name={item.customer_name} size={40} />
                <Text style={{ color: text, fontWeight: "bold", fontSize: 16, marginLeft: 10, flex: 1 }}>
                  {item.customer_name || "Customer"}
                </Text>
                <Text style={{ color: info.color, fontWeight: "bold" }}>{info.label}</Text>
              </View>
              <Text style={{ color: text, marginTop: 8 }}>{item.message || "No description"}</Text>
              <Text style={{ color: subtext, marginTop: 8 }}>
                {km ? `${km} km from your listing · ` : ""}
                {new Date(item.created_at).toLocaleString()}
              </Text>

              {item.status === "pending" && (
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
            </View>
          );
        }}
      />
    </View>
  );
}

function TrackScreen({ requestId, onBack }: { requestId: string; onBack: () => void }) {
  const { bg, text, subtext, card } = useTheme();
  const webRef = useRef<WebView>(null);
  const [row, setRow] = useState<TrackRow | null>(null);
  const [error, setError] = useState("");
  const [html, setHtml] = useState("");

  async function load() {
    const { data, error: err } = await supabase
      .from("requests")
      .select("status, customer_lat, customer_lng, pro_lat, pro_lng, pros(name, trade, avatar_url)")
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
      webRef.current?.injectJavaScript(`updatePro(${row.pro_lat}, ${row.pro_lng}); true;`);
    }
  }, [row]);

  const pro = row ? (Array.isArray(row.pros) ? row.pros[0] : row.pros) : null;

  let line = "Loading...";
  if (row) {
    if (row.status === "arrived") {
      line = "Your pro has arrived 📍";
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
          {pro?.trade ? <Text style={{ color: subtext }}>{pro.trade}</Text> : null}
          <Text style={{ color: text, marginTop: 6 }}>{line}</Text>
        </View>
      </View>

      {error ? (
        <Text style={{ color: "#ff453a", textAlign: "center", marginHorizontal: 16 }}>Could not load: {error}</Text>
      ) : html ? (
        <WebView
          ref={webRef}
          style={{ flex: 1 }}
          originWhitelist={["*"]}
          source={{ html, baseUrl: "https://localhost/" }}
          javaScriptEnabled
        />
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
}: {
  onTrack: (id: string) => void;
  onReview: (t: ReviewTarget) => void;
}) {
  const { text, subtext, card } = useTheme();
  const [items, setItems] = useState<MyReq[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function load(showSpinner: boolean) {
    if (showSpinner) setRefreshing(true);
    const { data, error: err } = await supabase
      .from("requests")
      .select("id, pro_id, message, status, created_at, pros(name, trade, avatar_url), reviews(id)")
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
        const reviewed = Array.isArray(item.reviews) ? item.reviews.length > 0 : !!item.reviews;
        return (
          <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginBottom: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Avatar url={pro?.avatar_url} name={pro?.name} size={44} />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={{ color: text, fontWeight: "bold", fontSize: 16 }}>{pro?.name ?? "Pro"}</Text>
                {pro?.trade ? <Text style={{ color: subtext }}>{pro.trade}</Text> : null}
              </View>
              <Text style={{ color: info.color, fontWeight: "bold" }}>{info.label}</Text>
            </View>
            <Text style={{ color: text, marginTop: 8 }}>{item.message || "No description"}</Text>
            <Text style={{ color: subtext, marginTop: 8 }}>{new Date(item.created_at).toLocaleString()}</Text>

            {canTrack && (
              <TouchableOpacity
                onPress={() => onTrack(item.id)}
                style={{ backgroundColor: "#0a7cff", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 12 }}
              >
                <Text style={{ color: "#ffffff", fontWeight: "bold" }}>Track on map</Text>
              </TouchableOpacity>
            )}

            {item.status === "arrived" && !reviewed && (
              <TouchableOpacity
                onPress={() => onReview({ requestId: item.id, proId: item.pro_id, proName: pro?.name ?? "this pro" })}
                style={{ backgroundColor: "#ffcc00", padding: 12, borderRadius: 10, alignItems: "center", marginTop: 8 }}
              >
                <Text style={{ color: "#000000", fontWeight: "bold" }}>⭐ Rate the pro and the job</Text>
              </TouchableOpacity>
            )}

            {item.status === "arrived" && reviewed && (
              <Text style={{ color: subtext, marginTop: 10 }}>Thanks for your review ⭐</Text>
            )}
          </View>
        );
      }}
    />
  );
}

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

  const [tab, setTab] = useState<"find" | "requests">("find");
  const [tracking, setTracking] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<ReviewTarget | null>(null);
  const [category, setCategory] = useState("All");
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

  const results = pros.filter(
    (p) =>
      (category === "All" || p.trade === category) &&
      p.name.toLowerCase().includes(search.toLowerCase())
  );

  const mapHtml = useMemo(() => (me ? buildMapHtml(me, results) : ""), [me, dbPros, category, search]);

  async function changeAvatar() {
    try {
      const uri = await pickImage(true);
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
    Alert.alert("Request sent", `${selected.name} will reply soon.`);
    setMessage("");
    setSelected(null);
    setTab("requests");
  }

  if (tracking) {
    return <TrackScreen requestId={tracking} onBack={() => setTracking(null)} />;
  }

  if (reviewing) {
    return <ReviewScreen target={reviewing} customerName={name} onBack={() => setReviewing(null)} />;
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
            <Text style={{ fontSize: 26, fontWeight: "bold", color: text }}>{selected.name}</Text>
            <Text style={{ color: subtext, fontSize: 16 }}>
              {selected.trade} · {ratingText(selected.rating, selected.review_count)}
            </Text>
            {selected.job_rating ? <Text style={{ color: subtext }}>🔧 Job quality {selected.job_rating}</Text> : null}
          </View>
        </View>

        <View style={{ backgroundColor: card, padding: 16, borderRadius: 12, marginTop: 20 }}>
          <Text style={{ color: text }}>{selected.km.toFixed(1)} km away</Text>
          <Text style={{ color: text, marginTop: 4 }}>Arrives in about {selected.mins} min</Text>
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
            {sending ? "Sending..." : `Request ${selected.trade}`}
          </Text>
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
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginHorizontal: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity onPress={changeAvatar}>
            <Avatar url={avatarUrl} name={name} size={44} />
          </TouchableOpacity>
          <Text style={{ fontSize: 28, fontWeight: "bold", color: text, marginLeft: 12 }}>TaskMate</Text>
        </View>
        <TouchableOpacity
          onPress={() => supabase.auth.signOut()}
          style={{ backgroundColor: card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}
        >
          <Text style={{ color: text }}>Log out</Text>
        </TouchableOpacity>
      </View>
      <Text style={{ color: subtext, marginLeft: 16, marginTop: 6, marginBottom: 12 }}>
        Hi {name}, here are pros near you (tap your photo to change it)
      </Text>

      <View style={{ flexDirection: "row", marginHorizontal: 16, marginBottom: 12 }}>
        {(["find", "requests"] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={{
              flex: 1,
              padding: 10,
              alignItems: "center",
              borderRadius: 10,
              marginRight: t === "find" ? 8 : 0,
              backgroundColor: tab === t ? "#0a7cff" : card,
            }}
          >
            <Text style={{ color: tab === t ? "#ffffff" : text, fontWeight: "bold" }}>
              {t === "find" ? "Find pros" : "My requests"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "requests" ? (
        <MyRequests onTrack={setTracking} onReview={setReviewing} />
      ) : (
        <>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name"
            placeholderTextColor={subtext}
            style={{ backgroundColor: card, color: text, marginHorizontal: 16, padding: 12, borderRadius: 12 }}
          />

          <View style={{ height: 60, marginTop: 12 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, alignItems: "center" }}>
              {CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setCategory(c)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 20,
                    marginRight: 8,
                    backgroundColor: category === c ? "#0a7cff" : card,
                  }}
                >
                  <Text style={{ color: category === c ? "#ffffff" : text }}>{c}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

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
            <WebView
              style={{ flex: 1 }}
              originWhitelist={["*"]}
              source={{ html: mapHtml, baseUrl: "https://localhost/" }}
              javaScriptEnabled
              onMessage={(e) => {
                const pro = results.find((p) => p.id === e.nativeEvent.data);
                if (pro) setSelected(pro);
              }}
            />
          ) : (
            <FlatList
              data={results}
              keyExtractor={(item) => item.id}
              ListEmptyComponent={<Text style={{ color: subtext, textAlign: "center", marginTop: 40 }}>No pros found</Text>}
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
                    <Text style={{ fontSize: 18, fontWeight: "bold", color: text }}>{item.name}</Text>
                    <Text style={{ color: subtext }}>
                      {item.trade} · {ratingText(item.rating, item.review_count)}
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

export default function App() {
  const { bg, subtext } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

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
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, role, avatar_url")
        .eq("id", session.user.id)
        .single();
      setProfile(data ?? { full_name: null, role: "customer", avatar_url: null });
    })();
  }, [session?.user.id]);

  if (!ready || (session && !profile)) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: bg }}>
        <Text style={{ color: subtext }}>Loading...</Text>
      </View>
    );
  }

  if (!session || !profile) return <AuthScreen />;

  const name = profile.full_name || "there";
  return profile.role === "pro" ? (
    <ProHome name={name} userId={session.user.id} />
  ) : (
    <CustomerHome
      name={name}
      userId={session.user.id}
      avatarUrl={profile.avatar_url}
      onAvatarChange={(url) => setProfile({ ...profile, avatar_url: url })}
    />
  );
}