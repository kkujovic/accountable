import { describe, expect, it } from "vitest";

import { lookUp, LOOKUP_NAMES, RECORDS_MARK } from "./lookups";
import {
  bill,
  contact,
  DEALS,
  deal,
  INVOICES,
  invoice,
  organization,
  product,
  quote,
  readFrom,
  TODAY,
} from "./test-copilot";
import type { LookupFields, LookupName, LookupRequest } from "./tools";

async function run<Name extends LookupName>(name: Name, fields: LookupFields[Name], records: Record<string, unknown>) {
  const { read, paths } = readFrom(records);
  const { line, text } = await lookUp({ name, fields } as LookupRequest, TODAY, read);
  const [mark, json] = text.split("\n");
  const data = mark === RECORDS_MARK ? JSON.parse(json) : undefined;
  return { line, text, data, paths };
}

const names = (records: { name: string }[]) => records.map((record) => record.name);
const numbers = (records: { number: string | null }[]) => records.map((record) => record.number);

describe("deals", () => {
  const deals = (fields: LookupFields["list_deals"]) => run("list_deals", fields, { "/deals": DEALS });

  it("closing this week run from Monday to Sunday, open ones only, with late ones marked", async () => {
    const { data, line } = await deals({ close_from: "2026-11-02", close_to: "2026-11-08" });
    expect(names(data.deals)).toEqual(["Northwind rollout", "Harbor renewal", "Sunday order"]);
    expect(data.deals.map((each: { late: boolean }) => each.late)).toEqual([true, false, false]);
    expect(line).toBe("Looked up deals, 3 found");
  });

  it("closing this month take in its first and last days, by close date", async () => {
    const { data } = await deals({ close_from: "2026-11-01", close_to: "2026-11-30" });
    expect(names(data.deals)).toEqual([
      "First of the month",
      "Northwind rollout",
      "Harbor renewal",
      "Sunday order",
      "Next Monday",
      "Month end",
    ]);
  });

  it("give the money written out, with the count and totals worked out", async () => {
    const { data, text } = await deals({ close_from: "2026-11-05", close_to: "2026-11-05" });
    expect(data).toEqual({
      matching: 1,
      left_out: 0,
      total_value: "$48,000",
      total_expected_revenue: "$19,200",
      deals: [
        {
          id: 1,
          name: "Harbor renewal",
          organization: "Harbor & Pine",
          organization_id: 1,
          main_contact: "Dana Reyes",
          stage: "Proposal",
          value: "$48,000",
          probability: "40%",
          expected_revenue: "$19,200",
          close_date: "2026-11-05",
          late: false,
        },
      ],
    });
    expect(text.startsWith(RECORDS_MARK)).toBe(true);
  });

  it.each<[string, LookupFields["list_deals"], string[]]>([
    ["stage", { stages: ["won", "lost"] }, ["Lost this week", "Won this week"]],
    ["organization", { organization_id: 2 }, ["Northwind rollout"]],
    ["lateness", { late: true }, ["October leftover", "First of the month", "Northwind rollout"]],
    ["a stage in a period", { stages: ["won"], close_from: "2026-11-01" }, ["Won this week"]],
  ])("narrow by %s", async (_by, fields, expected) => {
    expect(names((await deals(fields)).data.deals)).toEqual(expected);
  });

  it("include every stage when nothing narrows them", async () => {
    expect((await deals({})).data.matching).toBe(DEALS.length);
  });
});

describe("invoices", () => {
  const invoices = (fields: LookupFields["list_invoices"], path = "/invoices") =>
    run("list_invoices", fields, { [path]: INVOICES });

  it("that are overdue are the ones the backend shows as overdue, latest issued first", async () => {
    const { data, line } = await invoices({ shows_as: "overdue" });
    expect(numbers(data.invoices)).toEqual(["INV-0002", "INV-0003"]);
    expect(data).toMatchObject({ matching: 2, total_value: "$3,000.50", total_owed: "$1,200.00" });
    expect(data.invoices[0]).toMatchObject({ status: "overdue", total: "$500.00", owed: "$200.00" });
    expect(line).toBe("Looked up invoices, 2 found");
  });

  it("are in the Invoices page's order, with drafts last and ties as the API gives them", async () => {
    const { data } = await invoices({});
    expect(numbers(data.invoices)).toEqual(["INV-0002", "INV-0001", "INV-0003", null]);
  });

  it("narrow by due dates, leaving out drafts, which have none", async () => {
    const { data } = await invoices({ due_from: "2026-10-01", due_to: "2026-10-31" });
    expect(numbers(data.invoices)).toEqual(["INV-0003"]);
    expect((await invoices({ due_to: "2026-12-31" })).data.matching).toBe(3);
  });

  it.each([
    ["deal", { deal_id: 1 }, "/invoices?deal_id=1"],
    ["organization", { organization_id: 2 }, "/invoices?organization_id=2"],
  ])("narrow by %s as the page's own panel does", async (_by, fields, path) => {
    expect((await invoices(fields, path)).paths).toEqual([path]);
  });
});

describe("the other lists", () => {
  const organizations = [
    organization(2, "northwind", { industry: "Logistics", open_value: 25000, contact_count: 1, open_deal_count: 2 }),
    organization(1, "Harbor & Pine", { industry: "Retail" }),
  ];

  it("give organizations by name, narrowed by industry whatever its case", async () => {
    const all = await run("list_organizations", {}, { "/organizations": organizations });
    expect(names(all.data.organizations)).toEqual(["Harbor & Pine", "northwind"]);
    const some = await run("list_organizations", { industry: "logistics" }, { "/organizations": organizations });
    expect(some.data.organizations).toEqual([
      expect.objectContaining({ name: "northwind", open_value: "$25,000", contacts: 1, open_deals: 2 }),
    ]);
  });

  it("narrow contacts by status and organization", async () => {
    const records = {
      "/contacts": [contact(2, "Sam Carter", { organization_id: 2, status: "customer" }), contact(1, "Émile Roux")],
    };
    expect(names((await run("list_contacts", {}, records)).data.contacts)).toEqual(["Émile Roux", "Sam Carter"]);
    expect(names((await run("list_contacts", { status: "customer" }, records)).data.contacts)).toEqual(["Sam Carter"]);
    expect(names((await run("list_contacts", { organization_id: 1 }, records)).data.contacts)).toEqual(["Émile Roux"]);
  });

  it.each<["active" | "archived" | undefined, string[]]>([
    ["active", ["Consulting"]],
    ["archived", ["Old kit"]],
    [undefined, ["Consulting", "Old kit"]],
  ])("give %s products by name, with their prices", async (state, expected) => {
    const records = { "/products": [product(2, "Old kit", { active: false }), product(1, "Consulting")] };
    const { data } = await run("list_products", { state }, records);
    expect(names(data.products)).toEqual(expected);
    expect(data.products[0].unit_price).toBe("$49.50");
  });

  const quotes = [
    quote(1, { valid_until: "2026-11-04" }),
    quote(2),
    quote(3, { status: "draft", valid_until: "2026-10-01" }),
  ];

  it.each([
    ["expired", ["QT-0001"]],
    ["sent", ["QT-0002"]],
    ["draft", ["QT-0003"]],
  ] as const)("show a quote as %s by the page's rule", async (status, expected) => {
    const { data } = await run("list_quotes", { status }, { "/quotes": quotes });
    expect(numbers(data.quotes)).toEqual(expected);
  });

  it("give quotes newest first, with their total value, and narrow by deal and organization", async () => {
    const { data } = await run("list_quotes", {}, { "/quotes": quotes });
    expect(numbers(data.quotes)).toEqual(["QT-0003", "QT-0002", "QT-0001"]);
    expect(data.total_value).toBe("$3,000.00");
    const path = "/quotes?deal_id=1&organization_id=1";
    expect((await run("list_quotes", { deal_id: 1, organization_id: 1 }, { [path]: quotes })).paths).toEqual([path]);
  });

  const bills = [
    bill(3, { due_date: "2026-11-20", category: "travel" }),
    bill(1, { due_date: "2026-11-04" }),
    bill(2, { due_date: "2026-11-05" }),
    bill(4, { due_date: "2026-10-01", paid_on: "2026-10-01" }),
  ];
  const billNumbers = (data: { bills: { bill_number: string }[] }) => data.bills.map((each) => each.bill_number);

  it.each<[string, LookupFields["list_bills"], string[]]>([
    ["overdue, where one due today isn't yet", { status: "overdue" }, ["CH-1"]],
    ["unpaid, which takes in overdue ones", { status: "unpaid" }, ["CH-1", "CH-2", "CH-3"]],
    ["paid", { status: "paid" }, ["CH-4"]],
    ["of a category", { category: "travel" }, ["CH-3"]],
    ["due between two days", { due_from: "2026-11-05", due_to: "2026-11-20" }, ["CH-2", "CH-3"]],
  ])("give bills that are %s, by due date", async (_which, fields, expected) => {
    expect(billNumbers((await run("list_bills", fields, { "/bills": bills })).data)).toEqual(expected);
  });

  it("ask for a supplier's bills as their page does", async () => {
    const path = "/bills?organization_id=3";
    const { paths, data } = await run("list_bills", { supplier_id: 3 }, { [path]: bills });
    expect(paths).toEqual([path]);
    expect(data.bills[0]).toMatchObject({ supplier: "Cloudhost", category: "Software", status: "Paid" });
  });
});

describe("a long list", () => {
  it("gives the first 50 in order, with how many match and their total, and how many are left out", async () => {
    const many = Array.from({ length: 60 }, (_, index) => deal(index + 1, `Deal ${index + 1}`, "new", "2026-11-05"));
    const { data, line } = await run("list_deals", {}, { "/deals": many });
    expect(data.deals).toHaveLength(50);
    expect(data).toMatchObject({ matching: 60, left_out: 10, total_value: "$1,830,000" });
    expect(data.deals[49].name).toBe("Deal 50");
    expect(line).toBe("Looked up deals, 60 found");
  });

  it("adds sums past what a number holds to the cent", async () => {
    const large = 4_000_000_000_000_001;
    const rows = [1, 2, 3].map((id) => invoice(id, { total_cents: large, owed_cents: large }));
    const { data } = await run("list_invoices", {}, { "/invoices": rows });
    expect(data.total_value).toBe("$120,000,000,000,000.03");
  });

  it("cuts a long note or description and marks it, never through a character", async () => {
    const notes = `${"a".repeat(999)}😀 and more`;
    const rows = [organization(1, "Harbor & Pine", { notes }), organization(2, "Short", { notes: "b".repeat(1000) })];
    const { data } = await run("list_organizations", {}, { "/organizations": rows });
    expect(data.organizations[0].notes).toBe(`${"a".repeat(999)}😀 [cut]`);
    expect(data.organizations[1].notes).toBe("b".repeat(1000));
  });
});

describe("one record", () => {
  const who = { id: "u1", name: "Pat Quinn" };
  const authorship = { created_at: "2026-10-01T09:00:00Z", created_by: who, updated_at: "", updated_by: null };
  const timeline = {
    total: 30,
    entries: [
      {
        kind: "activity",
        id: 7,
        at: "2026-11-01T10:00:00Z",
        type: "call",
        description: "Talked prices",
        follow_up_date: "2026-11-09",
        follow_up_done: false,
        about: { kind: "deal", id: 1, name: "Harbor renewal" },
        created_by: who,
      },
      {
        kind: "stage_change",
        id: 3,
        at: "2026-10-01T10:00:00Z",
        type: null,
        description: "Moved from New to Proposal",
        follow_up_date: null,
        follow_up_done: false,
        about: { kind: "deal", id: 1, name: "Harbor renewal" },
        created_by: null,
      },
    ],
  };

  it("gives a deal's fields and 20 newest timeline entries, with the ids of its activities", async () => {
    const { data, line, paths } = await run(
      "get_crm_record",
      { kind: "deal", id: 1 },
      { "/deals/1": { ...DEALS[5], ...authorship }, "/deals/1/timeline?limit=20": timeline },
    );
    expect(paths).toEqual(["/deals/1", "/deals/1/timeline?limit=20"]);
    expect(data.deal).toMatchObject({ value: "$48,000", stage: "Proposal", added_by: "Pat Quinn" });
    expect(data.timeline_entries_in_all).toBe(30);
    expect(data.newest_timeline_entries[0]).toMatchObject({ activity_id: 7, type: "call", follow_up_done: false });
    expect(data.newest_timeline_entries[1]).toMatchObject({ type: "stage change" });
    expect(data.newest_timeline_entries[1]).not.toHaveProperty("activity_id");
    expect(line).toBe("Looked up the deal Harbor renewal");
  });

  it.each(["organization", "contact"] as const)("gives a %s with the deals linked to it", async (kind) => {
    const linked = { id: 1, name: "Harbor renewal", stage: "proposal", value: 48000, close_date: "2026-11-05" };
    const path = `/${kind}s/2`;
    const record = { id: 2, name: "Northwind", contacts: [], deals: [linked], ...authorship };
    const { data } = await run(
      "get_crm_record",
      { kind, id: 2 },
      { [path]: record, [`${path}/timeline?limit=20`]: { total: 0, entries: [] } },
    );
    expect(data[kind].deals).toEqual([{ ...linked, stage: "Proposal", value: "$48,000" }]);
    expect(data[kind]).not.toHaveProperty("created_by");
  });

  const line = { id: 1, product_id: 1, name: "Consulting", description: null, quantity: 2, unit_price_cents: 4950 };
  const sums = { lines: [{ ...line, amount_cents: 9900 }], subtotal_cents: 9900, tax_cents: 0, total_cents: 9900 };

  it("gives a quote with its lines and how it shows", async () => {
    const record = {
      ...quote(1, { valid_until: "2026-11-04" }),
      ...sums,
      tax_label: "Tax",
      tax_rate: "0",
      deal: { id: 1, name: "Harbor renewal", stage: "proposal" },
      prepared_for: { organization: "Harbor & Pine", contact: null, email: null },
      sent_on: "2026-10-05",
      decided_on: null,
    };
    const result = await run("get_document", { kind: "quote", id: 1 }, { "/quotes/1": record });
    expect(result.data.quote).toMatchObject({ status: "Expired", total: "$99.00" });
    expect(result.data.quote.lines[0]).toMatchObject({ quantity: 2, unit_price: "$49.50", amount: "$99.00" });
    expect(result.line).toBe("Looked up quote QT-0001");
  });

  it.each([
    ["INV-0002", "Looked up invoice INV-0002"],
    [null, "Looked up a draft invoice"],
  ])("gives invoice %s with its payments", async (number, said) => {
    const payment = { id: 1, paid_on: "2026-11-02", amount_cents: 900, method: "bank_transfer", reference: null };
    const record = {
      ...invoice(2, { number, shows_as: "part_paid" }),
      ...sums,
      tax_label: null,
      tax_rate: "8.875",
      days_late: null,
      paid_cents: 900,
      payments: [payment],
    };
    const result = await run("get_document", { kind: "invoice", id: 2 }, { "/invoices/2": record });
    expect(result.data.invoice).toMatchObject({ status: "part paid", paid: "$9.00", tax_rate: "8.875%" });
    expect(result.data.invoice.payments[0]).toMatchObject({ amount: "$9.00", paid_by: "bank transfer" });
    expect(result.line).toBe(said);
  });
});

describe("the search", () => {
  it("finds records of each kind by part of a name, saying how many more there are", async () => {
    const reply = {
      organizations: { count: 7, results: [{ id: 1, name: "Acme", industry: "Retail" }] },
      deals: { count: 1, results: [{ id: 2, name: "Acme rollout", stage: "new", organization_name: "Acme" }] },
      products: { count: 1, results: [{ id: 3, name: "Acme kit", unit_price_cents: 100 }] },
    };
    const { data, line, paths } = await run(
      "find_records",
      { text: "a&b" },
      {
        "/search?q=a%26b&limit=50": reply,
      },
    );
    expect(paths).toEqual(["/search?q=a%26b&limit=50"]);
    expect(data.organizations).toMatchObject({ matching: 7, left_out: 6 });
    expect(data.deals.records[0]).toEqual({ id: 2, name: "Acme rollout", stage: "New", organization: "Acme" });
    expect(data.products.records[0].unit_price).toBe("$1.00");
    expect(line).toBe("Looked up names, 9 found");
  });
});

describe("the figures", () => {
  it("give the dashboard's own, with every follow-up and its id", async () => {
    const dashboard = {
      today: TODAY,
      late_deals: 2,
      revenue_this_month: 1000,
      revenue_last_month: 0,
      deals_won_this_month: 1,
      deals_won_last_month: 0,
      open_pipeline: 90000,
      open_deals: 8,
      expected_revenue: 30000,
      expected_share: 33,
      months: [{ month: "2026-11", label: "Nov", revenue: 1000, deals: 1 }],
      band: [{ stage: "new", value: 15000, count: 3 }],
      follow_ups: {
        overdue: 1,
        upcoming: 0,
        items: [
          {
            id: 4,
            description: "Call back",
            follow_up_date: "2026-11-01",
            overdue: true,
            about: { kind: "contact", id: 1, name: "Dana Reyes" },
          },
        ],
      },
      recent: [],
    };
    const { data, line } = await run("get_sales_figures", {}, { "/dashboard": dashboard });
    expect(data).toMatchObject({ open_pipeline: "$90,000", expected_share_of_pipeline: "33%" });
    expect(data.pipeline_by_stage).toEqual([{ stage: "New", deals: 3, value: "$15,000" }]);
    expect(data.follow_ups.items[0]).toMatchObject({ activity_id: 4, overdue: true });
    expect(line).toBe("Looked up sales figures and follow-ups");
  });

  it("give what's owed and spent, both sides of the Money section", async () => {
    const sum = { cents: "150000", count: 2 };
    const figure = { total_cents: "5000", count: 1 };
    const owed = {
      owed: sum,
      overdue: sum,
      groups: [{ key: "1_30", ...sum }],
      payments: [{ month: "2026-11", label: "Nov", ...sum }],
    };
    const due = { id: 1, supplier: "Cloudhost", bill_number: "CH-1", due_date: TODAY, category: "software" };
    const spent = {
      owed: figure,
      overdue: figure,
      due: { ...figure, bills: [{ ...due, total_cents: 5000 }] },
      months: [{ month: "2026-11", label: "Nov", total_cents: "5000", categories: { software: "5000", travel: "0" } }],
    };
    const { data } = await run("get_money", {}, { "/invoices/money": owed, "/bills/dashboard": spent });
    expect(data.customers_owe).toEqual({ total: "$1,500.00", count: 2 });
    expect(data.how_late[0]).toMatchObject({ group: "1 to 30 days" });
    expect(data.due_to_suppliers_soon.bills[0]).toMatchObject({ category: "Software", total: "$50.00" });
    expect(data.spending_by_month[0].categories).toEqual({ software: "$50.00" });
  });

  const cashMonth = {
    month: "2026-12",
    kind: "forecast",
    in_cents: "0",
    out_cents: "0",
    expected_in_cents: "20000",
    expected_out_cents: "500",
    likely_cents: "100",
    balance_cents: "-4200",
    balance_with_deals_cents: null,
  };
  const flow = {
    today: TODAY,
    opening: null,
    cash_today: "1000",
    forecast_end: null,
    forecast_end_with_deals: null,
    months: [cashMonth],
  };

  it("give the cash flow, and what's expected in the month asked for", async () => {
    const group = {
      total_cents: "20000",
      items: [{ id: 1, name: "INV-0001", organization: "Harbor & Pine", cents: "20000" }],
    };
    const none = { total_cents: "0", items: [] };
    const records = {
      "/cash-flow": flow,
      "/cash-flow/expected?month=2026-12": {
        month: "2026-12",
        coming_in: group,
        going_out: none,
        likely_deals: none,
      },
    };
    const { data } = await run("get_cash_flow", { month: "2026-12" }, records);
    expect(data.months[0]).toMatchObject({ expected_in: "$200.00", balance: "-$42.00", balance_with_deals: null });
    expect(data.expected.coming_in.items[0]).toMatchObject({ name: "INV-0001", amount: "$200.00" });
    expect((await run("get_cash_flow", {}, records)).paths).toEqual(["/cash-flow"]);
  });

  const statement = {
    revenue_cents: "100000",
    categories: [{ category: "software", name: "Software", cents: "25000" }],
    expenses_cents: "25000",
    profit_cents: "75000",
    margin_tenths: 750,
  };
  const change = (kind: string, value: number | null) => ({ kind, value });
  const profit = {
    today: TODAY,
    months: [{ ...statement, month: "2026-11" }],
    period: {
      ...statement,
      label: "November 2026",
      first: "2026-11-01",
      last: TODAY,
      current: true,
      changes: {
        revenue: change("percent", 5),
        expenses: change("new", null),
        profit: change("none", null),
        margin: change("points", -12),
      },
    },
    previous: { ...statement, label: "October 2026", margin_tenths: null },
  };

  it.each<[LookupFields["get_profit_and_loss"], string]>([
    [{}, "/books/profit-and-loss?period=month"],
    [{ period: "quarter", on: "2026-08-01" }, "/books/profit-and-loss?period=quarter&on=2026-08-01"],
  ])("give profit and loss for %o", async (fields, path) => {
    const { data, paths } = await run("get_profit_and_loss", fields, { [path]: profit });
    expect(paths).toEqual([path]);
    expect(data.figures).toMatchObject({ profit: "$750.00", margin: "75%" });
    expect(data.change_from_previous).toEqual({
      revenue: "+5%",
      expenses: "new",
      profit: null,
      margin: "-1.2 points",
    });
    expect(data.previous_period.figures.margin).toBeNull();
  });

  it.each([
    [undefined, TODAY],
    ["2026-09-30", "2026-09-30"],
  ])("give the balance sheet on %s, with Profit to date worked out as the page does", async (on, day) => {
    const account = (key: string, balance_cents: string) => ({ key, balance_cents });
    const accounts = [
      account("cash", "90000"),
      account("receivable", "10000"),
      account("owners_equity", "25000"),
      account("revenue", "100000"),
      account("expense_software", "25000"),
    ];
    const path = `/books/balances?on=${day}`;
    const { data } = await run("get_balance_sheet", { on }, { [path]: { on: day, accounts } });
    expect(data.owes_and_owners_share["Profit to date"]).toBe("$750.00");
    expect(data).toMatchObject({ owns_in_all: "$1,000.00", owes_and_owners_share_in_all: "$1,000.00" });
    expect(data.balanced).toBe(true);
  });

  const part = { key: "1_30", cents: "5000", count: 1 };
  const item = { id: 1, number: "INV-0001", due_on: "2026-10-30", days_past_due: 6, part: "1_30", cents: "5000" };
  const agedRow = (id: number, items: number) => ({
    id,
    name: `Customer ${id}`,
    parts: [part],
    total_cents: "5000",
    oldest_days_past_due: 6,
    items: Array.from({ length: items }, () => item),
  });

  it.each<[LookupFields["get_aged_balances"], string]>([
    [{ side: "customers" }, "/aged-balances/customers"],
    [{ side: "suppliers", on: "2026-10-31" }, "/aged-balances/suppliers?on=2026-10-31"],
  ])("give aged balances for %o, with at most 50 invoices or bills in all", async (fields, path) => {
    const reply = {
      on: TODAY,
      rows: [agedRow(1, 40), agedRow(2, 30)],
      totals: { parts: [part], total_cents: "10000" },
    };
    const { data } = await run("get_aged_balances", fields, { [path]: reply });
    expect(data.total).toBe("$100.00");
    expect(data[fields.side].map((row: { items: unknown[] }) => row.items.length)).toEqual([40, 10]);
    expect(data[fields.side][1].items_left_out).toBe(20);
    expect(data[fields.side][0].items[0]).toMatchObject({ how_late: "1 to 30 days", owed: "$50.00" });
  });

  it("give the journal's entries, narrowed, with how many match in all", async () => {
    const entry = {
      entry_date: TODAY,
      description: "Invoice issued",
      document: "INV-0001",
      lines: [{ account: "receivable", debit_cents: 100, credit_cents: 0 }],
    };
    const path = "/books/entries?account=cash&from=2026-10-01&to=2026-10-31&q=INV&limit=50";
    const fields = { account: "cash", from: "2026-10-01", to: "2026-10-31", text: "INV" };
    const { data, line } = await run("list_journal_entries", fields, { [path]: { total: 70, entries: [entry] } });
    expect(data).toMatchObject({ matching: 70, left_out: 69 });
    expect(data.entries[0].lines).toEqual([{ account: "receivable", debit: "$1.00" }]);
    expect(line).toBe("Looked up the journal, 70 found");
  });
});

describe("a read that fails", () => {
  it.each<[LookupName, object, string]>([
    ["list_deals", {}, "Couldn't look up deals."],
    ["get_crm_record", { kind: "contact", id: 9 }, "Couldn't look up the contact."],
    ["get_document", { kind: "invoice", id: 9 }, "Couldn't look up the invoice."],
  ])("says so for %s, and tells the model why", async (name, fields, said) => {
    const { line, text } = await run(name, fields as never, {});
    expect(line).toBe(said);
    expect(text).toBe(`${said} That record no longer exists.`);
  });

  it("isn't hidden when it's the app's own mistake", async () => {
    const read = async () => {
      throw new TypeError("a bug");
    };
    await expect(lookUp({ name: "list_deals", fields: {} }, TODAY, read)).rejects.toThrow("a bug");
  });

  it("has a lookup for each of the 17", () => {
    expect(LOOKUP_NAMES).toHaveLength(17);
  });
});
