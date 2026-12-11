import { Skeleton } from "@/components/ui/skeleton";

export default function CoverPlaceholder() {
  return <Skeleton width="100%" height={160} radius={12} accessible accessibilityLabel="Loading cover" />;
}
