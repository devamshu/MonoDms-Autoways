import type { LucideIcon } from "lucide-react-native";
import { InfoCard } from "../crm/detail";

interface DetailCardProps {
  title: string;
  icon?: LucideIcon;
  rows?: { label?: string; value: React.ReactNode; valueColor?: string }[];
  children?: React.ReactNode;
}

export function DetailCard({ title, icon, rows, children }: DetailCardProps) {
  return (
    <InfoCard
      title={title}
      icon={icon}
      rows={rows?.map((row) => [row.label ?? "", row.value, row.valueColor])}
    >
      {children}
    </InfoCard>
  );
}
