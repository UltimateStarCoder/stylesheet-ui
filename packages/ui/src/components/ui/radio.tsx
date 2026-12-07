import {
  type ComponentRef,
  createContext,
  forwardRef,
  useContext,
  type ReactNode,
} from "react";
import {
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

export type RadioSize = "sm" | "md" | "lg";

type RadioGroupContextValue = {
  value: string | null;
  onValueChange: (next: string) => void;
  disabled?: boolean;
};

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

function useRadioGroup(): RadioGroupContextValue {
  const ctx = useContext(RadioGroupContext);
  if (!ctx) {
    throw new Error("<Radio> must be rendered inside <RadioGroup>.");
  }
  return ctx;
}

const useGroupStyles = createStyles((t) => ({
  group: { gap: t.spacing.sm },
}));

const useRadioStyles = createStyles((t) => ({
  // Size-dependent width/height/borderRadius applied inline.
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  outer: {
    borderWidth: 1.5,
    borderColor: t.colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.surface,
  },
  outerChecked: { borderColor: t.colors.primary },
  inner: { backgroundColor: t.colors.primary },
  disabled: { opacity: 0.5 },
  label: {
    fontSize: t.typography.fontSize.md,
    lineHeight: t.typography.lineHeight.md,
    color: t.colors.foreground,
  },
}));

export type RadioGroupProps = Omit<ViewProps, "children"> & {
  value: string | null;
  onValueChange: (next: string) => void;
  disabled?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function RadioGroup({
  value,
  onValueChange,
  disabled,
  children,
  style,
  ...rest
}: RadioGroupProps) {
  const styles = useGroupStyles();
  const groupRef = useWebGroupTabStop("radio");
  return (
    <RadioGroupContext value={{ value, onValueChange, disabled }}>
      <View ref={groupRef} accessibilityRole="radiogroup" style={[styles.group, style]} {...rest}>
        {children}
      </View>
    </RadioGroupContext>
  );
}

export type RadioProps = Omit<PressableProps, "children" | "style" | "onPress" | "onKeyDown"> & PressKeyProps & {
  value: string;
  label?: ReactNode;
  size?: RadioSize;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const SIZE_PX: Record<RadioSize, number> = { sm: 16, md: 20, lg: 24 };

export const Radio = forwardRef<ComponentRef<typeof View>, RadioProps>(function Radio(
  { value, label, size = "md", disabled, style, onKeyDown, ...rest },
  ref,
) {
  const styles = useRadioStyles();
  const group = useRadioGroup();
  const px = SIZE_PX[size];
  const isChecked = group.value === value;
  const isDisabled = disabled || group.disabled;
  const select = () => group.onValueChange(value);

  return (
    <Pressable
      ref={ref}
      onPress={select}
      {...webPressKeys("radio", isDisabled, select, onKeyDown)}
      disabled={isDisabled}
      accessibilityRole="radio"
      aria-checked={rest.accessibilityState?.checked ?? isChecked}
      accessibilityState={{ checked: isChecked, disabled: isDisabled }}
      style={[styles.row, isDisabled && styles.disabled, style]}
      {...rest}
    >
      <View
        style={[
          styles.outer,
          { width: px, height: px, borderRadius: px / 2 },
          isChecked && styles.outerChecked,
        ]}
      >
        {isChecked && (
          <View
            style={[
              styles.inner,
              { width: px * 0.5, height: px * 0.5, borderRadius: px * 0.25 },
            ]}
          />
        )}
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
