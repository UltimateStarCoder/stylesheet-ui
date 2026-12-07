import { Platform, type PressableProps } from "react-native";

type ActionProps = Pick<PressableProps, "accessibilityActions" | "onAccessibilityAction">;

// Android advertises an expand/collapse action from accessibilityState, but
// only dispatches that action to JS when it is explicitly registered.
export function androidDisclosureActions(
  expanded: boolean,
  disabled: boolean | undefined,
  setExpanded: (next: boolean) => void,
  props: ActionProps,
): ActionProps {
  if (Platform.OS !== "android" || disabled) return {};
  const name = expanded ? "collapse" : "expand";
  const actions = props.accessibilityActions ?? [];
  return {
    accessibilityActions: actions.some((action) => action.name === name) ? actions : [...actions, { name }],
    onAccessibilityAction: (event) => {
      props.onAccessibilityAction?.(event);
      if (!event.isDefaultPrevented() && event.nativeEvent.actionName === name) setExpanded(!expanded);
    },
  };
}
