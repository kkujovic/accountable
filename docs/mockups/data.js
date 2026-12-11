// Shared sample data for the three mockups, so they differ in design only.
// "Today" is Friday 11 December 2026.
window.MOCK = (() => {
  const stages = [
    { key: "new", label: "New", p: 10, color: "#118AB2", ink: "#0E7596", tint: "#E3F1F6", text: "#fff" },
    { key: "qualified", label: "Qualified", p: 25, color: "#FFC145", ink: "#8A5A00", tint: "#FFF6E3", text: "#073B4C" },
    { key: "proposal", label: "Proposal", p: 50, color: "#F78C6B", ink: "#B4502F", tint: "#FEEFEA", text: "#073B4C" },
    { key: "negotiation", label: "Negotiation", p: 75, color: "#073B4C", ink: "#073B4C", tint: "#E1E8EA", text: "#fff" },
    { key: "won", label: "Won", p: 100, color: "#06D6A0", ink: "#047A5B", tint: "#E1F9F2", text: "#073B4C" },
    { key: "lost", label: "Lost", p: 0, color: "#5B7A85", ink: "#53707A", tint: "#EBEFF0", text: "#fff" },
  ];

  const d = (name, org, value, close, contact, extra = {}) => ({ name, org, value, close, contact, ...extra });

  const deals = {
    new: [
      d("Fleet tracking pilot", "Tidewater Ports", 18000, "15 Feb", "Priya Raman"),
      d("District licence", "Juniper Schools", 64000, "20 Mar", "Marcus Bell"),
      d("Analytics add-on", "Riverbend Foods", 12500, "30 Jan", "Ana Souza"),
      d("Document workflow", "Granite Legal", 27500, "28 Feb", "Tom Hale"),
      d("Team subscription", "Vantage Media", 9000, "4 Dec", "Lena Ortiz", { late: 7 }),
      d("Support portal", "Orbit Telecom", 48000, "10 Apr", "Dev Patel"),
      d("Booking integration", "Pinecrest Hotels", 35000, "5 Mar", "Grace Kim"),
    ],
    qualified: [
      d("Patient scheduling suite", "Halcyon Health", 96000, "22 Jan", "Owen Brooks"),
      d("Store analytics", "Brightline Retail", 42500, "18 Dec", "Mia Chen"),
      d("Route planning module", "Atlas Freight", 75000, "12 Feb", "Jonas Weber"),
      d("Claims portal implementation", "Solace Insurance", 120000, "31 Mar", "Fatima Noor"),
      d("Shop floor licences", "Kestrel Manufacturing", 31000, "27 Nov", "Leo Grant", { late: 14 }),
      d("Field app rollout", "Copperleaf Energy", 24000, "15 Jan", "Hana Sato"),
    ],
    proposal: [
      d("Enterprise platform", "Meridian Bank", 250000, "29 Jan", "Ruth Adeyemi"),
      d("Warehouse module", "Northwind Logistics", 68000, "22 Dec", "Sam Carter"),
      d("Implementation services", "Pinecrest Hotels", 54000, "5 Feb", "Grace Kim"),
      d("Data migration", "Halcyon Health", 38000, "8 Dec", "Owen Brooks", { late: 3 }),
      d("Annual renewal", "Orbit Telecom", 52000, "30 Dec", "Dev Patel"),
    ],
    negotiation: [
      d("Platform subscription", "Solace Insurance", 148000, "19 Dec", "Fatima Noor"),
      d("Multi-store rollout", "Brightline Retail", 112000, "8 Jan", "Mia Chen"),
      d("Implementation", "Copperleaf Energy", 61000, "15 Dec", "Hana Sato"),
      d("Annual subscription", "Granite Legal", 35000, "2 Dec", "Tom Hale", { late: 9 }),
    ],
    won: [
      d("Platform subscription", "Atlas Freight", 84000, "7 Dec", "Jonas Weber"),
      d("Pilot licence", "Juniper Schools", 57500, "2 Dec", "Marcus Bell"),
      d("Implementation", "Riverbend Foods", 46000, "26 Nov", "Ana Souza"),
      d("Annual subscription", "Northwind Logistics", 120000, "18 Nov", "Sam Carter"),
      d("Analytics", "Kestrel Manufacturing", 32400, "10 Nov", "Leo Grant"),
    ],
    lost: [
      d("Enterprise upgrade", "Vantage Media", 45000, "3 Dec", "Lena Ortiz", { reason: "Chose a cheaper competitor" }),
      d("Analytics", "Tidewater Ports", 22000, "21 Nov", "Priya Raman", { reason: "Budget frozen until Q3" }),
      d("Integration services", "Granite Legal", 18500, "4 Nov", "Tom Hale", { reason: "No decision made" }),
      d("Field app", "Orbit Telecom", 60000, "16 Oct", "Dev Patel", { reason: "Built it in house" }),
    ],
  };

  // Closed columns hold more deals than the cards shown.
  const closedTotals = { won: { count: 25, value: 1299300 }, lost: { count: 12, value: 425000 } };

  const months = [
    { m: "Jul", rev: 182000, won: 4 },
    { m: "Aug", rev: 236500, won: 5 },
    { m: "Sep", rev: 158000, won: 3 },
    { m: "Oct", rev: 312400, won: 6 },
    { m: "Nov", rev: 268900, won: 5 },
    { m: "Dec", rev: 141500, won: 2 },
  ];

  // Cumulative value that reached each stage, last 6 months.
  const funnel = [
    { key: "new", value: 3144800 },
    { key: "qualified", value: 2870800 },
    { key: "proposal", value: 2387300 },
    { key: "negotiation", value: 1775300 },
    { key: "won", value: 1299300 },
  ];

  const followUps = [
    { text: "Call Sam Carter about warehouse module pricing", on: "Warehouse module", due: "6 Dec", label: "Overdue · 5 days", overdue: true, type: "call" },
    { text: "Send revised proposal to Ruth Adeyemi", on: "Enterprise platform", due: "9 Dec", label: "Overdue · 2 days", overdue: true, type: "email" },
    { text: "Check licence count with Leo Grant", on: "Leo Grant", due: "10 Dec", label: "Overdue · 1 day", overdue: true, type: "call" },
    { text: "Confirm contract terms with Fatima Noor", on: "Platform subscription", due: "11 Dec", label: "Today", today: true, type: "call" },
    { text: "Email Mia Chen the rollout timeline", on: "Multi-store rollout", due: "12 Dec", label: "Tomorrow", type: "email" },
    { text: "Agree kickoff date with Hana Sato", on: "Implementation", due: "15 Dec", label: "In 4 days", type: "call" },
    { text: "Follow up with Marcus Bell on the pilot", on: "Marcus Bell", due: "17 Dec", label: "In 6 days", type: "note" },
  ];

  const activity = [
    { type: "call", who: "Fatima Noor", on: "Solace Insurance", text: "Walked through the security review. Legal sign-off expected next week.", when: "2 hours ago" },
    { type: "stage", who: "Platform subscription", on: "Solace Insurance", from: "proposal", to: "negotiation", when: "Yesterday" },
    { type: "email", who: "Mia Chen", on: "Brightline Retail", text: "Sent the multi-store pricing sheet.", when: "Yesterday" },
    { type: "note", who: "Enterprise platform", on: "Meridian Bank", text: "CFO wants a phased rollout. Revising the proposal.", when: "2 days ago" },
    { type: "stage", who: "Platform subscription", on: "Atlas Freight", from: "negotiation", to: "won", when: "4 days ago" },
    { type: "call", who: "Owen Brooks", on: "Halcyon Health", text: "Data migration scope is bigger than planned.", when: "4 days ago" },
    { type: "stage", who: "Enterprise upgrade", on: "Vantage Media", from: "proposal", to: "lost", when: "8 days ago" },
  ];

  const sum = (list) => list.reduce((a, x) => a + x.value, 0);
  const stageOf = (key) => stages.find((s) => s.key === key);
  const columns = stages.map((s) => {
    const list = deals[s.key];
    const closed = closedTotals[s.key];
    const value = closed ? closed.value : sum(list);
    return { ...s, deals: list, count: closed ? closed.count : list.length, value, expected: Math.round((value * s.p) / 100) };
  });
  const open = columns.filter((c) => c.p > 0 && c.p < 100);
  const openValue = open.reduce((a, c) => a + c.value, 0);
  const openExpected = open.reduce((a, c) => a + c.expected, 0);
  const openCount = open.reduce((a, c) => a + c.count, 0);

  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const short = (n) => (n >= 1e6 ? "$" + (n / 1e6).toFixed(2).replace(/0$/, "") + "M" : "$" + Math.round(n / 1000) + "k");
  const initials = (name) => name.split(" ").map((w) => w[0]).join("");

  return {
    stages, stageOf, columns, open, openValue, openExpected, openCount, months, funnel, followUps, activity,
    kpi: { monthRevenue: 141500, monthChange: -47, winRate: 68, won6: 25, lost6: 12, revenue6: 1299300 },
    money, short, initials,
  };
})();
