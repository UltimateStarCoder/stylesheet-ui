import { Fragment } from "react";
import { ScrollView, Text } from "react-native";
import { Link } from "expo-router";
import { Card, createStyles } from "@stylesheet-ui/ui";
import { componentGroups } from "../../../component-catalog";

const useStyles = createStyles((t) => ({
  container: {
    padding: t.spacing.lg,
    gap: t.spacing.md,
    backgroundColor: t.colors.background,
    flexGrow: 1,
  },
  title: {
    fontSize: t.typography.fontSize.md,
    fontWeight: "600",
    color: t.colors.foreground,
  },
  blurb: {
    marginTop: t.spacing.xs,
    color: t.colors.foregroundMuted,
    fontSize: t.typography.fontSize.sm,
  },
  groupHeader: {
    marginTop: t.spacing.sm,
    fontSize: t.typography.fontSize.sm,
    fontWeight: "700",
    color: t.colors.foregroundMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
}));

export default function ComponentsIndex() {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.container}>
      {componentGroups.map((group) => (
        <Fragment key={group.label}>
          <Text style={styles.groupHeader}>{group.label}</Text>
          {group.entries.map((e) => (
            <Link key={e.href} href={e.href} asChild>
              <Card pressable testID={`component-card-${e.href.split("/").pop()}`}>
                <Text style={styles.title}>{e.name}</Text>
                <Text style={styles.blurb}>{e.blurb}</Text>
              </Card>
            </Link>
          ))}
        </Fragment>
      ))}
    </ScrollView>
  );
}
