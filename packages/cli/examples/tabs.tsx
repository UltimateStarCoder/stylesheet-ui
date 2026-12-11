import { Text } from "react-native";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export function ProfileTabs() {
  return (
    <Tabs defaultValue="profile">
      <TabsList>
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="activity">Activity</TabsTrigger>
      </TabsList>
      <TabsContent value="profile"><Text>Your profile</Text></TabsContent>
      <TabsContent value="activity"><Text>Recent activity</Text></TabsContent>
    </Tabs>
  );
}
