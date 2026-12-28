import { usePathname, useRouter } from "expo-router";
import { ArrowLeft, Funnel, Menu } from "lucide-react-native";
import { Platform, TouchableOpacity, View } from "react-native";
import { Text, XStack } from "tamagui";
import { useSidebar } from "./sideBarContext";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/playground": "Customer",
  "/explore": "CCD",
  "/discount": "Discount Request",
  "/customer": "Inquiry",
  "/customers": "Customers",
  "/followup": "FollowUp",
  "/booking": "Booking",
  "/delivery": "Delivery",
  "/approvals": "Approval Request",
  "/exchange": "Exchange Vehicle",
  "/incentive": "Incentive Claim",
  "/incentive-approval": "Incentive Approval",
  "/documents": "Documents",
  "/orders": "Orders",
  "/setting": "Settings",
  "/ccd-inquiry": "CCD Inquiry",
  "/ccd-retail": "CCD Retail",
  "/ccd-psf": "CCD PSF",
  "/profile/personalInformation": "Personal Information",
  "/profile/loginAndSecurity": "Login & Security",
};

const BACK_ROUTES = [
  "/profile/personalInformation",
  "/profile/loginAndSecurity",
];

interface NavbarProps {
  onFilterPress?: () => void;
  activeFilterCount?: number;
  showFilter?: boolean;
}

export function Navbar({
  onFilterPress,
  activeFilterCount = 0,
  showFilter,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { openSidebar } = useSidebar();

  const normalizedPathname = pathname.startsWith("/(crm)")
    ? pathname.replace("/(crm)", "")
    : pathname;

  const title =
    ROUTE_TITLES[pathname] ?? ROUTE_TITLES[normalizedPathname] ?? "Dashboard";
  const showBack =
    BACK_ROUTES.includes(pathname) || BACK_ROUTES.includes(normalizedPathname);
  const hasFilters = showFilter !== undefined ? showFilter : false;

  return (
    <XStack
      backgroundColor="$primary"
      height={Platform.OS === "ios" ? 120 : 105}
      paddingHorizontal="$4"
      alignItems="center"
      gap="$4"
    >
      {showBack ? (
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <ArrowLeft size={24} color="#fff" />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          onPress={openSidebar}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Menu size={26} color="#fff" />
        </TouchableOpacity>
      )}

      <Text
        flex={1}
        fontSize={24}
        fontWeight="700"
        color="white"
        numberOfLines={1}
      >
        {title}
      </Text>

      {!showBack && hasFilters && (
        <TouchableOpacity
          onPress={onFilterPress}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={{ position: "relative" }}
        >
          <Funnel size={22} color="#fff" />
          {activeFilterCount > 0 && (
            <View
              style={{
                position: "absolute",
                top: -6,
                right: -12,
                backgroundColor: "$error",
                borderRadius: 10,
                minWidth: 18,
                height: 18,
                justifyContent: "center",
                alignItems: "center",
                paddingHorizontal: 4,
              }}
            >
              <Text
                style={{
                  color: "white",
                  fontSize: 10,
                  fontWeight: "bold",
                }}
              >
                {activeFilterCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      )}
    </XStack>
  );
}
