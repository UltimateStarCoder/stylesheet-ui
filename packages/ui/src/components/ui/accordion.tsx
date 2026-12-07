import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  LayoutAnimation,
  Platform,
  Pressable,
  Text,
  UIManager,
  View,
  type PressableProps,
  type ViewProps,
} from "react-native";
import { createStyles } from "../../utils/use-styles";
import { androidDisclosureActions } from "../../utils/disclosure-actions";

// Only the legacy Android renderer needs to opt in to layout animations.
if (Platform.OS === "android" && !("nativeFabricUIManager" in globalThis)) {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

export type AccordionType = "single" | "multiple";

type AccordionContextValue = {
  type: AccordionType;
  openValues: Set<string>;
  toggle: (value: string) => void;
};

const AccordionContext = createContext<AccordionContextValue | null>(null);
const ItemContext = createContext<{ value: string; isOpen: boolean } | null>(null);

function useAccordion(component: string): AccordionContextValue {
  const ctx = useContext(AccordionContext);
  if (!ctx) throw new Error(`<${component}> must be rendered inside <Accordion>.`);
  return ctx;
}

function useItem(component: string) {
  const ctx = useContext(ItemContext);
  if (!ctx) throw new Error(`<${component}> must be rendered inside <AccordionItem>.`);
  return ctx;
}

const useRootStyles = createStyles((t) => ({
  root: {
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    overflow: "hidden",
  },
}));

const useItemStyles = createStyles((t) => ({
  item: { borderTopWidth: 1, borderTopColor: t.colors.border },
  itemFirst: { borderTopWidth: 0 },
}));

const useTriggerStyles = createStyles((t) => ({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: t.spacing.sm,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
  pressed:  { backgroundColor: t.colors.surfaceMuted },
  disabled: { opacity: 0.5 },
  label: {
    fontSize: t.typography.fontSize.md,
    lineHeight: t.typography.lineHeight.md,
    color: t.colors.foreground,
    fontWeight: "500" as const,
    flex: 1,
  },
  chevron: {
    fontSize: t.typography.fontSize.md,
    color: t.colors.foregroundMuted,
  },
}));

const useContentStyles = createStyles((t) => ({
  content: {
    paddingTop: 0,
    paddingBottom: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
}));

export type AccordionProps = Omit<ViewProps, "children"> & {
  type?: AccordionType;
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (next: string | string[]) => void;
  children: ReactNode;
};

function toSet(value: string | string[] | undefined): Set<string> {
  if (value === undefined) return new Set();
  return new Set(Array.isArray(value) ? value : [value]);
}

export function Accordion({
  type = "single",
  value,
  defaultValue,
  onValueChange,
  children,
  style,
  ...rest
}: AccordionProps) {
  const styles = useRootStyles();
  const [internal, setInternal] = useState<Set<string>>(() => toSet(defaultValue));
  const isControlled = value !== undefined;
  const openValues = isControlled ? toSet(value) : internal;

  const ctx = useMemo<AccordionContextValue>(
    () => ({
      type,
      openValues,
      toggle: (v) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const next = new Set(openValues);
        if (next.has(v)) {
          next.delete(v);
        } else {
          if (type === "single") next.clear();
          next.add(v);
        }
        if (!isControlled) setInternal(next);
        onValueChange?.(type === "single" ? (next.values().next().value ?? "") : Array.from(next));
      },
    }),
    [type, openValues, isControlled, onValueChange],
  );

  return (
    <AccordionContext value={ctx}>
      <View style={[styles.root, style]} {...rest}>{children}</View>
    </AccordionContext>
  );
}

export type AccordionItemProps = Omit<ViewProps, "children"> & {
  value: string;
  children: ReactNode;
  first?: boolean;
};

export function AccordionItem({ value, children, first, style, ...rest }: AccordionItemProps) {
  const styles = useItemStyles();
  const ctx = useAccordion("AccordionItem");
  const isOpen = ctx.openValues.has(value);
  return (
    <ItemContext value={{ value, isOpen }}>
      <View style={[styles.item, first && styles.itemFirst, style]} {...rest}>{children}</View>
    </ItemContext>
  );
}

export type AccordionTriggerProps = Omit<PressableProps, "children"> & {
  children: ReactNode;
  disabled?: boolean;
};

export function AccordionTrigger({ children, disabled, ...rest }: AccordionTriggerProps) {
  const styles = useTriggerStyles();
  const ctx = useAccordion("AccordionTrigger");
  const item = useItem("AccordionTrigger");
  const expanded = rest["aria-expanded"] ?? rest.accessibilityState?.expanded ?? item.isOpen;
  const reportedExpanded = Platform.OS === "android" && disabled ? undefined : expanded;
  // Fabric on iOS announces the expanded state but omits the collapsed one.
  const needsCollapsedValue = Platform.OS === "ios" && "nativeFabricUIManager" in globalThis && !expanded;

  return (
    <Pressable
      onPress={() => ctx.toggle(item.value)}
      disabled={disabled}
      accessibilityRole="button"
      aria-expanded={reportedExpanded}
      accessibilityState={{ expanded: reportedExpanded, disabled }}
      accessibilityValue={needsCollapsedValue ? { text: "Collapsed" } : undefined}
      style={({ pressed }) => [
        styles.base,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
      {...rest}
      {...androidDisclosureActions(item.isOpen, disabled, () => ctx.toggle(item.value), rest)}
    >
      <Text style={styles.label}>{children}</Text>
      <Text aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.chevron}>
        {item.isOpen ? "▴" : "▾"}
      </Text>
    </Pressable>
  );
}

export type AccordionContentProps = Omit<ViewProps, "children"> & {
  children: ReactNode;
};

export function AccordionContent({ children, style, ...rest }: AccordionContentProps) {
  const styles = useContentStyles();
  const item = useItem("AccordionContent");
  if (!item.isOpen) return null;
  return <View style={[styles.content, style]} {...rest}>{children}</View>;
}
