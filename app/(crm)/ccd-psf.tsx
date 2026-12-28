import { Redirect } from "expo-router";

// CCD is hidden until V2.
export default function CCDPsfPage() {
  return <Redirect href="/(crm)" />;
}
