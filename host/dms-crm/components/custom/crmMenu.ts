import {
  BadgeCheck,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  Coins,
  type LucideIcon,
  Phone,
  Truck,
  Users,
} from "lucide-react-native";
import { QUEUES } from "../../app/approvals/queues";
import type { CrmPermissions } from "../../app/features/crm/permissions";

export interface MenuPage {
  id: string;
  title: string;
  short: string;
  path: string;
  Icon: LucideIcon;
  allowed: (perms: CrmPermissions) => boolean;
}

export const CRM_PAGES: MenuPage[] = [
  {
    id: "customer",
    title: "Inquiry",
    short: "Inquiry",
    path: "/(crm)/customer",
    Icon: ClipboardList,
    allowed: (p) => p.can("inquiry", "view"),
  },
  {
    id: "followup",
    title: "FollowUp",
    short: "FollowUp",
    path: "/(crm)/followup",
    Icon: Phone,
    allowed: (p) => p.can("followup", "view"),
  },
  {
    id: "booking",
    title: "Booking",
    short: "Booking",
    path: "/(crm)/booking",
    Icon: CalendarCheck,
    allowed: (p) => p.can("booking", "view"),
  },
  {
    id: "delivery",
    title: "Delivery",
    short: "Delivery",
    path: "/(crm)/delivery",
    Icon: Truck,
    allowed: (p) => p.can("sales", "view"),
  },
  {
    id: "customers",
    title: "Customers",
    short: "Customers",
    path: "/(crm)/customers",
    Icon: Users,
    allowed: (p) => p.can("inquiry", "view"),
  },
  {
    id: "approvals",
    title: "Approval Request",
    short: "Approvals",
    path: "/(crm)/approvals",
    Icon: ClipboardCheck,
    allowed: (p) => QUEUES.some((queue) => queue.allowed(p)),
  },
];

export const INCENTIVE_PAGES: MenuPage[] = [
  {
    id: "incentive",
    title: "Incentive Claim",
    short: "Claim",
    path: "/(crm)/incentive",
    Icon: Coins,
    allowed: () => true,
  },
  {
    id: "incentive-approval",
    title: "Incentive Approval",
    short: "Approval",
    path: "/(crm)/incentive-approval",
    Icon: BadgeCheck,
    allowed: (p) =>
      p.can("incentiveclaim", "can_approve_incentiveclaim") ||
      p.can("incentiveclaim", "can_mark_incentiveclaim_paid"),
  },
];
