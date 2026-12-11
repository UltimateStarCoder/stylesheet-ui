import { Table } from "@/components/ui/table";

export default function TeamDirectory() {
  return (
    <Table
      columns={[
        { key: "name", header: "Name", flex: 2 },
        { key: "role", header: "Role" },
      ]}
      data={[
        { id: "ada", name: "Ada Lovelace", role: "Owner" },
        { id: "grace", name: "Grace Hopper", role: "Editor" },
      ]}
      keyExtractor={(member) => member.id}
    />
  );
}
