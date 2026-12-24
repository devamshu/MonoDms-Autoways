import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, TouchableOpacity } from "react-native";
import { Button, Text, XStack, YStack } from "tamagui";
import { useAppDispatch } from "../../../../../app/features/hooks";
import {
  Dropdown,
  type DropdownOption,
} from "../../../components/custom/dropdown";
import { AppInput } from "../../../components/custom/input";
import { GenericModal } from "../../../components/custom/model/genericModal";
import { RadioGroup } from "../../../components/custom/radioGroup";
import { toast } from "../../../components/custom/toast";
import { crmApi, errorText } from "../../features/crm/api";
import { bookInquiry } from "../../features/customer/store/customer.thunks";
import type { UploadFile } from "../../features/customer/types";
import { masterApi } from "../../features/master/api/master.api";
import type { DmsVehicle, MasterOption } from "../../features/master/types";
import { formatNpr } from "../../utils/format/format";
import { Field, FileField, pickImage } from "./fileField";

// Mirrors the Book drawer in web CRM/Inquiry. POST /crm/inquiry/{id}/book/ is
// the only step that turns a lead into a deal.

const COVERED_BY_OPTIONS = [
  { label: "Company", value: "company" },
  { label: "Customer", value: "customer" },
];

// The backend has no "is_bank" flag, so bank-related modes are matched by name
// — same list as web.
const BANK_RELATED_PAYMENT_MODES = new Set([
  "bank transfer",
  "bank finance",
  "letter of credit",
]);

interface Line {
  key: number;
  vehicle: string;
  variant: string;
  color: string;
  year: string;
  quantity: string;
  unitPrice: string;
  discount: string;
}

interface ExchangeEntry {
  name: string;
  model_year: string;
  valuation_amount: string;
  registration_number: string;
  bluebook_image: UploadFile | null;
}

let lineKey = 0;
const emptyLine = (patch: Partial<Line> = {}): Line => ({
  key: ++lineKey,
  vehicle: "",
  variant: "",
  color: "",
  year: "",
  quantity: "1",
  unitPrice: "",
  discount: "",
  ...patch,
});

const text = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value);

/** Whole amounts come back as "3000000.00"; show them without the decimals. */
const amount = (value: unknown): string =>
  value === null || value === undefined || value === ""
    ? ""
    : String(Number(value));

const yearOf = (value: unknown): string => text(value).slice(0, 4);

const unique = (rows: { id: number; name: string }[]): DropdownOption[] => [
  ...new Map(
    rows.map((row) => [row.id, { label: row.name, value: String(row.id) }]),
  ).values(),
];

/**
 * The booking's lines carry the DMS-vehicle id, but `book/` expects the master
 * vehicle id, so resolve it before prefilling.
 */
async function prefillLines(detail: any): Promise<Line[]> {
  const inquired: any[] = detail.vehicle_details ?? [];
  const booked: any[] = detail.deal_line_items ?? [];

  if (!booked.length) {
    const lines = inquired.map((v) =>
      emptyLine({
        vehicle: text(v.vehicle),
        variant: text(v.variant),
        color: text(v.color),
        year: yearOf(v.manufacturing_year),
      }),
    );
    return lines.length ? lines : [emptyLine()];
  }

  return Promise.all(
    booked.map(async (line) => {
      // Variants are shared between models, so only the exact unit will do.
      const match = inquired.find((v) => v.id === line.vehicle);
      let vehicle = match?.vehicle;
      if (!vehicle) {
        const dms = await crmApi.get<any>(`/dms-vehicle/${line.vehicle}/`);
        vehicle = dms?.vehicle?.id ?? dms?.vehicle;
      }
      return emptyLine({
        vehicle: text(vehicle),
        variant: text(line.variant),
        color: text(line.color),
        year: yearOf(line.manufacturing_year),
        quantity: text(line.quantity),
        unitPrice: amount(line.unit_price),
        discount: Number(line.discount_per_unit)
          ? amount(line.discount_per_unit)
          : "",
      });
    }),
  );
}

/** Customer price of the DMS vehicle matching a line's spec, or "". */
const cataloguePrice = (
  rows: DmsVehicle[],
  { variant, color, year }: Pick<Line, "variant" | "color" | "year">,
): string =>
  amount(
    rows.find(
      (d) =>
        String(d.variant.id) === variant &&
        String(d.color.id) === color &&
        yearOf(d.manufacturing_year) === year,
    )?.vehicle_price?.[0]?.customer_price,
  );

function LineCard({
  line,
  index,
  vehicles,
  catalog,
  onChange,
  onRemove,
}: {
  line: Line;
  index: number;
  vehicles: MasterOption[];
  catalog?: DmsVehicle[];
  onChange: (patch: Partial<Line>) => void;
  onRemove?: () => void;
}) {
  const rows = catalog ?? [];
  const variants = unique(rows.map((d) => d.variant));
  const inVariant = rows.filter((d) => String(d.variant.id) === line.variant);
  const colors = unique(inVariant.map((d) => d.color));
  const inColor = inVariant.filter((d) => String(d.color.id) === line.color);
  const years = [
    ...new Set(
      inColor.map((d) => yearOf(d.manufacturing_year)).filter(Boolean),
    ),
  ].map((year) => ({ label: year, value: year }));

  /** A spec change resets the price to the catalogue price, when there is one. */
  const chooseYear = (year: string) =>
    onChange({
      year,
      unitPrice: cataloguePrice(rows, { ...line, year }),
    });

  return (
    <YStack
      gap="$3"
      padding="$3"
      borderWidth={1}
      borderColor="$outline"
      borderRadius={12}
    >
      <XStack justifyContent="space-between" alignItems="center">
        <Text fontSize="$3" fontWeight="600" color="$color">
          Vehicle {index + 1}
        </Text>
        {onRemove ? (
          <TouchableOpacity onPress={onRemove} hitSlop={8}>
            <Text color="$error" fontSize="$3" fontWeight="600">
              Remove
            </Text>
          </TouchableOpacity>
        ) : null}
      </XStack>

      <Dropdown
        label="Vehicle"
        required
        placeholder="Select vehicle"
        options={vehicles.map((v) => ({ label: v.name, value: String(v.id) }))}
        value={line.vehicle}
        onChange={(vehicle) =>
          onChange({ vehicle, variant: "", color: "", year: "", unitPrice: "" })
        }
      />
      <Dropdown
        label="Variant"
        required
        placeholder={line.vehicle ? "Select variant" : "Select vehicle first"}
        options={variants}
        value={line.variant}
        onChange={(variant) =>
          onChange({ variant, color: "", year: "", unitPrice: "" })
        }
        loading={!!line.vehicle && !catalog}
        disabled={!line.vehicle}
      />
      <Dropdown
        label="Color"
        required
        placeholder={line.variant ? "Select color" : "Select variant first"}
        options={colors}
        value={line.color}
        onChange={(color) => onChange({ color, year: "", unitPrice: "" })}
        disabled={!line.variant}
      />
      <Dropdown
        label="Model Year"
        required
        placeholder={line.color ? "Select year" : "Select color first"}
        options={years}
        value={line.year}
        onChange={chooseYear}
        disabled={!line.color}
      />
      <Field label="Quantity" required>
        <AppInput
          keyboardType="numeric"
          value={line.quantity}
          onChangeText={(quantity) => onChange({ quantity })}
        />
      </Field>
      <Field label="Unit Price" required>
        <AppInput
          placeholder="Price per vehicle (NPR)"
          keyboardType="numeric"
          value={line.unitPrice}
          onChangeText={(unitPrice) => onChange({ unitPrice })}
        />
      </Field>
      <Field label="Discount Per Unit">
        <AppInput
          placeholder="Leave empty for no discount"
          keyboardType="numeric"
          value={line.discount}
          onChangeText={(discount) => onChange({ discount })}
        />
      </Field>
    </YStack>
  );
}

export function BookForm({
  inquiryId,
  onDone,
}: {
  inquiryId: string;
  onDone: () => void;
}) {
  const dispatch = useAppDispatch();
  const [detail, setDetail] = useState<any>(null);
  const [discountPending, setDiscountPending] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [vehicles, setVehicles] = useState<MasterOption[]>([]);
  const [paymentModes, setPaymentModes] = useState<MasterOption[]>([]);
  const [catalogs, setCatalogs] = useState<Record<string, DmsVehicle[]>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [form, setForm] = useState({
    deal_amount: "",
    booking_amount: "",
    credit_period_days: "",
    payment_mode: "",
    bank: "",
    notes: "",
    insurance_covered_by: "",
    insurance_company_name: "",
    road_tax_covered_by: "",
    route_permit_covered_by: "",
    pan_vat_no: "",
  });
  // Until the user types a deal amount of their own, it follows the lines.
  const [dealEdited, setDealEdited] = useState(false);
  const [document, setDocument] = useState<UploadFile | null>(null);
  const [exchanges, setExchanges] = useState<ExchangeEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  const setExchange = (index: number, patch: Partial<ExchangeEntry>) =>
    setExchanges((prev) =>
      prev.map((e, i) => (i === index ? { ...e, ...patch } : e)),
    );

  useEffect(() => {
    let active = true;
    setLoadError("");
    Promise.all([
      crmApi.get<any>(`/crm/inquiry/${inquiryId}/`),
      masterApi.fetchVehicles(),
      masterApi.fetchPaymentModes(),
      // Advisory only, so a failure here must not block the form.
      crmApi
        .get<any>(`/crm/inquiry/${inquiryId}/discount_requests/`)
        .catch(() => []),
    ])
      .then(async ([inquiry, vehicleRes, modeRes, discounts]) => {
        const prefilled = await prefillLines(inquiry);
        if (!active) return;
        setVehicles(vehicleRes.data ?? []);
        setPaymentModes(modeRes.data ?? []);
        setLines(prefilled);
        const booking = inquiry.active_booking_detail;
        if (booking) {
          setDealEdited(true);
          setForm({
            deal_amount: amount(inquiry.deal_amount),
            booking_amount: amount(inquiry.booking_amount),
            credit_period_days: text(inquiry.credit_period_days),
            payment_mode: text(booking.payment_mode),
            bank: text(booking.bank),
            notes: text(booking.booking_note),
            insurance_covered_by: text(inquiry.insurance_covered_by),
            insurance_company_name: text(inquiry.insurance_company_name),
            road_tax_covered_by: text(inquiry.road_tax_covered_by),
            route_permit_covered_by: text(inquiry.route_permit_covered_by),
            pan_vat_no: text(inquiry.pan_vat_no),
          });
        }
        // `book/` replaces the exchange vehicles with whatever is sent, so
        // they must be carried over. Bluebook images have to be re-attached.
        setExchanges(
          (inquiry.exchange_vehicles ?? []).map((ev: any) => ({
            name: text(ev.name),
            model_year: text(ev.model_year),
            valuation_amount: amount(ev.valuation_amount),
            registration_number: text(ev.registration_number),
            bluebook_image: null,
          })),
        );
        const requests: any[] = Array.isArray(discounts)
          ? discounts
          : (discounts?.results ?? []);
        setDiscountPending(requests.some((r) => r.status === "pending"));
        setDetail(inquiry);
      })
      .catch((error) => active && setLoadError(errorText(error)));
    return () => {
      active = false;
    };
  }, [inquiryId, attempt]);

  // One `/dms-vehicle/` catalogue per chosen vehicle drives variant/color/year.
  const vehicleIds = lines.map((line) => line.vehicle).join(",");
  useEffect(() => {
    for (const id of new Set(vehicleIds.split(",").filter(Boolean))) {
      if (catalogs[id]) continue;
      masterApi.fetchDmsVehiclesByVehicleId(id).then((res) => {
        if (res.success) {
          const rows = res.data ?? [];
          setCatalogs((prev) => ({ ...prev, [id]: rows }));
          // Lines prefilled from the lead arrive without a price.
          setLines((prev) =>
            prev.map((line) =>
              line.vehicle !== id || line.unitPrice
                ? line
                : { ...line, unitPrice: cataloguePrice(rows, line) },
            ),
          );
        } else {
          toast.error(res.message ?? "Failed to load vehicle options");
        }
      });
    }
  }, [vehicleIds, catalogs]);

  const totals = useMemo(() => {
    let gross = 0;
    let discount = 0;
    for (const line of lines) {
      const quantity = Number(line.quantity) || 0;
      gross += quantity * (Number(line.unitPrice) || 0);
      discount += quantity * (Number(line.discount) || 0);
    }
    return { gross, discount, net: gross - discount };
  }, [lines]);

  const dealAmount = dealEdited
    ? form.deal_amount
    : totals.net > 0
      ? String(totals.net)
      : "";

  const isBankRelated = BANK_RELATED_PAYMENT_MODES.has(
    paymentModes
      .find((m) => String(m.id) === form.payment_mode)
      ?.name.trim()
      .toLowerCase() ?? "",
  );

  const validate = (): string | null => {
    for (const [index, line] of lines.entries()) {
      const name = `Vehicle ${index + 1}`;
      if (!line.vehicle || !line.variant || !line.color || !line.year) {
        return `${name}: select vehicle, variant, color and model year`;
      }
      if (!/^\d+$/.test(line.quantity) || Number(line.quantity) < 1) {
        return `${name}: quantity must be a positive whole number`;
      }
      if (!(Number(line.unitPrice) > 0))
        return `${name}: unit price is required`;
      const discount = Number(line.discount || 0);
      if (!(discount >= 0) || discount >= Number(line.unitPrice)) {
        return `${name}: discount must be less than the unit price`;
      }
    }
    const deal = Number(dealAmount);
    const booking = Number(form.booking_amount);
    if (!(deal > 0)) return "Deal amount is required and must be positive";
    if (!(booking > 0))
      return "Booking amount is required and must be positive";
    if (booking > deal) return "Booking amount cannot exceed deal amount";
    if (
      form.credit_period_days.trim() &&
      !/^[1-9]\d*$/.test(form.credit_period_days.trim())
    ) {
      return "Credit period must be a positive whole number of days";
    }
    if (!form.payment_mode) return "Payment mode is required";
    if (!form.insurance_covered_by) return "Select who covers insurance";
    if (
      form.insurance_covered_by === "company" &&
      !form.insurance_company_name.trim()
    ) {
      return "Insurance company name is required";
    }
    if (!form.road_tax_covered_by) return "Select who covers road tax";
    if (!form.route_permit_covered_by) return "Select who covers route permit";
    if (form.pan_vat_no.trim() && !/^\d{9}$/.test(form.pan_vat_no.trim())) {
      return "PAN/VAT number must be 9 digits";
    }
    for (const entry of exchanges) {
      if (
        !entry.name.trim() ||
        !entry.model_year.trim() ||
        !entry.valuation_amount.trim() ||
        !entry.registration_number.trim()
      ) {
        return "Fill all exchange vehicle fields";
      }
      if (!entry.bluebook_image) {
        return "Upload the bluebook image for each exchange vehicle";
      }
    }
    return null;
  };

  const submit = () => {
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }
    setConfirmOpen(true);
  };

  const confirm = async () => {
    setLoading(true);
    try {
      const result = await dispatch(
        bookInquiry({
          inquiryId,
          payload: {
            line_items: JSON.stringify(
              lines.map((line) => ({
                vehicle: Number(line.vehicle),
                variant: Number(line.variant),
                color: Number(line.color),
                year: `${line.year}-01-01`,
                quantity: Number(line.quantity),
                unit_price: Number(line.unitPrice),
                ...(Number(line.discount)
                  ? { discount_per_unit: Number(line.discount) }
                  : {}),
              })),
            ),
            deal_amount: Number(dealAmount),
            booking_amount: Number(form.booking_amount),
            payment_mode: Number(form.payment_mode),
            insurance_covered_by: form.insurance_covered_by as
              "company" | "customer",
            road_tax_covered_by: form.road_tax_covered_by as
              "company" | "customer",
            route_permit_covered_by: form.route_permit_covered_by as
              "company" | "customer",
            ...(form.credit_period_days.trim()
              ? { credit_period_days: Number(form.credit_period_days) }
              : {}),
            ...(isBankRelated && form.bank.trim()
              ? { bank: form.bank.trim() }
              : {}),
            ...(document ? { document } : {}),
            ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
            ...(form.insurance_covered_by === "company"
              ? { insurance_company_name: form.insurance_company_name.trim() }
              : {}),
            ...(form.pan_vat_no.trim()
              ? { pan_vat_no: form.pan_vat_no.trim() }
              : {}),
            ...(exchanges.length
              ? {
                  exchange_vehicles: exchanges.map((e) => ({
                    name: e.name.trim(),
                    model_year: Number(e.model_year),
                    valuation_amount: Number(e.valuation_amount),
                    registration_number: e.registration_number.trim(),
                    ...(e.bluebook_image
                      ? { bluebook_image: e.bluebook_image }
                      : {}),
                  })),
                }
              : {}),
          },
        }),
      ).unwrap();
      toast.success(result?.message || "Booking submitted, pending approval");
      setConfirmOpen(false);
      onDone();
    } catch (error) {
      setConfirmOpen(false);
      toast.error(
        typeof error === "string"
          ? error
          : errorText(error, "Failed to book inquiry"),
      );
    } finally {
      setLoading(false);
    }
  };

  if (!detail) {
    return (
      <YStack paddingVertical="$10" alignItems="center" gap="$2">
        {loadError ? (
          <>
            <Text color="$secondaryText">{loadError}</Text>
            <TouchableOpacity onPress={() => setAttempt((n) => n + 1)}>
              <Text color="$color" fontWeight="600">
                Retry
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <ActivityIndicator size="large" color="#888" />
        )}
      </YStack>
    );
  }

  // A rejected or cancelled booking's receipt stays on the lead, and a new
  // booking records another one.
  const paidEarlier = Number(detail.total_payments_made ?? 0);
  const willAddReceipt = !detail.active_booking_detail && paidEarlier > 0;

  return (
    <YStack gap="$4">
      {willAddReceipt ? (
        <YStack padding="$3" borderRadius={12} backgroundColor="$errorLight">
          <Text color="$error" fontSize="$3">
            {formatNpr(paidEarlier)} from an earlier booking is still recorded
            on this inquiry. Submitting adds another receipt for the booking
            amount, so enter only money received now.
          </Text>
        </YStack>
      ) : null}

      {discountPending ? (
        <Text color="$error" fontSize="$3">
          A discount on this inquiry is awaiting approval. The server will not
          accept a booking with a discount until that request is approved or
          rejected.
        </Text>
      ) : null}
      {detail.booking_approval_status === "approved" ? (
        <Text color="$error" fontSize="$3">
          Saving sends this approved booking back for approval. Approving it
          again currently fails on the server, so only edit it if you have to.
        </Text>
      ) : null}

      {lines.map((line, index) => (
        <LineCard
          key={line.key}
          line={line}
          index={index}
          vehicles={vehicles}
          catalog={catalogs[line.vehicle]}
          onChange={(patch) => setLine(line.key, patch)}
          onRemove={
            lines.length > 1
              ? () => setLines((prev) => prev.filter((l) => l.key !== line.key))
              : undefined
          }
        />
      ))}
      <Button
        onPress={() => setLines((prev) => [...prev, emptyLine()])}
        backgroundColor="transparent"
        borderWidth={1}
        borderColor="$primary"
        height={46}
        borderRadius={12}
        pressStyle={{ opacity: 0.8 }}
      >
        <Text color="$primary" fontWeight="600">
          Add Another Vehicle
        </Text>
      </Button>

      <YStack gap="$1">
        <Text color="$secondaryText">Gross: {formatNpr(totals.gross)}</Text>
        <Text color="$secondaryText">
          Discount: {formatNpr(totals.discount)}
        </Text>
        <Text color="$color" fontWeight="600">
          Net: {formatNpr(totals.net)}
        </Text>
      </YStack>

      <Field label="Deal Amount" required>
        <AppInput
          placeholder="Agreed total deal price (NPR)"
          keyboardType="numeric"
          value={dealAmount}
          onChangeText={(v) => {
            setDealEdited(true);
            set("deal_amount", v);
          }}
        />
      </Field>

      <Field label="Booking Amount" required>
        <AppInput
          placeholder="Amount received now (NPR)"
          keyboardType="numeric"
          value={form.booking_amount}
          onChangeText={(v) => set("booking_amount", v)}
        />
      </Field>

      <Field label="Credit Period (in days)">
        <AppInput
          placeholder="e.g. 30"
          keyboardType="numeric"
          value={form.credit_period_days}
          onChangeText={(v) => set("credit_period_days", v)}
        />
      </Field>

      <Dropdown
        label="Payment Mode"
        required
        placeholder="Select payment mode"
        options={paymentModes.map((m) => ({
          label: m.name,
          value: String(m.id),
        }))}
        value={form.payment_mode}
        onChange={(v) => set("payment_mode", v)}
      />

      {isBankRelated ? (
        <Field label="Bank">
          <AppInput
            placeholder="Enter bank name"
            value={form.bank}
            onChangeText={(v) => set("bank", v)}
          />
        </Field>
      ) : null}

      <FileField
        label="Document (payment proof)"
        value={document}
        onPick={async () => setDocument(await pickImage())}
        onClear={() => setDocument(null)}
      />

      <Field label="Notes">
        <AppInput
          placeholder="Additional notes (optional)"
          value={form.notes}
          onChangeText={(v) => set("notes", v)}
          multiline
          numberOfLines={3}
          height={90}
        />
      </Field>

      <RadioGroup
        label="Insurance Covered By"
        required
        options={COVERED_BY_OPTIONS}
        value={form.insurance_covered_by}
        onChange={(v) => set("insurance_covered_by", v)}
      />

      {form.insurance_covered_by === "company" ? (
        <Field label="Insurance Company Name" required>
          <AppInput
            placeholder="Enter insurance company name"
            value={form.insurance_company_name}
            onChangeText={(v) => set("insurance_company_name", v)}
          />
        </Field>
      ) : null}

      <RadioGroup
        label="Road Tax Covered By"
        required
        options={COVERED_BY_OPTIONS}
        value={form.road_tax_covered_by}
        onChange={(v) => set("road_tax_covered_by", v)}
      />

      <RadioGroup
        label="Route Permit Covered By"
        required
        options={COVERED_BY_OPTIONS}
        value={form.route_permit_covered_by}
        onChange={(v) => set("route_permit_covered_by", v)}
      />

      <Field label="PAN/VAT No.">
        <AppInput
          placeholder="Enter PAN/VAT number"
          keyboardType="numeric"
          value={form.pan_vat_no}
          onChangeText={(v) => set("pan_vat_no", v)}
        />
      </Field>

      <YStack gap="$3">
        <Text fontSize="$3" fontWeight="500" color="$color">
          Exchange Vehicles
        </Text>
        {detail.exchange_vehicles?.length ? (
          <Text fontSize="$2" color="$secondaryText">
            Saving replaces the exchange vehicles with the ones listed here, so
            attach each bluebook image again. A vehicle you remove is deleted
            from the booking.
          </Text>
        ) : null}
        {exchanges.map((entry, index) => (
          <YStack
            key={index}
            gap="$3"
            padding="$3"
            borderWidth={1}
            borderColor="$outline"
            borderRadius={12}
          >
            <XStack justifyContent="space-between" alignItems="center">
              <Text fontSize="$3" fontWeight="600" color="$color">
                Exchange Vehicle {index + 1}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setExchanges((prev) => prev.filter((_, i) => i !== index))
                }
                hitSlop={8}
              >
                <Text color="$error" fontSize="$3" fontWeight="600">
                  Remove
                </Text>
              </TouchableOpacity>
            </XStack>
            <Field label="Name" required>
              <AppInput
                placeholder="Enter exchange vehicle name"
                value={entry.name}
                onChangeText={(name) => setExchange(index, { name })}
              />
            </Field>
            <Field label="Model Year" required>
              <AppInput
                placeholder="e.g. 2019"
                keyboardType="numeric"
                value={entry.model_year}
                onChangeText={(model_year) =>
                  setExchange(index, { model_year })
                }
              />
            </Field>
            <Field label="Valuation Amount" required>
              <AppInput
                placeholder="Enter valuation amount (NPR)"
                keyboardType="numeric"
                value={entry.valuation_amount}
                onChangeText={(valuation_amount) =>
                  setExchange(index, { valuation_amount })
                }
              />
            </Field>
            <Field label="Registration Number" required>
              <AppInput
                placeholder="Enter registration number"
                value={entry.registration_number}
                onChangeText={(registration_number) =>
                  setExchange(index, { registration_number })
                }
              />
            </Field>
            <FileField
              label="Bluebook Image (First Page)"
              required
              value={entry.bluebook_image}
              onPick={async () => {
                const file = await pickImage();
                if (file) setExchange(index, { bluebook_image: file });
              }}
              onClear={() => setExchange(index, { bluebook_image: null })}
            />
          </YStack>
        ))}
        <Button
          onPress={() =>
            setExchanges((prev) => [
              ...prev,
              {
                name: "",
                model_year: "",
                valuation_amount: "",
                registration_number: "",
                bluebook_image: null,
              },
            ])
          }
          backgroundColor="transparent"
          borderWidth={1}
          borderColor="$primary"
          height={46}
          borderRadius={12}
          pressStyle={{ opacity: 0.8 }}
        >
          <Text color="$primary" fontWeight="600">
            Add Exchange Vehicle
          </Text>
        </Button>
      </YStack>

      <Button
        onPress={submit}
        disabled={loading}
        backgroundColor="$primary"
        height={48}
        borderRadius={12}
        pressStyle={{ opacity: 0.8 }}
      >
        <Text color="white" fontWeight="600">
          {loading
            ? "Saving..."
            : detail.active_booking_detail
              ? "Update Booking"
              : "Perform Booking"}
        </Text>
      </Button>

      <GenericModal
        isOpen={confirmOpen}
        variant="confirmCancel"
        title="Confirm Booking"
        description={`Deal Amount: ${formatNpr(dealAmount)}\nBooking Amount: ${formatNpr(form.booking_amount)}\nVehicles: ${lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0)}`}
        confirmText="Confirm Booking"
        loading={loading}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirm}
      />
    </YStack>
  );
}
