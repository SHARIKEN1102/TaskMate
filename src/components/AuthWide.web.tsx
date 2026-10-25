import { Ionicons } from "@expo/vector-icons";
import { type ReactNode } from "react";
import { Image, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";

const HERO = {
  light: require("../../assets/images/web-hero-light.jpg"),
  dark: require("../../assets/images/web-hero-dark.jpg"),
};
const STRIP = {
  light: require("../../assets/images/web-strip-light.png"),
  dark: require("../../assets/images/web-strip-dark.png"),
};
const LOGO = {
  light: require("../../assets/images/web-logo-light.png"),
  dark: require("../../assets/images/web-logo-dark.png"),
};

const HERO_W = 926;
const HERO_H = 1024;
const SCRIPT_FONT = Platform.select({ ios: "Snell Roundhand", android: "cursive", default: "cursive" });

type Props = {
  isDark: boolean;
  cardStyle: object;
  children: ReactNode;
  footer?: ReactNode;
};

// Website on a computer: photo wall on the left, login card on the right (light and dark versions)
export default function AuthWide({ isDark, cardStyle, children, footer }: Props) {
  const { width, height } = useWindowDimensions();
  const t = isDark ? "dark" : "light";

  // The picture on the left is scaled to fit the window height, and never squeezes the card
  const s = Math.min(height / HERO_H, (width - 460) / HERO_W);
  const heroW = HERO_W * s;
  const heroH = HERO_H * s;
  const fill = Math.max(0, height - heroH);

  const rightColor = isDark ? "#001f4d" : "#eef6fd";
  const rightGradient = isDark
    ? "linear-gradient(180deg, #002254 0%, #001f4d 50%, #00173b 100%)"
    : "linear-gradient(180deg, #eef6fd 0%, #edf6fe 100%)";
  const accent = isDark ? "#2ec2ff" : "#1d5fd6";
  const wrench = isDark ? "#1d7bff" : "#8db4ee";
  const dot = isDark ? "#2a5fb0" : "#b9d1f5";

  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: rightColor }}>
      <View style={{ width: heroW, height: "100%" }}>
        {fill > 0 ? (
          <Image
            source={STRIP[t]}
            resizeMode="stretch"
            style={{ position: "absolute", top: 0, left: 0, width: heroW, height: fill + 6 }}
          />
        ) : null}
        <Image
          source={HERO[t]}
          resizeMode="stretch"
          style={{ position: "absolute", bottom: 0, left: 0, width: heroW, height: heroH }}
        />
      </View>

      <View style={[{ flex: 1 }, { backgroundImage: rightGradient } as any]}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 32 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ width: "100%", maxWidth: 460, alignSelf: "center" }}>
            <View
              pointerEvents="none"
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", marginBottom: 18 }}
            >
              <Text style={{ color: accent, fontFamily: SCRIPT_FONT, fontStyle: "italic", fontSize: 15, textAlign: "right" }}>
                {"Skilled Professionals\nStronger Communities"}
              </Text>
              <Ionicons name="construct" size={38} color={wrench} style={{ marginLeft: 12 }} />
              <View style={{ width: 42, flexDirection: "row", flexWrap: "wrap", marginLeft: 8 }}>
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <View key={n} style={{ width: 4, height: 4, borderRadius: 2, margin: 4, backgroundColor: dot }} />
                ))}
              </View>
            </View>

            <View style={cardStyle}>
              <View style={{ alignItems: "center", marginBottom: 14 }}>
                <Image source={LOGO[t]} resizeMode="contain" style={{ width: 210, height: 210 * (409 / 515) }} />
              </View>
              {children}
            </View>
            {footer}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}
