import { useState } from "react";
import { Button } from "react-native";
import { Modal } from "@/components/ui/modal";

export function DeliveryDetails() {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Button title="Delivery details" onPress={() => setVisible(true)} />
      <Modal visible={visible} title="Standard delivery" onClose={() => setVisible(false)}>
        <Button title="Done" onPress={() => setVisible(false)} />
      </Modal>
    </>
  );
}
