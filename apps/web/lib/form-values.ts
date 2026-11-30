import type {
  AppointmentInput,
  ChildInput,
  ChildProfile,
  DoseInput,
  HealthEntryInput,
  MeasurementInput,
  MilestoneInput,
  TemperatureInput,
} from "@notch/db";
import { CATALOG, type Catalog } from "@notch/vaccines";

import { formatNumber } from "./format";
import { type Locale, type MessageKey, translator } from "./i18n/messages";

/** What a form shows after a failed submit: messages per field and the values typed. */
export interface FormState {
  readonly errors?: Readonly<Record<string, string>>;
  readonly values?: Readonly<Record<string, string>>;
  readonly message?: string;
}

export type Parsed<T> = { ok: true; input: T } | { ok: false; state: FormState };

export interface FormContext {
  readonly childId: string;
  readonly birthDate: string;
  readonly today: string;
  /** The moment of the request, to refuse a reading in the future; now by default. */
  readonly now?: Date;
  /** Language of the error messages; Vietnamese by default. */
  readonly locale?: Locale;
}

const tr = (ctx: FormContext) => translator(ctx.locale ?? "vi");

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/** Every text field, to refill the form after an error. */
export function formValues(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === "string") out[key] = value;
  return out;
}

/** Accepts "8,6", "8.6" and " 8 ". Returns null when empty, NaN when not a number. */
export function parseDecimal(raw: string): number | null {
  const value = raw.trim().replace(",", ".");
  if (value === "") return null;
  return /^\d+(\.\d+)?$/.test(value) ? Number(value) : Number.NaN;
}

function checkDate(
  raw: string,
  ctx: FormContext,
  label: MessageKey,
  required: boolean,
): string | undefined {
  const t = tr(ctx);
  const field = t(label);
  if (raw === "") return required ? t("error.required", { field: field.toLowerCase() }) : undefined;
  if (!ISO_DATE.test(raw) || Number.isNaN(Date.parse(raw)))
    return t("error.invalidDate", { field });
  if (raw < ctx.birthDate) return t("error.beforeBirth", { field });
  return undefined;
}

function checkPastDate(raw: string, ctx: FormContext, label: MessageKey): string | undefined {
  return (
    checkDate(raw, ctx, label, true) ??
    (raw > ctx.today ? tr(ctx)("error.future", { field: tr(ctx)(label) }) : undefined)
  );
}

function range(
  raw: string,
  min: number,
  max: number,
  unit: string,
  label: MessageKey,
  ctx: FormContext,
): [number | null, string | undefined] {
  const t = tr(ctx);
  const n = parseDecimal(raw);
  if (n === null) return [null, undefined];
  const example = formatNumber(8.6, 1, ctx.locale ?? "vi");
  if (Number.isNaN(n)) return [null, t("error.notNumber", { field: t(label), example })];
  if (n < min || n > max) return [null, t("error.outOfRange", { field: t(label), min, max, unit })];
  return [n, undefined];
}

function wholeNumber(
  raw: string,
  label: MessageKey,
  ctx: FormContext,
): [number, string | undefined] {
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || n < 1 || n > 20)
    return [0, tr(ctx)("error.wholeNumber", { field: tr(ctx)(label) })];
  return [n, undefined];
}

function checkProduct(code: string, catalog: Catalog, ctx: FormContext): string | undefined {
  return catalog.products.some((p) => p.code === code) ? undefined : tr(ctx)("error.pickVaccine");
}

function result<T>(
  form: FormData,
  errors: Record<string, string | undefined>,
  build: () => T,
): Parsed<T> {
  const found = Object.fromEntries(
    Object.entries(errors).filter((e): e is [string, string] => e[1] !== undefined),
  );
  if (Object.keys(found).length > 0)
    return { ok: false, state: { errors: found, values: formValues(form) } };
  return { ok: true, input: build() };
}

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** `date` moved by `days`, as an ISO date. */
const shiftDate = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * A due date is up to four weeks before the birth (a late baby) and up to twenty weeks after
 * it (a very early one); anything else is a typing mistake.
 */
export const DUE_DATE_RANGE = { daysBeforeBirth: 28, daysAfterBirth: 140 } as const;

/**
 * A child's profile as edited later: the family's name for the child (shown in the app), the
 * birth-certificate and English names, sex, date and time of birth, and the due date. The child and the family
 * come from the page and the session, not from these fields.
 */
export function parseChildProfileForm(
  form: FormData,
  ctx: { readonly today: string; readonly locale?: Locale },
): Parsed<ChildProfile> {
  const t = translator(ctx.locale ?? "vi");
  const basics = parseChildForm(form, { familyId: "", today: ctx.today, locale: ctx.locale });
  const fullName = text(form, "fullName");
  const englishName = text(form, "englishName");
  const birthTime = text(form, "birthTime");
  const dueDate = text(form, "dueDate");
  const birthDate = text(form, "birthDate");
  const dueDateError = (): string | undefined => {
    if (dueDate === "") return undefined;
    if (!ISO_DATE.test(dueDate) || Number.isNaN(Date.parse(dueDate)))
      return t("error.invalidDate", { field: t("field.dueDate") });
    if (!ISO_DATE.test(birthDate)) return undefined;
    const earliest = shiftDate(birthDate, -DUE_DATE_RANGE.daysBeforeBirth);
    const latest = shiftDate(birthDate, DUE_DATE_RANGE.daysAfterBirth);
    return dueDate < earliest || dueDate > latest ? t("error.dueDateRange") : undefined;
  };
  const tooLong = (value: string, key: MessageKey) =>
    value.length > 100 ? t("error.tooLong", { field: t(key), max: 100 }) : undefined;
  return result(
    form,
    {
      ...(basics.ok ? {} : basics.state.errors),
      fullName: tooLong(fullName, "field.fullName"),
      englishName: tooLong(englishName, "field.englishName"),
      birthTime:
        birthTime === "" || HH_MM.test(birthTime)
          ? undefined
          : t("error.invalidTime", { field: t("field.birthTime") }),
      dueDate: dueDateError(),
    },
    () => {
      if (!basics.ok) throw new Error("unreachable");
      const { name, sex, birthDate } = basics.input;
      return {
        name,
        fullName: fullName || null,
        englishName: englishName || null,
        sex,
        birthDate,
        birthTime: birthTime || null,
        dueDate: dueDate || null,
      };
    },
  );
}

const MILESTONE_KINDS = ["motor", "language", "teeth", "social", "other"] as const;

/** A milestone: its kind, a title in the family's words, the day and a note. */
export function parseMilestoneForm(form: FormData, ctx: FormContext): Parsed<MilestoneInput> {
  const t = tr(ctx);
  const kind = text(form, "kind");
  const title = text(form, "title");
  const happenedOn = text(form, "happenedOn");
  const note = text(form, "note");
  const knownKind = (MILESTONE_KINDS as readonly string[]).includes(kind);
  return result(
    form,
    {
      kind: knownKind ? undefined : t("error.pickMilestoneKind"),
      title:
        title === ""
          ? t("error.required", { field: t("field.milestoneTitle").toLowerCase() })
          : title.length > 120
            ? t("error.tooLong", { field: t("field.milestoneTitle"), max: 120 })
            : undefined,
      happenedOn:
        happenedOn === ""
          ? t("error.required", { field: t("field.milestoneDate").toLowerCase() })
          : !ISO_DATE.test(happenedOn) || Number.isNaN(Date.parse(happenedOn))
            ? t("error.invalidDate", { field: t("field.milestoneDate") })
            : happenedOn > ctx.today
              ? t("error.future", { field: t("field.milestoneDate") })
              : happenedOn < ctx.birthDate
                ? t("error.beforeBirth", { field: t("field.milestoneDate") })
                : undefined,
      note:
        note.length > 500 ? t("error.tooLong", { field: t("common.note"), max: 500 }) : undefined,
    },
    () => ({
      childId: ctx.childId,
      kind: kind as MilestoneInput["kind"],
      title,
      happenedOn,
      note: note || null,
    }),
  );
}

const HEALTH_KINDS = ["illness", "medication", "visit"] as const;

/** An illness, a course of medicine or a doctor's visit; the end date stays empty while it goes on. */
export function parseHealthEntryForm(form: FormData, ctx: FormContext): Parsed<HealthEntryInput> {
  const t = tr(ctx);
  const kind = text(form, "kind");
  const title = text(form, "title");
  const startedOn = text(form, "startedOn");
  const endedOn = text(form, "endedOn");
  const note = text(form, "note");
  const startError = checkPastDate(startedOn, ctx, "field.startedOn");
  const endError =
    checkDate(endedOn, ctx, "field.endedOn", false) ??
    (endedOn !== "" && startError === undefined && endedOn < startedOn
      ? t("error.endBeforeStart")
      : undefined);
  return result(
    form,
    {
      kind: (HEALTH_KINDS as readonly string[]).includes(kind)
        ? undefined
        : t("error.pickHealthKind"),
      title:
        title === ""
          ? t("error.required", { field: t("field.healthTitle").toLowerCase() })
          : title.length > 120
            ? t("error.tooLong", { field: t("field.healthTitle"), max: 120 })
            : undefined,
      startedOn: startError,
      endedOn: endError,
      note:
        note.length > 500 ? t("error.tooLong", { field: t("common.note"), max: 500 }) : undefined,
    },
    () => ({
      childId: ctx.childId,
      kind: kind as HealthEntryInput["kind"],
      title,
      startedOn,
      endedOn: endedOn || null,
      note: note || null,
    }),
  );
}

/**
 * One temperature reading: the day and time in Vietnam, degrees Celsius with one decimal
 * ("38,5" or "38.5"), and optionally the health entry it belongs to (`healthEntryIds` are the
 * child's own entries).
 */
export function parseTemperatureForm(
  form: FormData,
  ctx: FormContext,
  healthEntryIds: readonly string[],
): Parsed<TemperatureInput> {
  const t = tr(ctx);
  const date = text(form, "measuredOn");
  const time = text(form, "measuredTime");
  const degrees = text(form, "temperature");
  // "none" is the select's choice for a reading that belongs to no entry.
  const chosen = text(form, "healthEntryId");
  const entry = chosen === "none" ? "" : chosen;
  const note = text(form, "note");

  const dateError = checkPastDate(date, ctx, "field.measuredOn");
  const timeError =
    time === ""
      ? t("error.required", { field: t("field.measuredTime").toLowerCase() })
      : HH_MM.test(time)
        ? undefined
        : t("error.invalidTime", { field: t("field.measuredTime") });
  const measuredAt = `${date}T${time}:00+07:00`;
  const future =
    dateError === undefined &&
    timeError === undefined &&
    Date.parse(measuredAt) > (ctx.now ?? new Date()).getTime() + 60_000;

  const value = parseDecimal(degrees);
  const tenthsC = value === null || Number.isNaN(value) ? Number.NaN : Math.round(value * 10);
  const degreesError =
    degrees === ""
      ? t("error.required", { field: t("field.temperature").toLowerCase() })
      : Number.isNaN(tenthsC) || tenthsC < 340 || tenthsC > 430
        ? t("error.temperatureRange")
        : undefined;

  return result(
    form,
    {
      measuredOn: dateError,
      measuredTime: timeError ?? (future ? t("error.futureReading") : undefined),
      temperature: degreesError,
      healthEntryId:
        entry === "" || healthEntryIds.includes(entry) ? undefined : t("error.unknownHealthEntry"),
      note:
        note.length > 500 ? t("error.tooLong", { field: t("common.note"), max: 500 }) : undefined,
    },
    () => ({
      childId: ctx.childId,
      measuredAt,
      tenthsC,
      healthEntryId: entry || null,
      note: note || null,
    }),
  );
}

/** A new child's profile; the family comes from the session, not the form. */
export function parseChildForm(
  form: FormData,
  ctx: { readonly familyId: string; readonly today: string; readonly locale?: Locale },
): Parsed<ChildInput> {
  const t = translator(ctx.locale ?? "vi");
  const name = text(form, "name");
  const sex = text(form, "sex");
  const birthDate = text(form, "birthDate");
  const field = (key: MessageKey) => t(key);
  const nameError =
    name === ""
      ? t("error.required", { field: field("field.childName").toLowerCase() })
      : name.length > 60
        ? t("error.tooLong", { field: field("field.childName"), max: 60 })
        : undefined;
  const dateError =
    birthDate === ""
      ? t("error.required", { field: field("field.birthDate").toLowerCase() })
      : !ISO_DATE.test(birthDate) || Number.isNaN(Date.parse(birthDate))
        ? t("error.invalidDate", { field: field("field.birthDate") })
        : birthDate > ctx.today
          ? t("error.future", { field: field("field.birthDate") })
          : undefined;
  return result(
    form,
    {
      name: nameError,
      sex: sex === "female" || sex === "male" ? undefined : t("error.pickSex"),
      birthDate: dateError,
    },
    () => ({ familyId: ctx.familyId, name, sex: sex === "male" ? "male" : "female", birthDate }),
  );
}

export function parseMeasurementForm(form: FormData, ctx: FormContext): Parsed<MeasurementInput> {
  const measuredOn = text(form, "measuredOn");
  const [weight, weightError] = range(text(form, "weightKg"), 0.3, 60, "kg", "field.weight", ctx);
  const [length, lengthError] = range(text(form, "lengthCm"), 30, 150, "cm", "field.length", ctx);
  const [head, headError] = range(text(form, "headCm"), 20, 70, "cm", "field.head", ctx);
  const empty =
    weight === null &&
    length === null &&
    head === null &&
    !weightError &&
    !lengthError &&
    !headError;
  const note = text(form, "note");

  return result(
    form,
    {
      measuredOn: checkPastDate(measuredOn, ctx, "field.measuredOn"),
      weightKg: weightError ?? (empty ? tr(ctx)("error.atLeastOne") : undefined),
      lengthCm: lengthError,
      headCm: headError,
    },
    () => ({
      childId: ctx.childId,
      measuredOn,
      weightG: weight === null ? null : Math.round(weight * 1000),
      lengthMm: length === null ? null : Math.round(length * 10),
      headMm: head === null ? null : Math.round(head * 10),
      weightEstimated: weight !== null && form.get("weightEstimated") === "on",
      lengthEstimated: length !== null && form.get("lengthEstimated") === "on",
      headEstimated: head !== null && form.get("headEstimated") === "on",
      note: note === "" ? null : note,
    }),
  );
}

export function parseDoseForm(
  form: FormData,
  ctx: FormContext,
  catalog: Catalog = CATALOG,
): Parsed<DoseInput> {
  const productCode = text(form, "productCode");
  const givenOn = text(form, "givenOn");
  const [doseNo, doseError] = wholeNumber(text(form, "doseNo"), "field.doseNo", ctx);
  const nextDueOn = text(form, "nextDueOn");
  const nextNote = text(form, "nextNote");
  const wantsNext = nextDueOn !== "" || nextNote !== "";
  const [nextDoseNo, nextDoseError] = wantsNext
    ? wholeNumber(text(form, "nextDoseNo"), "field.nextDoseNo", ctx)
    : [0, undefined];
  const nextDateError =
    checkDate(nextDueOn, ctx, "field.dueOn", false) ??
    (nextDueOn !== "" && givenOn !== "" && nextDueOn <= givenOn
      ? tr(ctx)("error.dueAfterGiven")
      : undefined);
  const optional = (name: string) => text(form, name) || null;

  return result(
    form,
    {
      productCode: checkProduct(productCode, catalog, ctx),
      doseNo: doseError,
      givenOn: checkPastDate(givenOn, ctx, "field.givenOn"),
      nextDoseNo: nextDoseError,
      nextDueOn: nextDateError,
    },
    () => ({
      childId: ctx.childId,
      productCode,
      doseNo,
      givenOn,
      place: optional("place"),
      lot: optional("lot"),
      note: optional("note"),
      nextAppointment: wantsNext
        ? {
            doseNo: nextDoseNo,
            dueOn: nextDueOn === "" ? null : nextDueOn,
            note: nextNote === "" ? null : nextNote,
          }
        : null,
    }),
  );
}

export function parseAppointmentForm(
  form: FormData,
  ctx: FormContext,
  catalog: Catalog = CATALOG,
): Parsed<AppointmentInput> {
  const productCode = text(form, "productCode");
  const dueOn = text(form, "dueOn");
  const note = text(form, "note");
  const [doseNo, doseError] = wholeNumber(text(form, "doseNo"), "field.doseNo", ctx);

  return result(
    form,
    {
      productCode: checkProduct(productCode, catalog, ctx),
      doseNo: doseError,
      dueOn:
        checkDate(dueOn, ctx, "field.dueOn", false) ??
        (dueOn === "" && note === "" ? tr(ctx)("error.dueOrNote") : undefined),
    },
    () => ({
      childId: ctx.childId,
      productCode,
      doseNo,
      dueOn: dueOn === "" ? null : dueOn,
      note: note === "" ? null : note,
    }),
  );
}

/** Value for an input: what was typed after an error, else the stored default. */
export function fieldValue(state: FormState, name: string, fallback = ""): string {
  return state.values?.[name] ?? fallback;
}
