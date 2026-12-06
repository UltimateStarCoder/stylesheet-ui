import { forwardRef, useState, type ComponentRef } from "react";
import {
  Image,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { useTheme } from "../../theme/use-theme";
import { createStyles } from "../../utils/use-styles";

export type AvatarSize = "sm" | "md" | "lg" | "xl";
export type AvatarShape = "circle" | "square";

export type AvatarProps = Omit<ViewProps, "style"> & {
  source?: ImageSourcePropType;
  name?: string;
  size?: AvatarSize;
  shape?: AvatarShape;
  style?: StyleProp<ViewStyle>;
};

const SIZE_PX: Record<AvatarSize, number> = {
  sm: 28,
  md: 36,
  lg: 48,
  xl: 64,
};

const SIZE_FONTSIZE_KEY: Record<AvatarSize, "xs" | "sm" | "lg" | "xl"> = {
  sm: "xs",
  md: "sm",
  lg: "lg",
  xl: "xl",
};

function getInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

const useStyles = createStyles((t) => ({
  // Static styles only. Width/height/borderRadius/fontSize depend on the
  // `size` and `shape` props, so they're applied inline at the call site.
  base: {
    backgroundColor: t.colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  image: { position: "absolute", width: "100%", height: "100%" },
  hiddenImage: { opacity: 0 },
  initials: {
    color: t.colors.primary,
    fontWeight: "600" as const,
  },
}));

export const Avatar = forwardRef<ComponentRef<typeof View>, AvatarProps>(function Avatar(
  { source, name, size = "md", shape = "circle", style, ...rest },
  ref,
) {
  const theme = useTheme();
  const styles = useStyles();
  const [errored, setErrored] = useState(false);
  const px = SIZE_PX[size];

  const borderRadius = shape === "circle" ? px / 2 : px * 0.2;
  const fontSize = theme.typography.fontSize[SIZE_FONTSIZE_KEY[size]];

  return (
    <View
      ref={ref}
      style={[styles.base, { width: px, height: px, borderRadius }, style]}
      {...rest}
    >
      {source != null && (
        <Image
          source={source}
          style={[styles.image, errored && styles.hiddenImage]}
          onError={() => setErrored(true)}
          onLoad={() => setErrored(false)}
        />
      )}
      {(source == null || errored) && (
        <Text style={[styles.initials, { fontSize }]}>{getInitials(name)}</Text>
      )}
    </View>
  );
});
