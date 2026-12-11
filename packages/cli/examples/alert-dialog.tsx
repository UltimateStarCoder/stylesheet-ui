import { AlertDialog } from "@/components/ui/alert-dialog";

type Props = { visible: boolean; onKeep: () => void; onDiscard: () => void };

export function DiscardDraft({ visible, onKeep, onDiscard }: Props) {
  return (
    <AlertDialog visible={visible} title="Discard this draft?" destructive
      cancelLabel="Keep editing" confirmLabel="Discard" onCancel={onKeep} onConfirm={onDiscard} />
  );
}
