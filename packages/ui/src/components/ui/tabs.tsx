import {
  type ComponentRef,
  createContext,
  forwardRef,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Platform,
  Pressable,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { createStyles } from "../../utils/use-styles";
import { useWebGroupTabStop, webPressKeys, type PressKeyProps } from "../../utils/web-press-keys";

type TabsContextValue = {
  value: string;
  setValue: (next: string) => void;
};

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs(component: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error(`<${component}> must be rendered inside <Tabs>.`);
  }
  return ctx;
}

const useRootStyles = createStyles((t) => ({
  root: { gap: t.spacing.md },
}));

const useListStyles = createStyles((t) => ({
  list: {
    flexDirection: "row",
    backgroundColor: t.colors.surfaceMuted,
    borderRadius: t.radius.md,
    padding: t.spacing.xs,
    gap: t.spacing.xs,
  },
}));

const useTriggerStyles = createStyles((t) => ({
  base: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.sm,
  },
  active:   { backgroundColor: t.colors.surface, ...t.shadows.sm },
  disabled: { opacity: 0.5 },
  label: {
    fontSize: t.typography.fontSize.sm,
    lineHeight: t.typography.lineHeight.sm,
    fontWeight: "600" as const,
    color: t.colors.foregroundMuted,
  },
  labelActive: { color: t.colors.foreground },
}));

export type TabsProps = Omit<ViewProps, "children"> & {
  children: ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (next: string) => void;
  style?: StyleProp<ViewStyle>;
};

export const Tabs = forwardRef<ComponentRef<typeof View>, TabsProps>(function Tabs(
  { children, value, defaultValue, onValueChange, style, ...rest },
  ref,
) {
  const styles = useRootStyles();
  const [internal, setInternal] = useState(defaultValue ?? "");
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;

  const ctx = useMemo<TabsContextValue>(
    () => ({
      value: current,
      setValue: (next) => {
        if (!isControlled) setInternal(next);
        onValueChange?.(next);
      },
    }),
    [current, isControlled, onValueChange],
  );

  return (
    <TabsContext value={ctx}>
      <View ref={ref} style={[styles.root, style]} {...rest}>
        {children}
      </View>
    </TabsContext>
  );
});

export type TabsListProps = Omit<ViewProps, "children"> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function TabsList({ children, style, ...rest }: TabsListProps) {
  const styles = useListStyles();
  const groupRef = useWebGroupTabStop("tab");
  return (
    <View ref={groupRef} accessibilityRole={Platform.OS === "ios" ? "tabbar" : "tablist"} style={[styles.list, style]} {...rest}>
      {children}
    </View>
  );
}

export type TabsTriggerProps = Omit<PressableProps, "children" | "style" | "onPress" | "onKeyDown"> & PressKeyProps & {
  value: string;
  children: ReactNode;
  disabled?: boolean;
};

export function TabsTrigger({ value, children, disabled, onKeyDown, ...rest }: TabsTriggerProps) {
  const ctx = useTabs("TabsTrigger");
  const styles = useTriggerStyles();
  const active = ctx.value === value;
  const select = () => ctx.setValue(value);

  return (
    <Pressable
      accessibilityRole={Platform.OS === "ios" ? "button" : "tab"}
      aria-selected={rest.accessibilityState?.selected ?? active}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={select}
      {...webPressKeys("tab", disabled, select, onKeyDown)}
      style={[styles.base, active && styles.active, disabled && styles.disabled]}
      {...rest}
    >
      <Text style={[styles.label, active && styles.labelActive]}>{children}</Text>
    </Pressable>
  );
}

export type TabsContentProps = Omit<ViewProps, "children"> & {
  value: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function TabsContent({ value, children, style, ...rest }: TabsContentProps) {
  const ctx = useTabs("TabsContent");
  if (ctx.value !== value) return null;
  return <View style={style} {...rest}>{children}</View>;
}
