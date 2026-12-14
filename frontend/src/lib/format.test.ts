import {
  addDays,
  daysBetween,
  dueLabel,
  initials,
  lateLabel,
  localTime,
  money,
  moneyShort,
  monthName,
  percent,
  plainDate,
  shortDate,
  timeAgo,
  toCents,
} from "./format";

describe("money", () => {
  test("cents to whole dollars with the currency sign", () => {
    expect(money(12_500_000)).toBe("$125,000");
    expect(money(0)).toBe("$0");
    expect(money(4_999)).toBe("$50"); // rounds to whole dollars (G7)
    expect(money(4_949)).toBe("$49");
    expect(money(25_000_000_000)).toBe("$250,000,000");
  });
  test("large totals add USD (Concern 13)", () => {
    expect(money(142_050_000, { usd: true })).toBe("$1,420,500 USD");
  });
  test("short form for charts", () => {
    expect(moneyShort(18_200_000)).toBe("$182k");
    expect(moneyShort(142_050_000)).toBe("$1.42M");
    expect(moneyShort(100_000_000)).toBe("$1M");
    expect(moneyShort(250_000)).toBe("$2.5k");
    expect(moneyShort(0)).toBe("$0");
  });
  test("dollars to cents", () => {
    expect(toCents(125000)).toBe(12_500_000);
    expect(toCents(19.99)).toBe(1999);
  });
});

test("percentages", () => {
  expect(percent(68)).toBe("68%");
  expect(percent(67.6)).toBe("68%");
  expect(percent(null)).toBe("—");
});

describe("plain dates show the same day in any time zone", () => {
  test("formats", () => {
    expect(shortDate("2027-02-15")).toBe("15 Feb");
    expect(plainDate("2026-12-01")).toBe("1 Dec 2026");
    expect(plainDate("2026-12-31")).toBe("31 Dec 2026");
    expect(monthName("2026-11")).toBe("Nov");
    expect(monthName("2026-11", true)).toBe("November");
  });
  test("day arithmetic crosses months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-11", "2026-12-04")).toBe(-7);
  });
});

test("UTC times are shown in local time", () => {
  const utc = "2026-12-11T14:05:00Z";
  const d = new Date(utc);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  expect(localTime(utc)).toContain(`${hh}:${mm}`);
  expect(localTime(utc)).toContain(String(d.getDate()));
});

describe("relative times", () => {
  const now = new Date(2026, 11, 11, 15, 0);
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  test("ago", () => {
    expect(timeAgo(ago(20_000), now)).toBe("just now");
    expect(timeAgo(ago(5 * 60_000), now)).toBe("5 minutes ago");
    expect(timeAgo(ago(2 * 3_600_000), now)).toBe("2 hours ago");
    expect(timeAgo(new Date(2026, 11, 10, 9).toISOString(), now)).toBe("Yesterday");
    expect(timeAgo(new Date(2026, 11, 8, 9).toISOString(), now)).toBe("3 days ago");
    expect(timeAgo(new Date(2026, 9, 1, 9).toISOString(), now)).toBe("1 Oct 2026");
  });
  test("late and due labels", () => {
    expect(lateLabel(1)).toBe("Late by 1 day");
    expect(lateLabel(14)).toBe("Late by 14 days");
    expect(dueLabel(-1)).toBe("Overdue · 1 day");
    expect(dueLabel(-5)).toBe("Overdue · 5 days");
    expect(dueLabel(0)).toBe("Today");
    expect(dueLabel(1)).toBe("Tomorrow");
    expect(dueLabel(6)).toBe("In 6 days");
  });
});

test("initials", () => {
  expect(initials("Priya Raman")).toBe("PR");
  expect(initials("Tomás Ortega")).toBe("TO");
  expect(initials(null)).toBe("");
});
