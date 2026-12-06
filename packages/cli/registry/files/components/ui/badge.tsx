import { type ComponentRef, forwardRef, type ReactNode } from "react";
import {
  Text,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { createStyles } from "../../utils/use-styles";

export type BadgeVariant =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "destructive"
  | "outline";
export type BadgeSize = "sm" | "md";

export type BadgeProps = Omit<ViewProps, "children" | "style"> & {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  style?: StyleProp<ViewStyle>;
};

const useStyles = createStyles((t) => ({
  base: {
    flexDirection: "row",
    alignItems: "center",
    // `center`, not `flex-start`: shrinks to content in a column yet stays
    // vertically centered inside a row (e.g. ListItem's right slot).
    alignSelf: "center",
    borderRadius: t.radius.full,
    borderWidth: 1,
    borderColor: "transparent",
  },
  sm: { paddingVertical: 2, paddingHorizontal: t.spacing.sm },
  md: { paddingVertical: t.spacing.xs, paddingHorizontal: t.spacing.md },

  primary:     { backgroundColor: t.colors.primaryMuted },
  secondary:   { backgroundColor: t.colors.surfaceMuted, borderColor: t.colors.border },
  success:     { backgroundColor: t.colors.success },
  warning:     { backgroundColor: t.colors.warning },
  destructive: { backgroundColor: t.colors.destructive },
  outline:     { backgroundColor: "transparent", borderColor: t.colors.borderStrong },

  labelBase:   { fontWeight: "600" as const },
  labelSm:     { fontSize: t.typography.fontSize.xs, lineHeight: t.typography.lineHeight.xs },
  labelMd:     { fontSize: t.typography.fontSize.sm, lineHeight: t.typography.lineHeight.sm },

  primaryLabel:     { color: t.colors.primary },
  secondaryLabel:   { color: t.colors.foreground },
  successLabel:     { color: t.colors.primaryForeground },
  warningLabel:     { color: t.colors.primaryForeground },
  destructiveLabel: { color: t.colors.destructiveForeground },
  outlineLabel:     { color: t.colors.foreground },
}));

export const Badge = forwardRef<ComponentRef<typeof View>, BadgeProps>(function Badge(
  { children, variant = "primary", size = "md", style, ...rest },
  ref,
) {
  const styles = useStyles();
  return (
    <View
      ref={ref}
      style={[
        styles.base,
        size === "sm" ? styles.sm : styles.md,
        styles[variant],
        style,
      ]}
      {...rest}
    >
      <Text
        style={[
          styles.labelBase,
          size === "sm" ? styles.labelSm : styles.labelMd,
          styles[`${variant}Label` as const],
        ]}
      >
        {children}
      </Text>
    </View>
  );
});
