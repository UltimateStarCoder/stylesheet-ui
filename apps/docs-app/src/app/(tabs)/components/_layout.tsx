import { Stack } from "expo-router";
import { useTheme } from "@stylesheet-ui/ui";
import { componentGroups } from "../../../component-catalog";

export default function ComponentsLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.background },
        headerTitleStyle: { color: theme.colors.foreground },
        headerTintColor: theme.colors.primary,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Components" }} />
      {componentGroups.flatMap(({ entries }) =>
        entries.map(({ href, name }) => (
          <Stack.Screen key={href} name={href.slice("/components/".length)} options={{ title: name }} />
        )),
      )}
    </Stack>
  );
}
