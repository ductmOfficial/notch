import { describe, expect, it } from "vitest";

import {
  fieldValue,
  parseAppointmentForm,
  parseChildForm,
  parseChildProfileForm,
  parseDecimal,
  parseDoseForm,
  parseHealthEntryForm,
  parseMeasurementForm,
  parseMilestoneForm,
  parseTemperatureForm,
} from "./form-values";

const CTX = {
  childId: "00000000-0000-4000-8000-000000000001",
  birthDate: "2030-01-01",
  today: "2030-06-01",
};
const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(entries)) data.set(k, v);
  return data;
};

describe("parseDecimal", () => {
  it.each([
    ["8,6", 8.6],
    ["8.6", 8.6],
    [" 69 ", 69],
    ["", null],
  ])("%j → %j", (raw, expected) => {
    expect(parseDecimal(raw)).toBe(expected);
  });

  it.each(["8,6,1", "abc", "-2", "1e3"])("%j is not a number", (raw) => {
    expect(parseDecimal(raw)).toBeNaN();
  });
});

describe("parseMeasurementForm", () => {
  it("converts to grams and millimetres and keeps estimate flags only for given values", () => {
    const parsed = parseMeasurementForm(
      form({
        measuredOn: "2030-05-01",
        weightKg: "8,6",
        lengthCm: "69",
        headCm: "",
        weightEstimated: "on",
        headEstimated: "on",
        note: " ok ",
      }),
      CTX,
    );
    expect(parsed).toEqual({
      ok: true,
      input: {
        childId: CTX.childId,
        measuredOn: "2030-05-01",
        weightG: 8600,
        lengthMm: 690,
        headMm: null,
        weightEstimated: true,
        lengthEstimated: false,
        headEstimated: false,
        note: "ok",
      },
    });
  });

  it("reports field errors in Vietnamese and keeps what was typed", () => {
    const parsed = parseMeasurementForm(
      form({ measuredOn: "2030-07-01", weightKg: "abc", lengthCm: "300" }),
      CTX,
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.state.errors).toEqual({
      measuredOn: "Ngày đo không thể ở tương lai.",
      weightKg: "Cân nặng phải là số, ví dụ 8,6.",
      lengthCm: "Chiều dài phải từ 30 đến 150 cm.",
    });
    expect(fieldValue(parsed.state, "weightKg")).toBe("abc");
  });

  it("requires a date and at least one value", () => {
    const parsed = parseMeasurementForm(form({ measuredOn: "" }), CTX);
    expect(parsed.ok ? {} : parsed.state.errors).toEqual({
      measuredOn: "Nhập ngày đo.",
      weightKg: "Nhập ít nhất một chỉ số.",
    });
  });

  it("rejects dates before birth and malformed dates", () => {
    const before = parseMeasurementForm(form({ measuredOn: "2029-12-31", weightKg: "3" }), CTX);
    const bad = parseMeasurementForm(form({ measuredOn: "2030-13-45", weightKg: "3" }), CTX);
    expect(before.ok ? "" : before.state.errors?.measuredOn).toBe(
      "Ngày đo không thể trước ngày sinh.",
    );
    expect(bad.ok ? "" : bad.state.errors?.measuredOn).toBe("Ngày đo không hợp lệ.");
  });
});

describe("parseDoseForm", () => {
  const dose = { productCode: "infanrix-hexa", doseNo: "1", givenOn: "2030-03-01" };

  it("builds a dose without an appointment when the next fields are empty", () => {
    const parsed = parseDoseForm(form({ ...dose, nextDoseNo: "2", place: "VNVC" }), CTX);
    expect(parsed).toMatchObject({
      ok: true,
      input: { doseNo: 1, place: "VNVC", lot: null, nextAppointment: null },
    });
  });

  it("adds the next appointment, dated or undated", () => {
    const dated = parseDoseForm(form({ ...dose, nextDoseNo: "2", nextDueOn: "2030-04-01" }), CTX);
    const undated = parseDoseForm(form({ ...dose, nextDoseNo: "2", nextNote: "sau 1 tuổi" }), CTX);
    expect(dated).toMatchObject({
      ok: true,
      input: { nextAppointment: { doseNo: 2, dueOn: "2030-04-01", note: null } },
    });
    expect(undated).toMatchObject({
      ok: true,
      input: { nextAppointment: { doseNo: 2, dueOn: null, note: "sau 1 tuổi" } },
    });
  });

  it("validates product, dose numbers and dates", () => {
    const parsed = parseDoseForm(
      form({
        productCode: "nope",
        doseNo: "0",
        givenOn: "2030-03-01",
        nextDoseNo: "x",
        nextDueOn: "2030-02-01",
      }),
      CTX,
    );
    expect(parsed.ok ? {} : parsed.state.errors).toEqual({
      productCode: "Chọn vaccine trong danh sách.",
      doseNo: "Mũi số phải là số nguyên từ 1 đến 20.",
      nextDoseNo: "Mũi hẹn phải là số nguyên từ 1 đến 20.",
      nextDueOn: "Ngày hẹn phải sau ngày tiêm.",
    });
  });
});

describe("parseAppointmentForm", () => {
  it("accepts a date or a note", () => {
    expect(
      parseAppointmentForm(form({ productCode: "bexsero", doseNo: "2", dueOn: "2030-07-01" }), CTX),
    ).toMatchObject({
      ok: true,
      input: { doseNo: 2, dueOn: "2030-07-01", note: null },
    });
    expect(
      parseAppointmentForm(form({ productCode: "bexsero", doseNo: "3", note: "sau 1 tuổi" }), CTX),
    ).toMatchObject({
      ok: true,
      input: { dueOn: null, note: "sau 1 tuổi" },
    });
  });

  it("requires a date or a note", () => {
    const parsed = parseAppointmentForm(form({ productCode: "bexsero", doseNo: "3" }), CTX);
    expect(parsed.ok ? "" : parsed.state.errors?.dueOn).toContain("Nhập ngày hẹn");
  });

  it("falls back to defaults when there is no typed value", () => {
    expect(fieldValue({}, "doseNo", "2")).toBe("2");
  });
});

describe("parseChildForm", () => {
  const ctx = { familyId: "00000000-0000-4000-8000-000000000009", today: "2030-06-01" };

  it("builds the profile for the signed-in family", () => {
    const parsed = parseChildForm(
      form({ name: " Bông ", sex: "female", birthDate: "2030-05-01", familyId: "ignored" }),
      ctx,
    );
    expect(parsed).toEqual({
      ok: true,
      input: { familyId: ctx.familyId, name: "Bông", sex: "female", birthDate: "2030-05-01" },
    });
  });

  it("names every missing field", () => {
    const parsed = parseChildForm(form({ name: "", sex: "", birthDate: "" }), ctx);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.state.errors).toEqual({
      name: "Nhập tên bé.",
      sex: "Chọn bé gái hoặc bé trai.",
      birthDate: "Nhập ngày sinh.",
    });
  });

  it("refuses a birth date in the future and a name over 60 characters", () => {
    const parsed = parseChildForm(
      form({ name: "x".repeat(61), sex: "male", birthDate: "2030-06-02" }),
      { ...ctx, locale: "en" },
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.state.errors).toEqual({
      name: "The name can be at most 60 characters.",
      birthDate: "The date of birth cannot be in the future.",
    });
    expect(parsed.state.values?.sex).toBe("male");
  });
});

describe("parseChildProfileForm", () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  const base = { name: " Mây ", sex: "female", birthDate: "2030-01-02" };
  const ctx = { today: "2030-06-01" };

  it("keeps the family's name and makes empty names and time none", () => {
    expect(
      parseChildProfileForm(form({ ...base, fullName: " ", englishName: "", birthTime: "" }), ctx),
    ).toEqual({
      ok: true,
      input: {
        name: "Mây",
        fullName: null,
        englishName: null,
        sex: "female",
        birthDate: "2030-01-02",
        birthTime: null,
        dueDate: null,
      },
    });
    const full = parseChildProfileForm(
      form({ ...base, fullName: "Lê Minh Mây", englishName: "Mia", birthTime: "08:45" }),
      ctx,
    );
    expect(full).toMatchObject({
      ok: true,
      input: { fullName: "Lê Minh Mây", birthTime: "08:45" },
    });
  });

  it("refuses a bad time, a long name and a missing name, keeping what was typed", () => {
    const parsed = parseChildProfileForm(
      form({ ...base, name: "", fullName: "x".repeat(101), birthTime: "25:00" }),
      ctx,
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(Object.keys(parsed.state.errors ?? {}).sort()).toEqual([
      "birthTime",
      "fullName",
      "name",
    ]);
    expect(parsed.state.values?.birthTime).toBe("25:00");
  });

  it("takes a due date from four weeks before to twenty weeks after the birth", () => {
    const due = (dueDate: string) => parseChildProfileForm(form({ ...base, dueDate }), ctx);
    expect(due("2030-01-20")).toMatchObject({ ok: true, input: { dueDate: "2030-01-20" } });
    expect(due("2029-12-05")).toMatchObject({ ok: true, input: { dueDate: "2029-12-05" } });
    expect(due("2030-05-22")).toMatchObject({ ok: true, input: { dueDate: "2030-05-22" } });
    for (const wrong of ["2029-12-04", "2030-05-23", "22/03/2030"]) {
      const parsed = due(wrong);
      expect(parsed.ok, wrong).toBe(false);
      if (!parsed.ok) expect(parsed.state.errors?.dueDate).toBeDefined();
    }
    // A bad birth date is reported on its own; the due date is not checked against it.
    const noBirth = parseChildProfileForm(
      form({ ...base, birthDate: "", dueDate: "2030-01-20" }),
      ctx,
    );
    expect(noBirth.ok).toBe(false);
    if (!noBirth.ok) expect(noBirth.state.errors?.dueDate).toBeUndefined();
  });
});

describe("parseMilestoneForm", () => {
  const ctx = { childId: "c", birthDate: "2030-01-01", today: "2030-09-01" };
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };

  it("reads a milestone", () => {
    expect(
      parseMilestoneForm(
        form({ kind: "teeth", title: " First tooth ", happenedOn: "2030-07-10", note: "" }),
        ctx,
      ),
    ).toEqual({
      ok: true,
      input: {
        childId: "c",
        kind: "teeth",
        title: "First tooth",
        happenedOn: "2030-07-10",
        note: null,
      },
    });
  });

  it("refuses an unknown kind, an empty title and a date before birth or in the future", () => {
    const before = parseMilestoneForm(
      form({ kind: "sport", title: "", happenedOn: "2029-12-31" }),
      ctx,
    );
    expect(before.ok).toBe(false);
    if (!before.ok)
      expect(Object.keys(before.state.errors ?? {}).sort()).toEqual([
        "happenedOn",
        "kind",
        "title",
      ]);
    const future = parseMilestoneForm(
      form({ kind: "motor", title: "x", happenedOn: "2030-09-02" }),
      ctx,
    );
    expect(future.ok).toBe(false);
  });
});

describe("parseHealthEntryForm", () => {
  it("reads an entry still going on", () => {
    expect(
      parseHealthEntryForm(
        form({ kind: "illness", title: " Sốt ", startedOn: "2030-05-30", endedOn: "", note: "" }),
        CTX,
      ),
    ).toEqual({
      ok: true,
      input: {
        childId: CTX.childId,
        kind: "illness",
        title: "Sốt",
        startedOn: "2030-05-30",
        endedOn: null,
        note: null,
      },
    });
  });

  it("refuses an unknown kind, an empty title and an end before the start", () => {
    const parsed = parseHealthEntryForm(
      form({ kind: "x", title: "", startedOn: "2030-05-30", endedOn: "2030-05-29" }),
      CTX,
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.state.errors).toEqual({
      kind: "Chọn loại.",
      title: "Nhập nội dung.",
      endedOn: "Ngày kết thúc không được trước ngày bắt đầu.",
    });
  });

  it("refuses a start in the future, a long title and a long note", () => {
    const parsed = parseHealthEntryForm(
      form({
        kind: "visit",
        title: "x".repeat(121),
        startedOn: "2030-06-02",
        endedOn: "",
        note: "n".repeat(501),
      }),
      { ...CTX, locale: "en" },
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(Object.keys(parsed.state.errors ?? {}).sort()).toEqual(["note", "startedOn", "title"]);
  });
});

describe("parseTemperatureForm", () => {
  const ctx = { ...CTX, now: new Date("2030-06-01T05:00:00Z") }; // 12:00 in Vietnam
  const entry = "00000000-0000-4000-8000-0000000000e1";

  it("reads a reading in Vietnam time, with a comma or a point", () => {
    expect(
      parseTemperatureForm(
        form({
          measuredOn: "2030-06-01",
          measuredTime: "09:30",
          temperature: "38,5",
          healthEntryId: entry,
          note: "",
        }),
        ctx,
        [entry],
      ),
    ).toEqual({
      ok: true,
      input: {
        childId: CTX.childId,
        measuredAt: "2030-06-01T09:30:00+07:00",
        tenthsC: 385,
        healthEntryId: entry,
        note: null,
      },
    });
    const point = parseTemperatureForm(
      form({ measuredOn: "2030-05-31", measuredTime: "23:00", temperature: "37.2" }),
      ctx,
      [],
    );
    expect(point.ok && point.input.tenthsC).toBe(372);
    expect(point.ok && point.input.healthEntryId).toBeNull();
    const none = parseTemperatureForm(
      form({
        measuredOn: "2030-05-31",
        measuredTime: "23:00",
        temperature: "37",
        healthEntryId: "none",
      }),
      ctx,
      [entry],
    );
    expect(none.ok && none.input.healthEntryId).toBeNull();
  });

  it("refuses a reading later than now, out of range, or of another child's entry", () => {
    const parsed = parseTemperatureForm(
      form({
        measuredOn: "2030-06-01",
        measuredTime: "13:00",
        temperature: "45",
        healthEntryId: "someone-else",
      }),
      ctx,
      [entry],
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.state.errors).toEqual({
      measuredTime: "Thời điểm đo không thể ở tương lai.",
      temperature: "Nhiệt độ phải từ 34,0 đến 43,0 °C.",
      healthEntryId: "Chọn một mục của bé này.",
    });
  });

  it("asks for every required field and a valid time", () => {
    const empty = parseTemperatureForm(form({}), ctx, []);
    expect(empty.ok).toBe(false);
    if (!empty.ok)
      expect(Object.keys(empty.state.errors ?? {}).sort()).toEqual([
        "measuredOn",
        "measuredTime",
        "temperature",
      ]);
    const bad = parseTemperatureForm(
      form({
        measuredOn: "2030-06-01",
        measuredTime: "25:00",
        temperature: "abc",
        note: "n".repeat(501),
      }),
      { ...ctx, locale: "en" },
      [],
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok)
      expect(bad.state.errors).toMatchObject({
        measuredTime: "The time is not a valid time.",
        temperature: "The temperature must be between 34.0 and 43.0 °C.",
      });
  });
});
