import { useCallback, useEffect, useState } from "react";
import { TouchableOpacity } from "react-native";
import { Check } from "lucide-react-native";
import { Card, Spinner, Text, XStack, YStack, useTheme } from "tamagui";
import { useSlideOpen } from "../../../../components/auth/slideOpen";
import { ScreenScrollView } from "../../../../components/workspace/screen-scroll-view";
import { Badge } from "../../components/custom/badge";
import { ActionButton } from "../../components/custom/crm/panel";
import { ViewFilter } from "../../components/custom/filter/viewFilter";
import { toast } from "../../components/custom/toast";
import { crmApi, errorText } from "../features/crm/api";
import { useCrmPermissions } from "../features/crm/permissions";
import { formatNpr } from "../utils/format/format";
import {
  ClaimDetail,
  ClaimStatusBadge,
  claimNumber,
  claimSales,
  claimType,
  type IncentiveClaim,
} from "./claims";
import { formatDay } from "../utils/format/date";
import { useOpenInquiry } from "../customer/viewDetail/useOpenInquiry";

interface EligibleSale {
  id: number;
  inquiry_no: string | null;
  customer_name: string | null;
  vehicles_count: number;
  delivery_date: string | null;
  incentive_amount: number | null;
  is_eligible: boolean;
}

interface Stats {
  total_eligible_sales_orders: number;
  total_eligible_incentive: number;
  total_claimed: number;
}

const TABS = [
  { key: "eligible", label: "Eligible Sales" },
  { key: "my-claims", label: "My Claims" },
  { key: "history", label: "Claim History" },
];

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card flex={1} padding="$3" borderWidth={1} borderColor="$outline">
      <Text fontSize="$2" color="$secondaryText">
        {label}
      </Text>
      <Text fontSize="$4" fontWeight="700" color="$color">
        {value}
      </Text>
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <Text color="$secondaryText" textAlign="center" padding="$8">
      {text}
    </Text>
  );
}

export function IncentiveClaimScreen() {
  const theme = useTheme();
  const { open } = useSlideOpen();
  const { can } = useCrmPermissions();
  const openInquiry = useOpenInquiry();
  const [tab, setTab] = useState("eligible");
  const [stats, setStats] = useState<Stats | null>(null);
  const [sales, setSales] = useState<EligibleSale[]>([]);
  const [current, setCurrent] = useState<IncentiveClaim[]>([]);
  const [history, setHistory] = useState<IncentiveClaim[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [nextStats, nextSales, mine, past] = await Promise.all([
        crmApi.get<Stats>("/crm/incentive-claim/my-stats/"),
        crmApi.get<EligibleSale[]>("/crm/incentive-claim/eligible-sales/"),
        crmApi.list<IncentiveClaim>("/crm/incentive-claim/my-claims/", {
          status__in: "pending,approved",
        }),
        crmApi.list<IncentiveClaim>("/crm/incentive-claim/my-claims/", {
          status__in: "rejected,paid",
        }),
      ]);
      setStats(nextStats);
      setSales(nextSales ?? []);
      setCurrent(mine.results);
      setHistory(past.results);
      setSelected([]);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const total = sales
    .filter((sale) => selected.includes(sale.id))
    .reduce((sum, sale) => sum + (sale.incentive_amount ?? 0), 0);

  const toggle = (id: number) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const submit = async () => {
    setSubmitting(true);
    try {
      await crmApi.send("/crm/incentive-claim/", { sales: selected });
      toast.success("Incentive claim submitted and pending approval");
      await load();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSubmitting(false);
    }
  };

  const claims = tab === "my-claims" ? current : history;

  return (
    <YStack flex={1} backgroundColor="$background">
      <ViewFilter
        groups={[
          {
            id: "view",
            label: "Show",
            options: TABS,
            value: tab,
            defaultValue: "eligible",
            onChange: setTab,
          },
        ]}
      />
      <ScreenScrollView onRefresh={load}>
        <YStack gap="$3">
          <XStack gap="$2">
            <StatCard
              label="Eligible Sales"
              value={String(stats?.total_eligible_sales_orders ?? "—")}
            />
            <StatCard
              label="Total Claimed"
              value={String(stats?.total_claimed ?? "—")}
            />
            <StatCard
              label="Eligible Incentive"
              value={formatNpr(stats?.total_eligible_incentive)}
            />
          </XStack>

          {loading ? (
            <Spinner size="large" color="$primary" padding="$8" />
          ) : error ? (
            <YStack gap="$3">
              <Empty text={error} />
              <ActionButton
                label="Retry"
                tone="outline"
                onPress={() => {
                  setLoading(true);
                  load();
                }}
              />
            </YStack>
          ) : tab === "eligible" ? (
            <>
              {selected.length > 0 ? (
                <Card padding="$3" borderWidth={1} borderColor="$primary">
                  <YStack gap="$2">
                    <Text color="$color" fontWeight="600">
                      {selected.length} sale{selected.length > 1 ? "s" : ""}{" "}
                      selected · {formatNpr(total)}
                    </Text>
                    <ActionButton
                      label="Submit Claim"
                      loading={submitting}
                      onPress={submit}
                    />
                    <ActionButton
                      label="Clear Selection"
                      tone="outline"
                      disabled={submitting}
                      onPress={() => setSelected([])}
                    />
                  </YStack>
                </Card>
              ) : null}
              {sales.length === 0 ? <Empty text="No eligible sales" /> : null}
              {sales.map((sale) => {
                const checked = selected.includes(sale.id);
                return (
                  <TouchableOpacity
                    key={sale.id}
                    activeOpacity={0.8}
                    disabled={!sale.is_eligible || submitting}
                    onPress={() => toggle(sale.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked,
                      disabled: !sale.is_eligible,
                    }}
                  >
                    <Card
                      padding="$3"
                      borderWidth={1}
                      borderColor={checked ? "$primary" : "$outline"}
                    >
                      <XStack gap="$3">
                        <XStack
                          width={22}
                          height={22}
                          borderRadius={6}
                          borderWidth={1}
                          borderColor={
                            sale.is_eligible ? "$primary" : "$outline"
                          }
                          backgroundColor={checked ? "$primary" : "transparent"}
                          alignItems="center"
                          justifyContent="center"
                        >
                          {checked ? (
                            <Check size={14} color={theme.white?.val} />
                          ) : null}
                        </XStack>
                        <YStack flex={1} gap="$1">
                          <Text fontWeight="700" color="$color">
                            {sale.inquiry_no || `Sale #${sale.id}`}
                          </Text>
                          <Text fontSize="$3" color="$color">
                            {sale.customer_name || "—"}
                          </Text>
                          <Text fontSize="$3" color="$secondaryText">
                            {sale.vehicles_count} vehicle(s) ·{" "}
                            {formatDay(sale.delivery_date)}
                          </Text>
                          <Text fontSize="$3" fontWeight="600" color="$color">
                            {formatNpr(sale.incentive_amount)}
                          </Text>
                          <Badge
                            label={
                              sale.is_eligible ? "Eligible" : "Pending Delivery"
                            }
                            variant={sale.is_eligible ? "success" : "warning"}
                          />
                        </YStack>
                        {can("sales", "view") ? (
                          <Text
                            color="$primary"
                            fontWeight="600"
                            onPress={() =>
                              openInquiry(async () => {
                                const detail = await crmApi.get(
                                  `/crm/sales/${sale.id}/`,
                                );
                                return detail?.inquiry;
                              })
                            }
                          >
                            View
                          </Text>
                        ) : null}
                      </XStack>
                    </Card>
                  </TouchableOpacity>
                );
              })}
            </>
          ) : (
            <>
              {claims.length === 0 ? <Empty text="No claims found" /> : null}
              {claims.map((claim) => (
                <TouchableOpacity
                  key={claim.id}
                  activeOpacity={0.8}
                  onPress={() =>
                    open(<ClaimDetail claim={claim} />, "Incentive Claim")
                  }
                >
                  <Card padding="$3" borderWidth={1} borderColor="$outline">
                    <YStack gap="$1">
                      <XStack justifyContent="space-between">
                        <Text fontWeight="700" color="$color">
                          {claimNumber(claim)}
                        </Text>
                        <ClaimStatusBadge status={claim.status} />
                      </XStack>
                      <Text fontSize="$3" color="$secondaryText">
                        {claimType(claim)} · {formatDay(claim.created_at)}
                      </Text>
                      <Text
                        fontSize="$3"
                        color="$secondaryText"
                        numberOfLines={2}
                      >
                        {claimSales(claim)}
                      </Text>
                      <Text fontWeight="600" color="$color">
                        {formatNpr(claim.total_incentive)}
                      </Text>
                    </YStack>
                  </Card>
                </TouchableOpacity>
              ))}
            </>
          )}
        </YStack>
      </ScreenScrollView>
    </YStack>
  );
}
