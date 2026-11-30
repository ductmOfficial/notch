import { expect, type Page, test } from "@playwright/test";

import { PARENT, SIGNED_IN } from "./constants";
import { signInLink, sentTo } from "./mail";

// These tests change the shared database; the mobile project skips this file (playwright.config.ts).

test("today shows the child, the next appointment and the latest measurements", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mây được");
  await expect(page.getByText("Lịch hẹn tiêm tiếp theo")).toBeVisible();
  // The demo child's flu dose is overdue, so it comes first: the disease, then the vaccine.
  await expect(page.getByText("Cúm", { exact: true })).toBeVisible();
  await expect(page.getByText("Vaxigrip · mũi 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cân nặng" })).toBeVisible();
  // Each measurement comes with its WHO reading and the normal range at the child's age.
  await expect(page.getByText(/^Bình thường ở .+ tuổi .+: .+ kg$/)).toBeVisible();
  await expect(page.getByText(/^Bình thường ở .+ tuổi .+: .+ cm$/)).toBeVisible();
  // The countdown ring says the same in words; the percentile bar is a reference under the label.
  await expect(page.getByRole("img", { name: /^Quá hạn \d+ ngày$/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Bách phân vị \d+ theo chuẩn WHO/ })).toHaveCount(2);
  await expect(page.getByRole("navigation", { name: "Ghi nhanh" }).getByRole("link")).toHaveCount(
    4,
  );
  await expect(page.getByText(/kg so với lần trước$/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "30 ngày tới" })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Đã tiêm \d+ trong \d+ mũi/ })).toBeVisible();
});

test("quick add leads to the measurement form", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Thêm nhanh" }).filter({ visible: true }).click();
  await page.getByRole("link", { name: /Thêm lần đo/ }).click();
  await expect(page).toHaveURL(/\/growth\/new$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thêm lần đo");
});

test("a measurement with an invalid weight is refused, then saved once fixed", async ({ page }) => {
  await page.goto("/growth/new");
  await page.getByLabel("Ngày đo").fill("2026-11-01");
  await page.getByLabel("Cân nặng (kg)").fill("abc");
  await page.getByRole("button", { name: "Thêm lần đo" }).click();
  const weight = page.getByLabel("Cân nặng (kg)");
  await expect(weight).toHaveAttribute("aria-invalid", "true");
  await expect(weight).toHaveValue("abc");

  await weight.fill("10,05");
  await page.getByLabel("Chiều dài / cao (cm)").fill("79,8");
  await page.getByRole("button", { name: "Thêm lần đo" }).click();
  await expect(page).toHaveURL(/\/growth$/);
  const row = page.getByRole("row").filter({ hasText: "01/11/2026" });
  await expect(row).toContainText("10,05");
  await expect(row).toContainText("79,8");
});

test("a measurement can be deleted after confirming in a dialog", async ({ page }) => {
  await page.goto("/growth");
  await page.getByRole("link", { name: "Sửa lần đo 01/11/2026" }).click();
  await page.getByRole("button", { name: "Xoá lần đo này" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Xoá lần đo 01/11/2026?" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Huỷ" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/edit$/);

  await page.getByRole("button", { name: "Xoá lần đo này" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xoá" }).click();
  await expect(page).toHaveURL(/\/growth$/);
  await expect(page.getByRole("row").filter({ hasText: "01/11/2026" })).toHaveCount(0);
});

test("recording a dose picks the vaccine from the list and books the next one", async ({
  page,
}) => {
  await page.goto("/vaccines/record");
  await page.getByRole("button", { name: /Vaccine/ }).click();
  await page.getByRole("option", { name: "Rotarix" }).click();
  const doseNumbers = page.getByLabel("Mũi số", { exact: true });
  await doseNumbers.first().fill("3");
  await doseNumbers.nth(1).fill("4");
  await page.getByLabel("Ngày tiêm").fill("2026-11-02");
  await page.getByLabel("Ngày hẹn").fill("2027-01-04");
  await page.getByRole("button", { name: "Ghi nhận mũi tiêm" }).click();

  await expect(page).toHaveURL(/\/vaccines$/);
  const history = page.getByRole("list", { name: /Lịch sử tiêm/ });
  await expect(history.getByRole("listitem").filter({ hasText: "02/11/2026" })).toContainText(
    "Rotarix · mũi 3",
  );
  await expect(history.getByRole("listitem").filter({ hasText: "02/11/2026" })).toContainText(
    "Sản xuất: GSK, Bỉ",
  );
  const appointments = page.getByRole("list", { name: "Lịch hẹn" });
  await expect(appointments.getByRole("listitem").filter({ hasText: "04/01/2027" })).toContainText(
    "Rotarix · mũi 4",
  );
  await expect(appointments.getByRole("listitem").filter({ hasText: "04/01/2027" })).toContainText(
    "Tiêu chảy do rotavirus",
  );
});

test("an appointment can be added, edited and deleted", async ({ page }) => {
  await page.goto("/vaccines/appointments/new");
  await page.getByRole("button", { name: /Vaccine/ }).click();
  await page.getByRole("option", { name: "Bexsero" }).click();
  await page.getByLabel("Mũi số").fill("4");
  await page.getByLabel("Ngày hẹn").fill("2027-05-10");
  await page.getByRole("button", { name: "Thêm lịch hẹn" }).click();
  await expect(page).toHaveURL(/\/vaccines$/);
  const appointments = page.getByRole("list", { name: "Lịch hẹn" });
  const item = appointments.getByRole("listitem").filter({ hasText: "Bexsero · mũi 4" });
  await expect(item).toContainText("10/05/2027");

  await item.getByRole("link", { name: "Sửa" }).click();
  await page.getByLabel("Ngày hẹn").fill("2027-05-17");
  await page.getByRole("button", { name: "Lưu lịch hẹn" }).click();
  await expect(item).toContainText("17/05/2027");

  await item.getByRole("link", { name: "Sửa" }).click();
  await page.getByRole("button", { name: "Xoá lịch hẹn này" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xoá" }).click();
  await expect(page).toHaveURL(/\/vaccines$/);
  await expect(item).toHaveCount(0);
});

test("the calendar file lists appointments with generic titles only", async ({ request }) => {
  const res = await request.get("/calendar.ics");
  expect(res.headers()["content-type"]).toContain("text/calendar");
  const ics = await res.text();
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toContain("SUMMARY:Lịch tiêm cho bé");
  expect(ics).not.toContain("Mây");
});

/** The page switches before the server action stores the cookie; reload only once it has. */
async function cookieSaved(page: Page, name: string, value: string | undefined) {
  await expect
    .poll(async () => (await page.context().cookies()).find((c) => c.name === name)?.value)
    .toBe(value);
}

test("the theme chosen in settings applies at once and survives a reload", async ({ page }) => {
  await page.goto("/settings");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-theme");

  // The radio inputs are visually hidden inside their segment labels, as in a segmented button.
  await page.locator("label").filter({ hasText: "Tối" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await cookieSaved(page, "notch-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Tối" })).toBeChecked();

  await page.locator("label").filter({ hasText: "Theo hệ thống" }).click();
  await expect(html).not.toHaveAttribute("data-theme");
  await cookieSaved(page, "notch-theme", undefined);
  await page.reload();
  await expect(html).not.toHaveAttribute("data-theme");
});

test("the palette applies at once and survives a reload", async ({ page }) => {
  await page.goto("/settings");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-palette");

  await page.locator("label").filter({ hasText: "Huyên thảo" }).click();
  await expect(html).toHaveAttribute("data-palette", "daylily");
  await cookieSaved(page, "notch-palette", "daylily");
  await page.reload();
  await expect(html).toHaveAttribute("data-palette", "daylily");
  await expect(page.getByRole("radio", { name: "Huyên thảo" })).toBeChecked();
  // Only the daylily drawings show.
  await expect(page.locator(".motif-lotus").filter({ visible: true })).toHaveCount(0);
  await expect(page.locator(".motif-daylily").filter({ visible: true }).first()).toBeVisible();

  await page.locator("label").filter({ hasText: "Mây" }).click();
  await expect(html).toHaveAttribute("data-palette", "cloud");
  await cookieSaved(page, "notch-palette", "cloud");
  await expect(page.locator(".motif-cloud").filter({ visible: true }).first()).toBeVisible();
  await expect(page.locator(".motif-daylily").filter({ visible: true })).toHaveCount(0);

  for (const [label, palette] of [
    ["Gấu bông", "teddy"],
    ["Em bé", "baby"],
  ] as const) {
    await page.locator("label").filter({ hasText: label }).click();
    await expect(html).toHaveAttribute("data-palette", palette);
    await cookieSaved(page, "notch-palette", palette);
    await expect(page.locator(`.motif-${palette}`).filter({ visible: true }).first()).toBeVisible();
    await expect(page.locator(".motif-cloud").filter({ visible: true })).toHaveCount(0);
  }

  await page.locator("label").filter({ hasText: "Sen" }).click();
  await expect(html).not.toHaveAttribute("data-palette");
  await cookieSaved(page, "notch-palette", undefined);
  await page.reload();
  await expect(html).not.toHaveAttribute("data-palette");
  await expect(
    page
      .locator(".motif-daylily, .motif-cloud, .motif-teddy, .motif-baby")
      .filter({ visible: true }),
  ).toHaveCount(0);
  await expect(page.locator(".motif-lotus").filter({ visible: true }).first()).toBeVisible();
});

test("the language follows the browser and can be changed in settings", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US", storageState: SIGNED_IN });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mây is");

  await page.goto("/settings");
  await page.locator("label").filter({ hasText: "Tiếng Việt" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cài đặt");
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mây được");
  await context.close();
});

test("form errors come in the page's language", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US", storageState: SIGNED_IN });
  const page = await context.newPage();
  await page.goto("/growth/new");
  await page.getByLabel("Weight (kg)").fill("abc");
  await page.getByRole("button", { name: "Add measurement" }).click();
  await expect(page.getByText("The weight must be a number, for example 8.6.")).toBeVisible();
  await context.close();
});

test("the calendar link works without a session, once per family, until revoked", async ({
  page,
  playwright,
  baseURL,
}) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Tạo link lịch" }).click();
  const field = page.getByLabel("Link đăng ký lịch");
  await expect(field).toHaveValue(/\/calendar\/[\w-]{43}\.ics$/);
  const url = new URL(await field.inputValue());
  await expect(page.getByRole("link", { name: "Thêm vào Lịch" })).toHaveAttribute(
    "href",
    `webcal://${url.host}${url.pathname}`,
  );

  // A calendar app has no session: the token alone opens the feed.
  const calendarApp = await playwright.request.newContext({ baseURL });
  const feed = await calendarApp.get(url.pathname, { maxRedirects: 0 });
  expect(feed.status()).toBe(200);
  expect(feed.headers()["content-type"]).toContain("text/calendar");
  const body = await feed.text();
  expect(body).toContain("BEGIN:VCALENDAR");
  expect(body).toContain("SUMMARY:Lịch tiêm cho bé");
  expect(body).not.toContain("Mây");
  expect((await calendarApp.get("/calendar/not-a-token.ics")).status()).toBe(404);

  // The link is shown once; afterwards only its dates.
  await page.reload();
  await expect(page.getByLabel("Link đăng ký lịch")).toHaveCount(0);
  await expect(page.getByText(/Lịch đọc lần cuối ngày/)).toBeVisible();

  await page.getByRole("button", { name: "Thu hồi link" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Thu hồi link" }).click();
  await expect(page.getByRole("button", { name: "Tạo link lịch" })).toBeVisible();
  expect((await calendarApp.get(url.pathname)).status()).toBe(404);
  await calendarApp.dispose();
});

test("a backup downloads and restores the same records", async ({ page }) => {
  const download = await page.request.get("/backup.json");
  expect(download.status()).toBe(200);
  expect(download.headers()["content-disposition"]).toMatch(/notch-backup-\d{4}-\d{2}-\d{2}\.json/);
  const backup = (await download.json()) as {
    format: string;
    children: { name: string; measurements: unknown[]; vaccinations: unknown[] }[];
  };
  expect(backup.format).toBe("notch-backup");
  expect(backup.children.map((c) => c.name)).toEqual(["Mây"]);

  await page.goto("/settings");
  const fileInput = page.getByLabel("Khôi phục từ file…");
  await expect(fileInput).toBeEnabled();

  // Not a backup: refused before anything is sent.
  await fileInput.setInputFiles({
    name: "other.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"hello":"world"}'),
  });
  await expect(page.getByRole("alert").filter({ hasText: "không phải bản sao lưu" })).toBeVisible();

  await fileInput.setInputFiles({
    name: "notch-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  const [child] = backup.children;
  await expect(
    page.getByText(
      `1 bé, ${String(child?.measurements.length)} lần đo, ${String(child?.vaccinations.length)} mũi tiêm`,
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Khôi phục" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Đã khôi phục: 1 bé" })).toBeVisible();

  // The same records come back.
  const again = (await (await page.request.get("/backup.json")).json()) as typeof backup;
  expect({ ...again, exportedAt: "" }).toEqual({ ...backup, exportedAt: "" });
  await page.goto("/");
  await expect(page.locator("main h1")).toContainText("Mây");
});

test("the PDF report downloads from Today, with a generic file name", async ({ page }) => {
  await page.goto("/");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Xuất PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^notch-report-\d{4}-\d{2}-\d{2}\.pdf$/);
  const response = await page.request.get(
    new URL(download.url()).pathname + new URL(download.url()).search,
  );
  expect(response.headers()["content-type"]).toBe("application/pdf");
  const body = await response.body();
  expect(body.subarray(0, 5).toString()).toBe("%PDF-");
  expect(body.length).toBeGreaterThan(20_000);
});

test("the TCMR schedule lists every dose by age, next to what is recorded", async ({ page }) => {
  await page.goto("/vaccines");
  const card = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Lịch tiêm chủng mở rộng (TCMR)" }),
  });
  await card.getByText(/Đến tuổi bé: đã ghi \d+\/\d+ mũi theo lịch/).click();
  await expect(card.getByRole("img", { name: /^(Đã ghi|Chưa ghi)$/ })).toHaveCount(37);
  await expect(card.getByText(/^Sơ sinh/)).toBeVisible();
  await expect(card.getByText(/Thông tư 52\/2025\/TT-BYT/)).toBeVisible();
});

test("numerology is reached from a card on Today, just for fun", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Thần số học của Mây" }).click();
  await expect(page).toHaveURL(/\/numerology$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thần số học của Mây");
  await expect(page.getByText("không có cơ sở khoa học")).toBeVisible();
  // Mây, born 20/05/2025: 2+0+2+5+0+5+2+0 = 16 → 1+6 = 7.
  await expect(page.getByText("2+0+2+5+0+5+2+0 = 16 → 1+6 = 7")).toBeVisible();
  // Not in the navigation, nor in Settings.
  await expect(page.getByRole("navigation").getByRole("link", { name: /Thần số học/ })).toHaveCount(
    0,
  );
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: /Thần số học/ })).toHaveCount(0);
});

test("the child's profile takes the birth-certificate and English names", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("link", { name: "Sửa hồ sơ" }).click();
  await expect(page).toHaveURL(/\/child\/edit\?child=/);
  // Fictional names for the demo child.
  await page.getByLabel("Tên khai sinh").fill("Lê Minh Mây");
  await page.getByLabel("Tên tiếng Anh").fill("Mia");
  await page.getByLabel("Giờ sinh").fill("08:40");
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByText("Tên khai sinh: Lê Minh Mây")).toBeVisible();
  await expect(page.getByText("Tên tiếng Anh: Mia")).toBeVisible();

  // Numerology now reads the birth-certificate name and adds the English one.
  await page.goto("/numerology");
  await expect(page.getByText("3+5+4+9+5+8+4+1+7 = 46 → 4+6 = 10 → 1+0 = 1")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Số tên tiếng Anh" })).toBeVisible();
  await expect(page.getByText("Chưa có tên khai sinh")).toHaveCount(0);
});

test("a milestone is added from the child's page and shows on the timeline", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).getByRole("link").click();
  await expect(page).toHaveURL(/\/child\?child=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mây");
  await page.getByRole("link", { name: "Thêm cột mốc" }).first().click();
  await page.getByLabel("Cột mốc", { exact: true }).fill("Chiếc răng đầu tiên");
  await page.getByLabel("Ngày", { exact: true }).fill("2026-01-15");
  await page.getByRole("button", { name: "Thêm cột mốc" }).click();
  await expect(page).toHaveURL(/\/child\?child=/);
  const timeline = page.getByRole("region", { name: "Dòng thời gian" });
  await expect(timeline.getByText("Chiếc răng đầu tiên")).toBeVisible();
  await expect(timeline.getByRole("heading", { name: "Tháng 1/2026" })).toBeVisible();
  // Filters keep one kind.
  await page.getByRole("link", { name: "Mũi tiêm", exact: true }).click();
  await expect(timeline.getByText("Chiếc răng đầu tiên")).toHaveCount(0);
  // Today remembers the latest milestone.
  await page.goto("/");
  const memories = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Kỷ niệm" }) });
  await expect(memories).toContainText("Cột mốc gần nhất · 15/01/2026");
  await expect(memories).toContainText("Chiếc răng đầu tiên");
});

test("an illness and its temperatures go in the health log", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sức khoẻ" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sức khoẻ");

  await page.getByRole("link", { name: "Ghi sức khoẻ" }).click();
  await page.getByLabel("Nội dung", { exact: true }).fill("Sốt sau tiêm");
  await page.getByRole("button", { name: "Ghi sức khoẻ" }).click();
  await expect(page).toHaveURL(/\/health\?child=/);
  await expect(page.getByText("Sốt sau tiêm")).toBeVisible();

  // A reading from the ongoing illness is attached to it.
  await page.getByRole("link", { name: "Đo nhiệt độ: Sốt sau tiêm" }).click();
  await page.getByLabel("Nhiệt độ (°C)").fill("44");
  await page.getByRole("button", { name: "Đo nhiệt độ" }).click();
  await expect(page.getByText("Nhiệt độ phải từ 34,0 đến 43,0 °C.")).toBeVisible();
  await page.getByLabel("Nhiệt độ (°C)").fill("38,6");
  await page.getByRole("button", { name: "Đo nhiệt độ" }).click();
  await expect(page).toHaveURL(/\/health\?child=/);
  await expect(page.getByText("38,6 °C").first()).toBeVisible();
  await expect(page.getByText("Thuộc: Sốt sau tiêm")).toBeVisible();
  await expect(page.getByText("1 lần đo nhiệt độ")).toBeVisible();

  // Today shows the reading while it is recent.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sức khoẻ" })).toBeVisible();
  await expect(page.getByText("38,6 °C")).toBeVisible();

  // The illness ends; the reading stays.
  await page.goto("/health");
  await page.getByRole("link", { name: "Sửa: Sốt sau tiêm" }).click();
  await page.getByRole("button", { name: "Xoá mục này" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xoá" }).click();
  await expect(page).toHaveURL(/\/health/);
  await expect(page.getByText("Sốt sau tiêm")).toHaveCount(0);
  await expect(page.getByText("38,6 °C").first()).toBeVisible();
});

test("after a dose given today, Today and Vaccines ask to take the temperature", async ({
  page,
}) => {
  await page.goto("/vaccines/record");
  await page.getByRole("button", { name: /Vaccine/ }).click();
  await page.getByRole("option", { name: "Rotarix" }).click();
  await page.getByLabel("Mũi số", { exact: true }).first().fill("5");
  await page.getByRole("button", { name: "Ghi nhận mũi tiêm" }).click();
  await expect(page).toHaveURL(/\/vaccines$/);

  const card = page.locator("section").filter({ hasText: "Theo dõi sau tiêm" });
  await expect(card).toContainText("Mây được tiêm Rotarix hôm nay.");
  await expect(card).toContainText("Đưa bé đi khám ngay nếu sốt từ 39 °C");
  await card.getByRole("link", { name: "Đo nhiệt độ" }).click();
  await page.getByLabel("Nhiệt độ (°C)").fill("37,8");
  await page.getByRole("button", { name: "Đo nhiệt độ" }).click();
  await expect(page).toHaveURL(/\/health\?child=/);

  await page.goto("/");
  const today = page.locator("section").filter({ hasText: "Theo dõi sau tiêm" });
  await expect(today).toContainText("37,8 °C");
  await expect(today).toContainText("Hơi ấm");
});

test("an owner adds a relative as a viewer, allows editing, then removes them", async ({
  page,
  browser,
}) => {
  const relative = "grandma@example.com";
  await page.goto("/settings");
  const members = page.getByRole("list", { name: "Thành viên gia đình" });
  await expect(members).toContainText(PARENT);
  await expect(members).toContainText("Chủ gia đình");
  await page.getByLabel("Email").fill(relative);
  await page.getByRole("button", { name: "Thêm thành viên" }).click();
  await expect(page.getByRole("status").filter({ hasText: relative })).toBeVisible();
  await expect(page.getByText("Chờ đăng nhập lần đầu")).toBeVisible();

  // The relative signs in with an email link, like the parents.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const other = await context.newPage();
  const before = await sentTo(relative);
  await other.goto("/sign-in");
  await other.getByLabel("Email").fill(relative);
  await other.getByRole("button", { name: "Gửi link đăng nhập" }).click();
  await other.goto(await signInLink(relative, before));
  await expect(other.locator("main h1")).toContainText("Mây");

  // A viewer reads everything but sees no way to change it.
  await expect(other.getByRole("button", { name: "Thêm nhanh" })).toHaveCount(0);
  await other.goto("/health");
  await expect(other.getByRole("link", { name: "Ghi sức khoẻ" })).toBeHidden();
  await other.goto("/growth/new");
  await expect(other.getByText("Bạn đang xem với quyền người xem")).toBeVisible();
  await expect(other.getByRole("button", { name: "Lưu" })).toHaveCount(0);
  await other.goto("/settings");
  await expect(other.getByText("Quyền: Người xem")).toBeVisible();
  await expect(other.getByRole("list", { name: "Chia sẻ trang của bé" })).toHaveCount(0);
  await expect(other.getByRole("list", { name: "Thành viên gia đình" })).toHaveCount(0);

  // The owner allows editing: the form appears for the relative.
  await page.reload();
  const row = members.getByRole("listitem").filter({ hasText: relative });
  await expect(row).toContainText("Người xem");
  await row.getByRole("button", { name: "Cho phép sửa" }).click();
  await expect(row).toContainText("Người sửa");
  await other.goto("/growth/new");
  await expect(other.getByLabel("Ngày đo")).toBeVisible();

  // Removed from the family: signed out on the next visit, and no new link.
  await row.getByRole("button", { name: "Xoá khỏi gia đình" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xoá" }).click();
  await expect(members).not.toContainText(relative);
  await other.goto("/");
  await expect(other).toHaveURL(/\/sign-in$/);
  const sent = await sentTo(relative);
  await other.getByLabel("Email").fill(relative);
  await other.getByRole("button", { name: "Gửi link đăng nhập" }).click();
  await expect(other.getByRole("status")).toContainText(relative);
  expect(await sentTo(relative)).toBe(sent);
  await context.close();
});

test("a due date shows the leap weeks on Today, on their page and on the child's page", async ({
  page,
}) => {
  const vietnamDay = (offsetDays: number) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(
      new Date(Date.now() + offsetDays * 86_400_000),
    );
  await page.goto("/leaps");
  await expect(page.getByText("Thêm ngày dự sinh trong hồ sơ của Mây")).toBeVisible();

  // Born and due 36 weeks ago: inside the sixth leap (weeks 33 to 38).
  const born = vietnamDay(-36 * 7);
  await page.getByRole("link", { name: "Thêm ngày dự sinh" }).click();
  await expect(page).toHaveURL(/\/child\/edit\?child=/);
  const birthDate = page.getByLabel("Ngày sinh", { exact: true });
  const original = await birthDate.inputValue();
  await birthDate.fill(born);
  const dueDate = page.getByLabel("Ngày dự sinh (không bắt buộc)");
  await dueDate.fill(vietnamDay(-36 * 7 + 200));
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(
    page.getByText("Ngày dự sinh phải từ 4 tuần trước tới 20 tuần sau ngày sinh."),
  ).toBeVisible();
  await dueDate.fill(born);
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page).toHaveURL(/\/settings$/);

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Mây đang trong giai đoạn 6: Phân loại" }),
  ).toBeVisible();
  await expect(page.getByText("tuần 36 tính từ ngày dự sinh")).toBeVisible();
  await expect(page.getByText("Hết giai đoạn 6 · Phân loại")).toBeVisible();
  await page.getByRole("link", { name: "Xem lịch 10 giai đoạn" }).click();
  await expect(page).toHaveURL(/\/leaps\?child=/);
  await expect(page.getByText("hôm nay là tuần thứ 36")).toBeVisible();
  const leaps = page.getByRole("list", { name: "Tuần khủng hoảng" });
  await expect(leaps.getByRole("listitem")).toHaveCount(10);
  const current = leaps.locator("[aria-current=step]");
  await expect(current).toContainText("6 · Phân loại");
  await expect(current).toContainText("Đang diễn ra");

  await page.goto("/child?tab=about");
  await expect(page.getByText("Mây đang trong giai đoạn 6: Phân loại.")).toBeVisible();

  // In the week before a period, Today says it is coming: the sixth starts 33.5 weeks (234.5
  // days, rounded to 235) after the due date, so a due date 232 days ago puts it 3 days away.
  await page.goto("/child/edit");
  await page.getByLabel("Ngày sinh", { exact: true }).fill(vietnamDay(-232));
  await page.getByLabel("Ngày dự sinh (không bắt buộc)").fill(vietnamDay(-232));
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Sắp tới: giai đoạn 6 · Phân loại" }),
  ).toBeVisible();
  await expect(page.getByText(/còn 3 ngày/)).toBeVisible();

  // Back to the demo child's birth date, without a due date, for the other tests.
  await page.goto("/child/edit");
  await page.getByLabel("Ngày sinh", { exact: true }).fill(original);
  await page.getByLabel("Ngày dự sinh (không bắt buộc)").fill("");
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.goto("/");
  await expect(page.getByText("Tuần khủng hoảng")).toHaveCount(0);
});
