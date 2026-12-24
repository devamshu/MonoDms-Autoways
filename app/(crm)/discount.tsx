import { Redirect } from "expo-router";

// Discount requests are decided on Approval Request.
export default function DiscountScreen() {
  return <Redirect href="/(crm)/approvals" />;
}
