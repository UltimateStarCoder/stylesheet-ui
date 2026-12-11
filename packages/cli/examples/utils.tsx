import { Text } from "react-native";
import { createStyles } from "@/utils/use-styles";

const useStyles = createStyles((theme) => ({
  caption: { color: theme.colors.foregroundMuted, marginTop: theme.spacing.sm },
}));

export function Caption({ text }: { text: string }) {
  const styles = useStyles();
  return <Text style={styles.caption}>{text}</Text>;
}
