import { Text, YStack } from "tamagui";
import {
  Dropdown,
  type DropdownOption,
} from "../../components/custom/dropdown";
import { AppInput } from "../../components/custom/input";
import { DateField } from "../../components/custom/crm/fields";
import { Field, FileField, pickImage } from "../customer/viewDetail/fileField";
import type { UploadFile } from "../features/customer/types";

// Mirrors web components/VehicleRegistration; codes match logistic_vehicle/choices.py.

const options = (pairs: string): DropdownOption[] =>
  pairs.split(",").map((pair) => {
    const [value, label] = pair.split(":");
    return { value, label: label ?? value };
  });

const FORMATS = options(
  "TEMPORARY:Temporary Registration,ZONAL:Old Zonal,PROVINCIAL:Provincial,EMBOSSED:Embossed",
);
const STATUSES = options(
  "PENDING:Pending,REGISTERED:Registered,NOT_REGISTERED:Not Registered",
);
const PROVINCES = options(
  "KOSHI:Koshi,MADHESH:Madhesh,BAGMATI:Bagmati,GANDAKI:Gandaki,LUMBINI:Lumbini,KARNALI:Karnali,SUDURPASHCHIM:Sudurpashchim",
);
const CATEGORIES = options(
  "KA:KA (क),KHA:KHA (ख),GA:GA (ग),GHA:GHA (घ),CHA:CHA (च),JA:JA (ज),JHA:JHA (झ),PA:PA (प),PHA:PHA (फ),BA:BA (ब),MA:MA (म),TA:TA (त),THA:THA (थ),DA:DA (द),NA:NA (न),SA:SA (स),HA:HA (ह),KSHYA:KSHYA (क्ष),TRA:TRA (त्र),YA:YA (य)",
);
const ZONES = options(
  "ME:MECHI (मे),KO:KOSHI (को),SA:SAGARMATHA (स),JA:JANAKPUR (ज),BA:BAGMATI (बा),NA:NARAYANI (ना),GA:GANDAKI (ग),LU:LUMBINI (लु),DHA:DHAWALAGIRI (ध),RA:RAPTI (रा),BHE:BHERI (भे),KA:KARNALI (क),SE:SETI (से),MA:MAHAKALI (म)",
);
const VEHICLE_TYPES = options(
  "KA:PRIVATE HEAVY (क),CHA:PRIVATE LIGHT (च),PA:PRIVATE TWO WHEELER (प),KHA:PUBLIC HEAVY (ख),JA:PUBLIC LIGHT (ज),PHA:PUBLIC TWO WHEELER (फ),GA:GOVERNMENT HEAVY (ग),JHA:GOVERNMENT LIGHT (झ),BA:GOVERNMENT TWO WHEELER (ब),GHA:CORPORATION HEAVY (घ),NYA:CORPORATION LIGHT (ञ),YA:TOURIST (य),CD:DIPLOMATIC (सी.डी.)",
);
const EMBOSSED_CATEGORIES = options(
  "A:A - Motorcycle / Scooter / Moped,B:B - Car / Jeep / Delivery Van,C:C - Tempo / Auto Rickshaw,C1:C1 - Electric Rickshaw,D:D - Power Tiller,E:E - Tractor,F:F - Minibus / Mini Truck,G:G - Truck / Vehicle / Lorry,H:H - Road Roller / Dozer,H1:H1 - Dozer,H2:H2 - Road Roller,I:I - Crane / Fire Brigade / Loader,I1:I1 - Crane,I2:I2 - Fire Brigade,I3:I3 - Loader,J1:J1 - Excavator,J2:J2 - Backhoe Loader,J3:J3 - Grader,J4:J4 - Fork Lifter,J5:J5 - Other Large Equipment,K:K - Scooter / Moped",
);

interface SubField {
  key: string;
  label: string;
  options?: DropdownOption[];
}

const serial: SubField = { key: "serial_number", label: "Serial Number" };

// Every listed sub-field is required: the server composes the plate number
// from them and silently saves a blank one if any is missing.
const SUBFIELDS: Record<string, SubField[]> = {
  TEMPORARY: [
    { key: "registration_number", label: "Temporary Registration Number" },
  ],
  ZONAL: [
    { key: "zone_code", label: "Zone Code", options: ZONES },
    { key: "group_number", label: "Group Number" },
    {
      key: "vehicle_type_code",
      label: "Vehicle Type Code",
      options: VEHICLE_TYPES,
    },
    serial,
  ],
  PROVINCIAL: [
    { key: "province", label: "Province", options: PROVINCES },
    { key: "office_code", label: "Office Code" },
    { key: "lot_number", label: "Lot Number" },
    { key: "category_code", label: "Category Code", options: CATEGORIES },
    serial,
  ],
  EMBOSSED: [
    { key: "province", label: "Province", options: PROVINCES },
    {
      key: "vehicle_category_code",
      label: "Vehicle Category",
      options: EMBOSSED_CATEGORIES,
    },
    { key: "series_code", label: "Series Code" },
    serial,
  ],
};

export interface RegistrationValue {
  fields: Record<string, string>;
  document: UploadFile | null;
}

export const emptyRegistration = (current?: any): RegistrationValue => {
  const fields: Record<string, string> = { status: "PENDING" };
  if (current) {
    const keys = [
      "registration_format",
      "status",
      "registered_date",
      "registered_date_np",
      "remarks",
      ...(SUBFIELDS[current.registration_format] ?? []).map((f) => f.key),
    ];
    for (const key of keys) {
      if (current[key]) fields[key] = String(current[key]);
    }
  }
  return { fields, document: null };
};

export function registrationError({
  fields,
}: RegistrationValue): string | null {
  if (!fields.registration_format) return "Registration format is required";
  const missing = SUBFIELDS[fields.registration_format]?.find(
    (f) => !fields[f.key]?.trim(),
  );
  return missing ? `${missing.label} is required` : null;
}

/** Empty values are left out: the date and file fields reject "". */
export const registrationBody = ({
  fields,
}: RegistrationValue): Record<string, string> =>
  Object.fromEntries(
    Object.entries(fields)
      .map(([key, value]) => [key, value.trim()])
      .filter(([, value]) => value),
  );

export function RegistrationFields({
  value,
  onChange,
  allowDocument = false,
}: {
  value: RegistrationValue;
  onChange: (value: RegistrationValue) => void;
  allowDocument?: boolean;
}) {
  const { fields } = value;
  const set = (key: string, next: string) =>
    onChange({ ...value, fields: { ...fields, [key]: next } });

  // Switching format drops the other format's sub-fields.
  const setFormat = (format: string) =>
    onChange({
      ...value,
      fields: {
        registration_format: format,
        status: fields.status,
        ...(fields.registered_date
          ? { registered_date: fields.registered_date }
          : {}),
        ...(fields.registered_date_np
          ? { registered_date_np: fields.registered_date_np }
          : {}),
        ...(fields.remarks ? { remarks: fields.remarks } : {}),
      },
    });

  return (
    <YStack gap="$3">
      <Dropdown
        label="Registration Format"
        required
        placeholder="Select format"
        options={FORMATS}
        value={fields.registration_format ?? ""}
        onChange={setFormat}
      />
      <Dropdown
        label="Status"
        options={STATUSES}
        value={fields.status}
        onChange={(v) => set("status", v)}
      />

      {(SUBFIELDS[fields.registration_format] ?? []).map((field) =>
        field.options ? (
          <Dropdown
            key={field.key}
            label={field.label}
            required
            placeholder={`Select ${field.label.toLowerCase()}`}
            options={field.options}
            value={fields[field.key] ?? ""}
            onChange={(v) => set(field.key, v)}
          />
        ) : (
          <Field key={field.key} label={field.label} required>
            <AppInput
              value={fields[field.key] ?? ""}
              onChangeText={(v) => set(field.key, v)}
            />
          </Field>
        ),
      )}

      <DateField
        label="Registered Date (AD)"
        value={fields.registered_date ?? ""}
        onChange={(v) => set("registered_date", v)}
      />
      <Field label="Registered Date (BS)">
        <AppInput
          placeholder="YYYY-MM-DD"
          value={fields.registered_date_np ?? ""}
          onChangeText={(v) => set("registered_date_np", v)}
        />
      </Field>
      <Field label="Remarks">
        <AppInput
          multiline
          numberOfLines={3}
          height={80}
          value={fields.remarks ?? ""}
          onChangeText={(v) => set("remarks", v)}
        />
      </Field>

      {allowDocument ? (
        <FileField
          label="Registration Document (optional)"
          value={value.document}
          onPick={async () => {
            const document = await pickImage();
            if (document) onChange({ ...value, document });
          }}
          onClear={() => onChange({ ...value, document: null })}
        />
      ) : null}

      <Text fontSize="$2" color="$secondaryText">
        * Required fields must be completed before saving.
      </Text>
    </YStack>
  );
}
