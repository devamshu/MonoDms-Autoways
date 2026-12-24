import type { LucideIcon } from "lucide-react-native";
import { InfoCard } from "../crm/detail";

interface UserDetailCardProps {
  title: string;
  icon?: LucideIcon;
  rows?: { label?: string; value: string }[];
  children?: React.ReactNode;
}

export function UserDetailCard({
  title,
  icon,
  rows,
  children,
}: UserDetailCardProps) {
  return (
    <InfoCard
      title={title}
      icon={icon}
      rows={rows?.map((row) => [row.label ?? "", row.value])}
    >
      {children}
    </InfoCard>
  );
}
