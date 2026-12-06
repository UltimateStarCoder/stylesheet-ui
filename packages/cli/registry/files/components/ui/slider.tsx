import {
  forwardRef,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  PanResponder,
  Platform,
  View,
  type LayoutChangeEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { createStyles } from "../../utils/use-styles";

// Older React Native types did not include the keyboard event forwarded on web.
type SliderKeyEvent = ViewProps extends { onKeyDown?: (event: infer Event) => void }
  ? Event
  : NativeSyntheticEvent<{ key: string }>;

export type SliderProps = Omit<ViewProps, "children" | "style" | "onLayout" | "onKeyDown"> & {
  value: number;
  onValueChange: (next: number) => void;
  // Fires at the end of a drag or after a keyboard or assistive action.
  onSlidingComplete?: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  onKeyDown?: (event: SliderKeyEvent) => void;
};

const THUMB_PX = 22;
const TRACK_HEIGHT = 4;
const ADJUST_ACTIONS = [{ name: "increment" }, { name: "decrement" }] as const;

function adjustValue(value: number, min: number, max: number, step: number | undefined, direction: -1 | 1) {
  if (max <= min) return min;
  const current = Math.min(Math.max(value, min), max);
  if (!step || step <= 0) {
    // A continuous slider advances by one percent of its range.
    return Math.min(Math.max(current + direction * (max - min) / 100, min), max);
  }

  // Move to the next grid point in the chosen direction. The maximum is
  // reachable even when the final interval is shorter than a full step.
  const position = (current - min) / step;
  const nearest = Math.round(position);
  const onStep = Math.abs(position - nearest) <= Number.EPSILON * Math.max(1, Math.abs(position)) * 4;
  const grid = onStep ? nearest : position;
  const target = direction === 1 ? Math.floor(grid) + 1 : Math.ceil(grid) - 1;
  return Math.min(Math.max(min + target * step, min), max);
}

const useStyles = createStyles((t) => ({
  // Dynamic fill width and thumb left are applied inline; everything else
  // is static (constants + theme colors).
  root: {
    height: THUMB_PX,
    justifyContent: "center",
  },
  track: {
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: t.colors.surfaceMuted,
    width: "100%",
  },
  fill: {
    position: "absolute",
    left: 0,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: t.colors.primary,
  },
  thumb: {
    position: "absolute",
    width: THUMB_PX,
    height: THUMB_PX,
    borderRadius: THUMB_PX / 2,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.borderStrong,
    ...t.shadows.sm,
  },
  disabled: { opacity: 0.5 },
}));

export const Slider = forwardRef<ComponentRef<typeof View>, SliderProps>(function Slider(
  {
    value,
    onValueChange,
    onSlidingComplete,
    min = 0,
    max = 100,
    step,
    disabled,
    style,
    accessibilityActions,
    accessibilityState,
    accessibilityValue,
    onAccessibilityAction,
    onKeyDown,
    focusable,
    ...rest
  },
  ref,
) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  // Latest props captured for the PanResponder closure; pan handlers are
  // created once on mount, so we use refs to read fresh state inside them.
  const propsRef = useRef({ onValueChange, onSlidingComplete, min, max, step, width, disabled });
  propsRef.current = { onValueChange, onSlidingComplete, min, max, step, width, disabled };

  const pixelToValue = useCallback((px: number) => {
    const { min, max, step, width } = propsRef.current;
    if (px <= 0 || width <= 0 || max <= min) return min;
    if (px >= width) return max;

    const raw = min + (px / width) * (max - min);
    if (!step || step <= 0) return raw;

    // The last interval can be shorter than a full step.
    const lower = min + Math.floor((raw - min) / step) * step;
    const upper = Math.min(lower + step, max);
    return raw - lower < upper - raw ? lower : upper;
  }, []);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !propsRef.current.disabled,
        onMoveShouldSetPanResponder: () => !propsRef.current.disabled,
        onPanResponderGrant: (e) => {
          const next = pixelToValue(e.nativeEvent.locationX);
          propsRef.current.onValueChange(next);
        },
        onPanResponderMove: (e) => {
          const next = pixelToValue(e.nativeEvent.locationX);
          propsRef.current.onValueChange(next);
        },
        onPanResponderRelease: (e) => {
          const next = pixelToValue(e.nativeEvent.locationX);
          propsRef.current.onSlidingComplete?.(next);
        },
      }),
    [pixelToValue],
  );

  const range = max - min;
  const ratio = range > 0 ? Math.min(Math.max((value - min) / range, 0), 1) : 0;
  const fillWidth = width * ratio;
  const thumbLeft = fillWidth - THUMB_PX / 2;

  const onLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  };

  const commitAdjustment = (next: number) => {
    if (disabled || next === value) return;
    onValueChange(next);
    onSlidingComplete?.(next);
  };

  const handleAccessibilityAction: ViewProps["onAccessibilityAction"] = (event) => {
    onAccessibilityAction?.(event);
    const { actionName } = event.nativeEvent;
    if (event.isDefaultPrevented()) return;
    if (actionName === "increment" || actionName === "decrement") {
      commitAdjustment(adjustValue(value, min, max, step, actionName === "increment" ? 1 : -1));
    }
  };

  const handleKeyDown = (event: SliderKeyEvent) => {
    onKeyDown?.(event);
    if (disabled || event.isDefaultPrevented()) return;

    let next: number;
    switch (event.nativeEvent.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = adjustValue(value, min, max, step, 1);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = adjustValue(value, min, max, step, -1);
        break;
      case "Home":
        next = min;
        break;
      case "End":
        next = Math.max(min, max);
        break;
      default:
        return;
    }
    event.preventDefault();
    commitAdjustment(next);
  };

  const a11yValue = { min, max, now: value, ...accessibilityValue };
  // iOS derives its default percentage from now / (max - min), ignoring the minimum.
  if (Platform.OS === "ios" && a11yValue.text == null) {
    const { min, max, now } = a11yValue;
    a11yValue.text = (step !== undefined && step > 0) || max <= min
      ? now.toLocaleString(undefined, { maximumSignificantDigits: 15 })
      : Math.min(1, Math.max(0, (now - min) / (max - min))).toLocaleString(undefined, { style: "percent" });
  }
  const actions = accessibilityActions ?? [];
  const webProps = Platform.OS === "web" ? {
    "aria-disabled": disabled || accessibilityState?.disabled,
    "aria-valuemin": a11yValue.min,
    "aria-valuemax": a11yValue.max,
    "aria-valuenow": a11yValue.now,
    "aria-valuetext": a11yValue.text,
    onKeyDown: handleKeyDown,
  } : { onKeyDown };

  return (
    <View
      ref={ref}
      onLayout={onLayout}
      style={[styles.root, disabled && styles.disabled, style]}
      accessible
      accessibilityRole="adjustable"
      accessibilityValue={a11yValue}
      accessibilityState={{ ...accessibilityState, disabled: disabled || accessibilityState?.disabled }}
      accessibilityActions={disabled ? actions : [
        ...actions,
        ...ADJUST_ACTIONS.filter((action) => !actions.some(({ name }) => name === action.name)),
      ]}
      onAccessibilityAction={handleAccessibilityAction}
      focusable={focusable ?? (Platform.OS === "web" ? !disabled : undefined)}
      {...webProps}
      {...rest}
      {...responder.panHandlers}
    >
      <View pointerEvents="none" style={styles.track} />
      <View pointerEvents="none" style={[styles.fill, { width: fillWidth }]} />
      <View pointerEvents="none" style={[styles.thumb, { left: Math.max(0, thumbLeft) }]} />
    </View>
  );
});
