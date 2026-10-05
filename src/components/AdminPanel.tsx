import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import {
    Alert,
    FlatList,
    Image,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useColorScheme,
} from "react-native";

function useColors() {
  const dark = useColorScheme() === "dark";
  return {
    bg: dark ? "#000000" : "#ffffff",
    text: dark ? "#ffffff" : "#000000",
    sub: dark ? "#bbbbbb" : "#555555",
    card: dark ? "#1c1c1e" : "#f2f2f7",
  };
}

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

function statusColor(s: string) {
  if (s === "verified" || s === "accepted" || s === "arrived" || s === "open") return "#30d158";
  if (s === "rejected" || s === "declined") return "#ff453a";
  if (s === "on_the_way" || s === "assigned") return "#0a7cff";
  if (s === "completed" || s === "cancelled") return "#8e8e93";
  return "#ff9f0a";
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 8,
        marginBottom: 8,
        backgroundColor: active ? "#0a7cff" : c.card,
      }}
    >
      <Text style={{ color: active ? "#ffffff" : c.text }}>{label}</Text>
    </TouchableOpacity>
  );
}

type Api = { supabase: SupabaseClient };

// ---------- Overview ----------

function OverviewTab({ supabase, version }: Api & { version: number }) {
  const c = useColors();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const { data, error: err } = await supabase.rpc("admin_stats");
    if (err) setError(err.message);
    else {
      setError("");
      setStats(data as Record<string, number>);
    }
  }

  useEffect(() => {
    load();
  }, [version]);

  const items: [string, string][] = [
    ["pending_verifications", "Waiting for verification"],
    ["users", "Users"],
    ["customers", "Customers"],
    ["pros", "Pro accounts"],
    ["listings", "Pro listings"],
    ["verified_pros", "Verified pros"],
    ["suspended", "Suspended"],
    ["open_tasks", "Open tasks"],
    ["requests_total", "Requests (all)"],
    ["requests_pending", "Waiting for reply"],
    ["requests_active", "Active jobs"],
    ["requests_completed", "Completed jobs"],
    ["requests_cancelled", "Cancelled"],
    ["reviews", "Reviews"],
    ["messages", "Chat messages"],
  ];

  if (error) return <Text style={{ color: "#ff453a", margin: 16 }}>Could not load: {error}</Text>;
  if (!stats) return <Text style={{ color: c.sub, textAlign: "center", marginTop: 40 }}>Loading...</Text>;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, flexDirection: "row", flexWrap: "wrap" }}>
      {items.map(([key, label]) => (
        <View
          key={key}
          style={{
            width: "48%",
            marginRight: "2%",
            marginBottom: 12,
            backgroundColor: c.card,
            padding: 16,
            borderRadius: 12,
            borderWidth: key === "pending_verifications" && stats[key] > 0 ? 2 : 0,
            borderColor: "#ff9f0a",
          }}
        >
          <Text style={{ color: c.text, fontSize: 28, fontWeight: "bold" }}>{stats[key] ?? 0}</Text>
          <Text style={{ color: c.sub, marginTop: 2 }}>{label}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

// ---------- Pros / verification ----------

type ProRow = {
  user_id: string;
  status: string;
  submitted_at: string;
  nrc_front_path: string;
  nrc_back_path: string;
  selfie_front_path: string | null;
  selfie_left_path: string | null;
  selfie_right_path: string | null;
  name: string;
  phone: string | null;
  trade: string | null;
  verified: boolean;
  suspended: boolean;
};

function ProsTab({ supabase, version, onOpen }: Api & { version: number; onOpen: (r: ProRow) => void }) {
  const c = useColors();
  const [filter, setFilter] = useState<"pending" | "verified" | "rejected" | "all">("pending");
  const [rows, setRows] = useState<ProRow[] | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const { data: v, error: err } = await supabase
      .from("pro_verifications")
      .select("*")
      .order("submitted_at", { ascending: false })
      .limit(200);
    if (err) {
      setError(err.message);
      return;
    }
    setError("");
    const ids = (v ?? []).map((x: any) => x.user_id);
    if (ids.length === 0) {
      setRows([]);
      return;
    }
    const [p, l] = await Promise.all([
      supabase.from("profiles").select("id, full_name, phone").in("id", ids),
      supabase.from("pros").select("user_id, name, trade, verified, suspended").in("user_id", ids),
    ]);
    const profiles = new Map((p.data ?? []).map((x: any) => [x.id, x]));
    const listings = new Map((l.data ?? []).map((x: any) => [x.user_id, x]));
    setRows(
      (v ?? []).map((x: any) => {
        const prof: any = profiles.get(x.user_id);
        const list: any = listings.get(x.user_id);
        return {
          ...x,
          name: prof?.full_name ?? list?.name ?? "Unknown",
          phone: prof?.phone ?? null,
          trade: list?.trade ?? null,
          verified: !!list?.verified,
          suspended: !!list?.suspended,
        } as ProRow;
      })
    );
  }

  useEffect(() => {
    load();
  }, [version]);

  const shown = (rows ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16 }}>
        {(["pending", "verified", "rejected", "all"] as const).map((f) => (
          <Chip key={f} label={f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)} active={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>
      {error ? <Text style={{ color: "#ff453a", margin: 16 }}>Could not load: {error}</Text> : null}
      <FlatList
        data={shown}
        keyExtractor={(r) => r.user_id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        ListEmptyComponent={
          <Text style={{ color: c.sub, textAlign: "center", marginTop: 30 }}>
            {rows ? "Nothing here" : "Loading..."}
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => onOpen(item)}
            style={{ backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 10 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: c.text, fontWeight: "bold", fontSize: 16, flex: 1 }}>{item.name}</Text>
              <Text style={{ color: statusColor(item.status), fontWeight: "bold" }}>{item.status}</Text>
            </View>
            <Text style={{ color: c.sub, marginTop: 2 }}>
              {item.trade ?? "No listing yet"} · {item.phone ?? "no phone"}
            </Text>
            <Text style={{ color: c.sub, marginTop: 2 }}>
              Submitted {ago(item.submitted_at)}
              {!item.selfie_front_path || !item.selfie_left_path || !item.selfie_right_path ? " · live photos missing" : ""}
              {item.suspended ? " · SUSPENDED" : ""}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

function ProDetail({
  supabase,
  row,
  onBack,
  onChanged,
}: Api & { row: ProRow; onBack: () => void; onChanged: () => void }) {
  const c = useColors();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const photos: [string, string | null][] = [
    ["NRC front", row.nrc_front_path],
    ["NRC back", row.nrc_back_path],
    ["Live photo: facing front", row.selfie_front_path],
    ["Live photo: turned left", row.selfie_left_path],
    ["Live photo: turned right", row.selfie_right_path],
  ];

  useEffect(() => {
    (async () => {
      const out: Record<string, string> = {};
      await Promise.all(
        photos.map(async ([label, path]) => {
          if (!path) return;
          const { data } = await supabase.storage.from("nrc").createSignedUrl(path, 600);
          if (data?.signedUrl) out[label] = data.signedUrl;
        })
      );
      setUrls(out);
    })();
  }, [row.user_id]);

  async function setStatus(status: "verified" | "rejected" | "pending") {
    setBusy(true);
    const { error } = await supabase.rpc("admin_set_verification", { uid: row.user_id, new_status: status });
    setBusy(false);
    if (error) {
      Alert.alert("Could not update", error.message);
      return;
    }
    Alert.alert("Done", `Marked as ${status}.`);
    onChanged();
    onBack();
  }

  function toggleSuspend() {
    const next = !row.suspended;
    Alert.alert(
      next ? "Suspend this account?" : "Unsuspend this account?",
      next ? `${row.name} will be signed out, unable to log in, and hidden from customers.` : `${row.name} will be able to log in again.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: next ? "Suspend" : "Unsuspend",
          style: next ? "destructive" : "default",
          onPress: async () => {
            const { error } = await supabase.rpc("admin_set_suspended", { uid: row.user_id, flag: next });
            if (error) {
              Alert.alert("Could not update", error.message);
              return;
            }
            onChanged();
            onBack();
          },
        },
      ]
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
      <TouchableOpacity onPress={onBack}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={{ color: c.text, fontSize: 24, fontWeight: "bold", marginTop: 12 }}>{row.name}</Text>
      <Text style={{ color: c.sub }}>
        {row.trade ?? "No listing yet"} · {row.phone ?? "no phone"}
      </Text>
      <Text style={{ color: statusColor(row.status), fontWeight: "bold", marginTop: 4 }}>
        Status: {row.status}
        {row.verified ? " (badge shown)" : ""}
        {row.suspended ? " · SUSPENDED" : ""}
      </Text>
      <Text style={{ color: c.sub, marginTop: 8 }}>
        Check that the face in the live photos matches the NRC photo, and that the name on the NRC matches this account.
      </Text>

      {photos.map(([label, path]) => (
        <View key={label} style={{ marginTop: 16 }}>
          <Text style={{ color: c.text, fontWeight: "bold", marginBottom: 6 }}>{label}</Text>
          {!path ? (
            <Text style={{ color: "#ff9f0a" }}>Not submitted</Text>
          ) : urls[label] ? (
            <Image source={{ uri: urls[label] }} style={{ width: "100%", height: 240, borderRadius: 10, backgroundColor: c.card }} resizeMode="contain" />
          ) : (
            <Text style={{ color: c.sub }}>Loading photo...</Text>
          )}
        </View>
      ))}

      <TouchableOpacity
        onPress={() => setStatus("verified")}
        disabled={busy}
        style={{ backgroundColor: "#30d158", padding: 14, borderRadius: 12, alignItems: "center", marginTop: 24 }}
      >
        <Text style={{ color: "#ffffff", fontWeight: "bold", fontSize: 16 }}>Verify this pro ✅</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => setStatus("rejected")}
        disabled={busy}
        style={{ backgroundColor: "#ff453a", padding: 14, borderRadius: 12, alignItems: "center", marginTop: 10 }}
      >
        <Text style={{ color: "#ffffff", fontWeight: "bold", fontSize: 16 }}>Reject</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => setStatus("pending")}
        disabled={busy}
        style={{ backgroundColor: c.card, padding: 14, borderRadius: 12, alignItems: "center", marginTop: 10 }}
      >
        <Text style={{ color: c.text, fontWeight: "bold" }}>Reset to pending</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={toggleSuspend}
        style={{ borderWidth: 1, borderColor: "#ff453a", padding: 14, borderRadius: 12, alignItems: "center", marginTop: 10 }}
      >
        <Text style={{ color: "#ff453a", fontWeight: "bold" }}>{row.suspended ? "Unsuspend account" : "Suspend account"}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ---------- Users ----------

type UserRow = {
  id: string;
  full_name: string | null;
  role: string;
  phone: string | null;
  suspended: boolean;
  created_at: string;
};

function UsersTab({ supabase, version, onChanged }: Api & { version: number; onChanged: () => void }) {
  const c = useColors();
  const [rows, setRows] = useState<UserRow[] | null>(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<"all" | "customer" | "pro">("all");
  const [error, setError] = useState("");

  async function load() {
    const { data, error: err } = await supabase
      .from("profiles")
      .select("id, full_name, role, phone, suspended, created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (err) setError(err.message);
    else {
      setError("");
      setRows((data ?? []) as UserRow[]);
    }
  }

  useEffect(() => {
    load();
  }, [version]);

  function manage(u: UserRow) {
    const next = !u.suspended;
    Alert.alert(
      u.full_name ?? "Account",
      `${u.role} · ${u.phone ?? "no phone"}\nJoined ${ago(u.created_at)}${u.suspended ? "\nCurrently suspended" : ""}`,
      [
        { text: "Close", style: "cancel" },
        {
          text: next ? "Suspend" : "Unsuspend",
          style: next ? "destructive" : "default",
          onPress: async () => {
            const { error: err } = await supabase.rpc("admin_set_suspended", { uid: u.id, flag: next });
            if (err) Alert.alert("Could not update", err.message);
            else onChanged();
          },
        },
      ]
    );
  }

  const term = q.trim().toLowerCase();
  const shown = (rows ?? []).filter(
    (u) =>
      (role === "all" || u.role === role) &&
      (!term || (u.full_name ?? "").toLowerCase().includes(term) || (u.phone ?? "").includes(term))
  );

  return (
    <View style={{ flex: 1 }}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search by name or phone"
        placeholderTextColor={c.sub}
        style={{ backgroundColor: c.card, color: c.text, marginHorizontal: 16, padding: 12, borderRadius: 12, marginBottom: 10 }}
      />
      <View style={{ flexDirection: "row", paddingHorizontal: 16 }}>
        {(["all", "customer", "pro"] as const).map((r) => (
          <Chip key={r} label={r === "all" ? "All" : r === "customer" ? "Customers" : "Pros"} active={role === r} onPress={() => setRole(r)} />
        ))}
      </View>
      {error ? <Text style={{ color: "#ff453a", margin: 16 }}>Could not load: {error}</Text> : null}
      <FlatList
        data={shown}
        keyExtractor={(u) => u.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        ListEmptyComponent={
          <Text style={{ color: c.sub, textAlign: "center", marginTop: 30 }}>{rows ? "No users found" : "Loading..."}</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => manage(item)}
            style={{ backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 10 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: c.text, fontWeight: "bold", fontSize: 16, flex: 1 }}>{item.full_name ?? "No name"}</Text>
              <Text style={{ color: item.role === "pro" ? "#0a7cff" : c.sub, fontWeight: "bold" }}>{item.role}</Text>
            </View>
            <Text style={{ color: c.sub, marginTop: 2 }}>
              {item.phone ?? "no phone"} · joined {ago(item.created_at)}
            </Text>
            {item.suspended ? <Text style={{ color: "#ff453a", fontWeight: "bold", marginTop: 2 }}>SUSPENDED</Text> : null}
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

// ---------- Jobs ----------

type OwnerPro = { name: string; trade: string; user_id: string | null };
type ReqRow = {
  id: string;
  status: string;
  message: string | null;
  agreed_price: number | null;
  customer_name: string | null;
  customer_id: string | null;
  created_at: string;
  pros: OwnerPro | OwnerPro[] | null;
};
type TaskRow = {
  id: string;
  title: string;
  category: string;
  status: string;
  customer_name: string | null;
  broadcast: boolean;
  created_at: string;
  task_offers: { id: string }[];
};
type AdminMsg = { id: string; sender_id: string; body: string; created_at: string };

function RequestDetail({ supabase, req, onBack }: Api & { req: ReqRow; onBack: () => void }) {
  const c = useColors();
  const [messages, setMessages] = useState<AdminMsg[] | null>(null);
  const pro = Array.isArray(req.pros) ? req.pros[0] : req.pros;

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("messages")
        .select("id, sender_id, body, created_at")
        .eq("request_id", req.id)
        .order("created_at", { ascending: true });
      setMessages((data ?? []) as AdminMsg[]);
    })();
  }, [req.id]);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
      <TouchableOpacity onPress={onBack}>
        <Text style={{ color: "#0a7cff", fontSize: 16 }}>← Back</Text>
      </TouchableOpacity>
      <Text style={{ color: c.text, fontSize: 22, fontWeight: "bold", marginTop: 12 }}>
        {req.customer_name ?? "Customer"} → {pro?.name ?? "Pro"}
      </Text>
      <Text style={{ color: statusColor(req.status), fontWeight: "bold", marginTop: 4 }}>{req.status}</Text>
      <Text style={{ color: c.sub, marginTop: 4 }}>
        {pro?.trade ?? ""} · {req.agreed_price != null ? `K${Number(req.agreed_price)} · ` : ""}
        {new Date(req.created_at).toLocaleString()}
      </Text>
      <Text style={{ color: c.text, marginTop: 10 }}>{req.message ?? "No description"}</Text>

      <Text style={{ color: c.text, fontSize: 18, fontWeight: "bold", marginTop: 24, marginBottom: 8 }}>
        Chat (read-only record)
      </Text>
      {!messages ? (
        <Text style={{ color: c.sub }}>Loading...</Text>
      ) : messages.length === 0 ? (
        <Text style={{ color: c.sub }}>No messages</Text>
      ) : (
        messages.map((m) => {
          const fromCustomer = m.sender_id === req.customer_id;
          return (
            <View
              key={m.id}
              style={{
                alignSelf: fromCustomer ? "flex-start" : "flex-end",
                maxWidth: "85%",
                backgroundColor: fromCustomer ? c.card : "#0a7cff",
                padding: 10,
                borderRadius: 14,
                marginBottom: 8,
              }}
            >
              <Text style={{ color: fromCustomer ? c.sub : "#dbeaff", fontSize: 11 }}>
                {fromCustomer ? "Customer" : "Pro"} · {new Date(m.created_at).toLocaleString()}
              </Text>
              <Text style={{ color: fromCustomer ? c.text : "#ffffff", marginTop: 2 }}>{m.body}</Text>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

function JobsTab({ supabase, version, onOpen }: Api & { version: number; onOpen: (r: ReqRow) => void }) {
  const c = useColors();
  const [sub, setSub] = useState<"requests" | "tasks">("requests");
  const [reqs, setReqs] = useState<ReqRow[] | null>(null);
  const [tasks, setTasks] = useState<TaskRow[] | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const [r, t] = await Promise.all([
      supabase
        .from("requests")
        .select("id, status, message, agreed_price, customer_name, customer_id, created_at, pros(name, trade, user_id)")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("tasks").select("*, task_offers(id)").order("created_at", { ascending: false }).limit(100),
    ]);
    if (r.error) setError(r.error.message);
    else {
      setError("");
      setReqs((r.data ?? []) as unknown as ReqRow[]);
    }
    if (t.data) setTasks(t.data as unknown as TaskRow[]);
  }

  useEffect(() => {
    load();
  }, [version]);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", paddingHorizontal: 16 }}>
        <Chip label="Requests" active={sub === "requests"} onPress={() => setSub("requests")} />
        <Chip label="Tasks" active={sub === "tasks"} onPress={() => setSub("tasks")} />
      </View>
      {error ? <Text style={{ color: "#ff453a", margin: 16 }}>Could not load: {error}</Text> : null}

      {sub === "requests" ? (
        <FlatList
          data={reqs ?? []}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          ListEmptyComponent={
            <Text style={{ color: c.sub, textAlign: "center", marginTop: 30 }}>{reqs ? "No requests yet" : "Loading..."}</Text>
          }
          renderItem={({ item }) => {
            const pro = Array.isArray(item.pros) ? item.pros[0] : item.pros;
            return (
              <TouchableOpacity
                onPress={() => onOpen(item)}
                style={{ backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 10 }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ color: c.text, fontWeight: "bold", flex: 1 }}>
                    {item.customer_name ?? "Customer"} → {pro?.name ?? "Pro"}
                  </Text>
                  <Text style={{ color: statusColor(item.status), fontWeight: "bold" }}>{item.status}</Text>
                </View>
                <Text style={{ color: c.sub, marginTop: 2 }} numberOfLines={2}>
                  {item.message ?? "No description"}
                </Text>
                <Text style={{ color: c.sub, marginTop: 2 }}>
                  {item.agreed_price != null ? `K${Number(item.agreed_price)} · ` : ""}
                  {ago(item.created_at)}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      ) : (
        <FlatList
          data={tasks ?? []}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          ListEmptyComponent={
            <Text style={{ color: c.sub, textAlign: "center", marginTop: 30 }}>{tasks ? "No tasks yet" : "Loading..."}</Text>
          }
          renderItem={({ item }) => (
            <View style={{ backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 10 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: c.text, fontWeight: "bold", flex: 1 }}>{item.title}</Text>
                <Text style={{ color: statusColor(item.status), fontWeight: "bold" }}>{item.status}</Text>
              </View>
              <Text style={{ color: c.sub, marginTop: 2 }}>
                {item.broadcast ? "📣 " : ""}
                {item.category} · {item.customer_name ?? "Customer"} · {item.task_offers?.length ?? 0} responses · {ago(item.created_at)}
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

// ---------- Main ----------

type Detail = { kind: "pro"; row: ProRow } | { kind: "request"; req: ReqRow };

export default function AdminPanel({ supabase, onExit }: Api & { onExit: () => void }) {
  const c = useColors();
  const [tab, setTab] = useState<"overview" | "pros" | "users" | "jobs">("overview");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  if (detail?.kind === "pro") {
    return (
      <View style={{ flex: 1, paddingTop: 50, backgroundColor: c.bg }}>
        <ProDetail supabase={supabase} row={detail.row} onBack={() => setDetail(null)} onChanged={refresh} />
      </View>
    );
  }
  if (detail?.kind === "request") {
    return (
      <View style={{ flex: 1, paddingTop: 50, backgroundColor: c.bg }}>
        <RequestDetail supabase={supabase} req={detail.req} onBack={() => setDetail(null)} />
      </View>
    );
  }

  const tabs: ["overview" | "pros" | "users" | "jobs", string][] = [
    ["overview", "Overview"],
    ["pros", "Pros"],
    ["users", "Users"],
    ["jobs", "Jobs"],
  ];

  return (
    <View style={{ flex: 1, paddingTop: 50, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16 }}>
        <Text style={{ color: c.text, fontSize: 26, fontWeight: "bold" }}>🛡 Admin</Text>
        <View style={{ flexDirection: "row" }}>
          <TouchableOpacity
            onPress={refresh}
            style={{ backgroundColor: c.card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginRight: 8 }}
          >
            <Text style={{ color: c.text }}>Refresh</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onExit}
            style={{ backgroundColor: c.card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}
          >
            <Text style={{ color: c.text }}>Open app</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, marginTop: 12 }}>
        {tabs.map(([key, label]) => (
          <Chip key={key} label={label} active={tab === key} onPress={() => setTab(key)} />
        ))}
      </View>

      {tab === "overview" ? (
        <OverviewTab supabase={supabase} version={version} />
      ) : tab === "pros" ? (
        <ProsTab supabase={supabase} version={version} onOpen={(row) => setDetail({ kind: "pro", row })} />
      ) : tab === "users" ? (
        <UsersTab supabase={supabase} version={version} onChanged={refresh} />
      ) : (
        <JobsTab supabase={supabase} version={version} onOpen={(req) => setDetail({ kind: "request", req })} />
      )}
    </View>
  );
}