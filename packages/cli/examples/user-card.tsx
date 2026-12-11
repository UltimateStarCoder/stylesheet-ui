import { UserCard } from "@/components/ui/user-card";

type Props = { name: string; email: string; signOut: () => void };

export function Profile({ name, email, signOut }: Props) {
  return <UserCard name={name} email={email} onSignOut={signOut} />;
}
