import { Tabs } from "expo-router";
import { Info, LayoutGrid, Palette } from "lucide-react-native";
import { useTheme } from "@stylesheet-ui/ui";

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.background },
        headerTitleStyle: { color: theme.colors.foreground },
        sceneStyle: { backgroundColor: theme.colors.background },
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.foregroundMuted,
      }}
    >
      <Tabs.Screen name="components" options={{
        title: "Components", headerShown: false, tabBarButtonTestID: "tab-components",
        tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} aria-hidden />,
      }} />
      <Tabs.Screen name="theme" options={{
        title: "Theme", tabBarButtonTestID: "tab-theme",
        tabBarIcon: ({ color, size }) => <Palette color={color} size={size} aria-hidden />,
      }} />
      <Tabs.Screen name="about" options={{
        title: "About", tabBarButtonTestID: "tab-about",
        tabBarIcon: ({ color, size }) => <Info color={color} size={size} aria-hidden />,
      }} />
    </Tabs>
  );
}
