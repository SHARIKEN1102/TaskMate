import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { useColorScheme } from "react-native";

// Navy blue instead of black for dark mode
const NavyTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: "#031636",
    card: "#0a2a5c",
    border: "#123a78",
  },
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === "dark" ? NavyTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}
