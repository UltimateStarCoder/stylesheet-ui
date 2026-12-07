import { type ComponentRef, forwardRef, type ReactNode } from "react";
import {
  Pressable,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useTheme } from "../../theme/use-theme";
import { createStyles } from "../../utils/use-styles";
import { webPressKeys, type PressKeyProps } from "../../utils/web-press-keys";

export type CheckboxSize = "sm" | "md" | "lg";

export type CheckboxProps = Omit<PressableProps, "children" | "style" | "onPress" | "onKeyDown"> & PressKeyProps & {
  checked: boolean;
  onCheckedChange?: (next: boolean) => void;
  label?: ReactNode;
  size?: CheckboxSize;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const SIZE_PX: Record<CheckboxSize, number> = { sm: 16, md: 20, lg: 24 };

const useStyles = createStyles((t) => ({
  // Static styles. Size-dependent width/height/borderRadius applied inline.
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  box: {
    borderRadius: t.radius.sm,
    borderWidth: 1.5,
    borderColor: t.colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.surface,
  },
  boxChecked: {
    backgroundColor: t.colors.primary,
    borderColor: t.colors.primary,
  },
  disabled: { opacity: 0.5 },
  label: {
    fontSize: t.typography.fontSize.md,
    lineHeight: t.typography.lineHeight.md,
    color: t.colors.foreground,
  },
}));

export const Checkbox = forwardRef<ComponentRef<typeof View>, CheckboxProps>(function Checkbox(
  { checked, onCheckedChange, label, size = "md", disabled, style, onKeyDown, ...rest },
  ref,
) {
  const theme = useTheme();
  const styles = useStyles();
  const px = SIZE_PX[size];
  const toggle = () => onCheckedChange?.(!checked);

  // The check mark is a CSS-style rotated rectangle — keeps the component
  // SVG-free, so it has no extra deps.
  const checkSize = px * 0.55;
  const checkStyle: ViewStyle = {
    width: checkSize * 0.55,
    height: checkSize,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: theme.colors.primaryForeground,
    transform: [{ rotate: "45deg" }, { translateY: -checkSize * 0.08 }],
  };

  return (
    <Pressable
      ref={ref}
      onPress={toggle}
      {...webPressKeys("checkbox", disabled, toggle, onKeyDown)}
      disabled={disabled}
      accessibilityRole="checkbox"
      aria-checked={rest.accessibilityState?.checked ?? checked}
      accessibilityState={{ checked, disabled }}
      style={[styles.row, disabled && styles.disabled, style]}
      {...rest}
    >
      <View style={[styles.box, { width: px, height: px }, checked && styles.boxChecked]}>
        {checked && <View style={checkStyle} />}
      </View>
      {!!label &&
        (typeof label === "string" ? (
          <Text style={styles.label}>{label}</Text>
        ) : (
          label
        ))}
    </Pressable>
  );
});
