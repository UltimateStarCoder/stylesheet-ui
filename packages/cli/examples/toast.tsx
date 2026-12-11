import { Button, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { toast, Toaster } from "@/components/ui/toast";

export default function NotificationPreview() {
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Button title="Preview notification" onPress={() => toast.show("Your weekly digest is ready.")} />
        {/* Mount one Toaster at your app root to receive notifications from any screen. */}
        <Toaster position="bottom" />
      </View>
    </SafeAreaProvider>
  );
}
