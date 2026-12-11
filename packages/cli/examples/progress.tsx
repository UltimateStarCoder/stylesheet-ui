import { Progress } from "@/components/ui/progress";

export default function UploadProgress({ percent = 40 }: { percent?: number }) {
  return <Progress accessibilityLabel="Upload progress" value={percent} />;
}
