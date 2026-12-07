import { forwardRef, useCallback, useState, type ComponentRef } from "react";
import {
  Platform,
  Pressable,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { createStyles } from "../../utils/use-styles";
import { androidDisclosureActions } from "../../utils/disclosure-actions";
import { webPressKeys, type PressKeyProps } from "../../utils/web-press-keys";
import { BottomSheet } from "./bottom-sheet";
import { ListItem } from "./list-item";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  testID?: string;
};

export type SelectProps = Omit<PressableProps, "children" | "style" | "onPress" | "onKeyDown"> & PressKeyProps & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (next: string) => void;
  options: SelectOption[];
  placeholder?: string;
  title?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const useStyles = createStyles((t) => ({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: t.spacing.sm,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    minHeight: 40,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  triggerPressed: { backgroundColor: t.colors.surfaceMuted },
  disabled: { opacity: 0.5 },
  value: {
    fontSize: t.typography.fontSize.md,
    lineHeight: t.typography.lineHeight.md,
    color: t.colors.foreground,
    flex: 1,
  },
  placeholder: { color: t.colors.foregroundMuted },
  chevron: { color: t.colors.foregroundMuted, fontSize: t.typography.fontSize.md },

  title: {
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.sm,
    fontSize: t.typography.fontSize.lg,
    fontWeight: "600" as const,
    color: t.colors.foreground,
  },
  selectedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: t.colors.primary,
  },
}));

export const Select = forwardRef<ComponentRef<typeof View>, SelectProps>(function Select(
  {
    value,
    defaultValue,
    onValueChange,
    options,
    placeholder = "Select…",
    title,
    disabled,
    style,
    onKeyDown,
    ...rest
  },
  ref,
) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [internal, setInternal] = useState<string | undefined>(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;
  const currentOption = options.find((o) => o.value === current);
  const triggerLabel = rest["aria-label"] ?? rest.accessibilityLabel ?? title ?? placeholder;
  const valueLabel = currentOption?.label ?? placeholder;
  const expanded = Platform.OS === "android" && disabled ? undefined : rest.accessibilityState?.expanded ?? open;
  const initialOption = currentOption && !currentOption.disabled ? currentOption : options.find((o) => !o.disabled);
  // The web Modal traps focus when it opens. Move from the backdrop to the
  // current option once the sheet mounts so arrow keys work immediately.
  const focusOption = useCallback((node: ComponentRef<typeof View> | null) => {
    if (node) requestAnimationFrame(() => node.focus());
  }, []);
  const openSheet = () => setOpen(true);

  const handleSelect = (next: string) => {
    if (!isControlled) setInternal(next);
    onValueChange?.(next);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        ref={ref}
        onPress={openSheet}
        {...webPressKeys("combobox", disabled, openSheet, onKeyDown)}
        disabled={disabled}
        accessibilityRole={Platform.OS === "ios" ? "button" : "combobox"}
        accessibilityLabel={triggerLabel}
        aria-expanded={expanded}
        aria-haspopup={Platform.OS === "web" ? "dialog" : undefined}
        accessibilityState={{ disabled, expanded }}
        accessibilityValue={valueLabel === triggerLabel ? undefined : { text: valueLabel }}
        style={({ pressed }) => [
          styles.trigger,
          pressed && !disabled && styles.triggerPressed,
          disabled && styles.disabled,
          style,
        ]}
        {...rest}
        {...androidDisclosureActions(open, disabled, setOpen, rest)}
      >
        <Text
          numberOfLines={1}
          style={[styles.value, !currentOption && styles.placeholder]}
        >
          {currentOption?.label ?? placeholder}
        </Text>
        <Text aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.chevron}>▾</Text>
      </Pressable>

      <BottomSheet visible={open} onClose={() => setOpen(false)} scrollable>
        {!!title && <Text accessibilityRole="header" style={styles.title}>{title}</Text>}
        <View accessibilityRole={Platform.OS === "web" ? "listbox" : undefined} accessibilityLabel={title}>
          {options.map((opt) => {
            const select = () => handleSelect(opt.value);
            const selected = opt.value === current;
            return (
              <ListItem
                key={opt.value}
                ref={Platform.OS === "web" && open && opt === initialOption ? focusOption : undefined}
                testID={opt.testID}
                title={opt.label}
                subtitle={opt.description}
                disabled={opt.disabled}
                accessibilityRole={Platform.OS === "web" ? "option" : "button"}
                accessibilityState={{ selected, disabled: opt.disabled }}
                aria-selected={selected}
                onPress={select}
                {...webPressKeys("option", opt.disabled, select)}
                right={selected ? <View style={styles.selectedDot} /> : undefined}
              />
            );
          })}
        </View>
      </BottomSheet>
    </>
  );
});
