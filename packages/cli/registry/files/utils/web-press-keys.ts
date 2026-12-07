import { useEffect, useRef, type ComponentRef } from "react";
import { Platform, type NativeSyntheticEvent, type PressableProps, type View } from "react-native";

// Older React Native releases omit the web keyboard handler from PressableProps.
type PressKeyEvent = PressableProps extends { onKeyDown?: (event: infer Event) => void }
  ? Event
  : NativeSyntheticEvent<{ key: string; repeat?: boolean }>;

export type PressKeyProps = { onKeyDown?: (event: PressKeyEvent) => void };

type ControlRole = "checkbox" | "radio" | "tab" | "combobox" | "option";

// Keep DOM types out of the native consumer's tsconfig.
interface WebControl {
  tabIndex: number;
  getAttribute(name: string): string | null;
  closest(selector: string): WebControl | null;
  querySelectorAll(selector: string): ArrayLike<WebControl>;
  focus(): void;
  click(): void;
}

interface WebGroup extends WebControl {
  ownerDocument: { defaultView: {
    MutationObserver: new (update: () => void) => {
      observe(target: WebGroup, options: {
        subtree: boolean; childList: boolean; attributes: boolean; attributeFilter: string[];
      }): void;
      disconnect(): void;
    };
  } };
}

const groupRoles = { radio: "radiogroup", tab: "tablist", option: "listbox" } as const;

function groupItems(group: WebControl, role: keyof typeof groupRoles) {
  const selector = `[role="${groupRoles[role]}"]`;
  return Array.from(group.querySelectorAll(`[role="${role}"]`))
    .filter((item) => item.closest(selector) === group);
}

// React Native Web renders each Pressable as a separate tab stop. Keep a
// single entry point even when a selected item is disabled or removed.
export function useWebGroupTabStop(role: "radio" | "tab") {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== "web" || !ref.current) return;
    const group = ref.current as unknown as WebGroup;
    const state = role === "radio" ? "aria-checked" : "aria-selected";
    const update = () => {
      const items = groupItems(group, role);
      const enabled = items.filter((item) => item.getAttribute("aria-disabled") !== "true");
      const entry = enabled.find((item) => item.getAttribute(state) === "true") ?? enabled[0];
      for (const item of items) item.tabIndex = item === entry ? 0 : -1;
    };
    update();
    const observer = new group.ownerDocument.defaultView.MutationObserver(update);
    observer.observe(group, {
      subtree: true, childList: true, attributes: true, attributeFilter: [state, "aria-disabled"],
    });
    return () => observer.disconnect();
  }, [role]);
  return ref;
}

export function webPressKeys(
  role: ControlRole,
  disabled: boolean | undefined,
  activate: () => void,
  onKeyDown?: PressKeyProps["onKeyDown"],
): PressKeyProps {
  if (Platform.OS !== "web") return { onKeyDown };
  const handleKeyDown: NonNullable<PressKeyProps["onKeyDown"]> = (event) => {
    onKeyDown?.(event);
    if (disabled || event.isDefaultPrevented()) return;
    const { key, repeat } = event.nativeEvent;
    const current = event.currentTarget as unknown as WebControl;
    if (current.getAttribute("role") !== role) return;
    if (key === " " || (role === "combobox" && (key === "ArrowDown" || key === "ArrowUp"))) {
      event.preventDefault();
      if (!repeat) activate();
      return;
    }
    if (role === "checkbox" || role === "combobox") return;

    const nextKey = key === "ArrowRight" || (key === "ArrowDown" && role !== "tab");
    const previousKey = key === "ArrowLeft" || (key === "ArrowUp" && role !== "tab");
    if (!nextKey && !previousKey && key !== "Home" && key !== "End") return;
    const selector = `[role="${groupRoles[role]}"]`;
    const group = current.closest(selector);
    if (!group) return;
    const items = groupItems(group, role).filter((item) => item.getAttribute("aria-disabled") !== "true");
    const index = items.indexOf(current);
    if (index === -1) return;
    event.preventDefault();
    let nextIndex = (index + (nextKey ? 1 : -1) + items.length) % items.length;
    if (key === "Home") nextIndex = 0;
    if (key === "End") nextIndex = items.length - 1;
    const next = items[nextIndex];
    next.focus();
    if (role !== "option" && next !== current) next.click();
  };
  return { onKeyDown: handleKeyDown };
}
