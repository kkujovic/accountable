"""The sample business (S2, S3): a salesperson at a B2B software company.

They sell subscriptions and implementation work to other companies. Every date is a
number of days from the day the seed runs (S4), so the data always looks current:
a positive `days_ago` is in the past, and close and follow-up offsets count forward
from today (negative means in the past).

Deal histories are written as "stage@days_ago" steps, oldest first. The first step is
when the deal was created and at which stage; each later step is a stage change. A Won
or Lost deal's last step is the day it closed.

Fixed rules the data meets, checked by test_seed.py: every one of the last 6 months has
a Won deal (one is won today); 4 late deals; 5 overdue follow-ups and 5 due in the next
7 days; Lost deals with and without reasons; contacts at every status.
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Org:
    key: str
    name: str
    website: str | None
    industry: str
    notes: str | None
    created_days_ago: int


@dataclass(frozen=True)
class Person:
    key: str
    first_name: str
    last_name: str
    job_title: str | None
    org: str | None
    status: str
    email: str | None = None
    phone: str | None = None
    created_days_ago: int = 200


@dataclass(frozen=True)
class Deal:
    key: str
    name: str
    org: str
    contact: str | None
    value: int  # whole dollars
    history: str  # "new@60 qualified@40 proposal@12"
    close_in_days: int | None = None  # open deals only; negative means late
    lost_reason: str | None = None

    @property
    def steps(self) -> list[tuple[str, int]]:
        out = []
        for part in self.history.split():
            stage, days = part.split("@")
            out.append((stage, int(days)))
        return out

    @property
    def stage(self) -> str:
        return self.steps[-1][0]


@dataclass(frozen=True)
class Activity:
    on: str  # "deal:<key>" or "contact:<key>"
    type: str
    days_ago: int
    hour: int
    description: str
    follow_up_in_days: int | None = None
    done: bool = False
    extra: dict = field(default_factory=dict)


ORGANIZATIONS: list[Org] = [
    Org(
        "tidewater",
        "Tidewater Ports",
        "tidewaterports.example",
        "Logistics",
        "Container terminal operator on the east coast. Runs three ports.",
        320,
    ),
    Org(
        "juniper",
        "Juniper Schools",
        "juniperschools.example",
        "Education",
        "A trust of 14 primary and secondary schools.",
        410,
    ),
    Org(
        "riverbend",
        "Riverbend Foods",
        "riverbendfoods.example",
        "Food and beverage",
        "Family-owned food producer, two plants.",
        380,
    ),
    Org(
        "granite",
        "Granite Legal",
        "granitelegal.example",
        "Legal services",
        "Mid-sized law firm, 120 fee earners.",
        300,
    ),
    Org(
        "vantage",
        "Vantage Media",
        "vantagemedia.example",
        "Media",
        "Digital publisher with six titles.",
        260,
    ),
    Org(
        "orbit",
        "Orbit Telecom",
        "orbittelecom.example",
        "Telecommunications",
        "Regional broadband and mobile provider.",
        400,
    ),
    Org(
        "pinecrest",
        "Pinecrest Hotels",
        "pinecresthotels.example",
        "Hospitality",
        "Boutique hotel group, 22 properties.",
        350,
    ),
    Org(
        "halcyon",
        "Halcyon Health",
        "halcyonhealth.example",
        "Healthcare",
        "Private clinics network. Strict on data security reviews.",
        330,
    ),
    Org(
        "brightline",
        "Brightline Retail",
        "brightline.example",
        "Retail",
        "Home goods retailer, 85 stores and online.",
        420,
    ),
    Org(
        "atlas",
        "Atlas Freight",
        "atlasfreight.example",
        "Logistics",
        "Road freight and last-mile delivery.",
        390,
    ),
    Org(
        "solace",
        "Solace Insurance",
        "solaceinsurance.example",
        "Insurance",
        "Specialist insurer. Procurement goes through a security review.",
        370,
    ),
    Org(
        "kestrel",
        "Kestrel Manufacturing",
        "kestrelmfg.example",
        "Manufacturing",
        "Precision parts maker, four sites.",
        280,
    ),
    Org(
        "copperleaf",
        "Copperleaf Energy",
        "copperleaf.example",
        "Energy",
        "Wind and solar operator with a large field team.",
        360,
    ),
    Org(
        "meridian",
        "Meridian Bank",
        "meridianbank.example",
        "Banking",
        "Regional bank. Long buying cycles, many stakeholders.",
        290,
    ),
    Org(
        "northwind",
        "Northwind Logistics",
        "northwind.example",
        "Logistics",
        "Warehousing and fulfilment for retailers.",
        430,
    ),
]


def _p(key, first, last, title, org, status, phone=None, days=200):
    domain = next((o.website for o in ORGANIZATIONS if o.key == org), None)
    email = (
        f"{first.lower()}.{last.lower()}@{domain}"
        if domain
        else f"{first.lower()}.{last.lower()}@mail.example"
    )
    return Person(
        key, first, last, title, org, status, email=email, phone=phone, created_days_ago=days
    )


CONTACTS: list[Person] = [
    _p(
        "priya",
        "Priya",
        "Raman",
        "Head of Operations",
        "tidewater",
        "qualified",
        "+1 555 0101",
        300,
    ),
    _p("callum", "Callum", "Reid", "IT Director", "tidewater", "lead", "+1 555 0102", 40),
    _p("ines", "Ines", "Duarte", "Procurement Manager", "tidewater", "lead", None, 90),
    _p("marcus", "Marcus", "Bell", "Director of IT", "juniper", "customer", "+1 555 0111", 400),
    _p("nadia", "Nadia", "Hussain", "Finance Lead", "juniper", "customer", "+1 555 0112", 380),
    _p("ben", "Ben", "Okafor", "Head Teacher", "juniper", "lead", None, 60),
    _p(
        "ana",
        "Ana",
        "Souza",
        "Chief Operating Officer",
        "riverbend",
        "customer",
        "+1 555 0121",
        370,
    ),
    _p("pete", "Pete", "Lindqvist", "Plant Manager", "riverbend", "customer", "+1 555 0122", 200),
    _p("rosa", "Rosa", "Delgado", "IT Manager", "riverbend", "lead", None, 75),
    _p("tom", "Tom", "Hale", "Managing Partner", "granite", "customer", "+1 555 0131", 290),
    _p("erin", "Erin", "Walsh", "Practice Manager", "granite", "customer", "+1 555 0132", 150),
    _p("kofi", "Kofi", "Mensah", "IT Lead", "granite", "lead", None, 50),
    _p("lena", "Lena", "Ortiz", "Head of Digital", "vantage", "qualified", "+1 555 0141", 250),
    _p("jamal", "Jamal", "Price", "Chief Technology Officer", "vantage", "lead", None, 100),
    _p("chloe", "Chloe", "Martin", "Operations Manager", "vantage", "lead", "+1 555 0143", 30),
    _p("dev", "Dev", "Patel", "VP Customer Operations", "orbit", "customer", "+1 555 0151", 390),
    _p("sofia", "Sofia", "Rossi", "Procurement Lead", "orbit", "qualified", "+1 555 0152", 180),
    _p("harun", "Harun", "Yilmaz", "Network Operations Manager", "orbit", "lead", None, 70),
    _p(
        "grace",
        "Grace",
        "Kim",
        "Director of Guest Experience",
        "pinecrest",
        "customer",
        "+1 555 0161",
        340,
    ),
    _p("luca", "Luca", "Bianchi", "Revenue Manager", "pinecrest", "qualified", "+1 555 0162", 160),
    _p("amara", "Amara", "Obi", "IT Manager", "pinecrest", "customer", None, 120),
    _p(
        "owen",
        "Owen",
        "Brooks",
        "Head of Clinical Systems",
        "halcyon",
        "customer",
        "+1 555 0171",
        320,
    ),
    _p("maya", "Maya", "Levin", "Medical Director", "halcyon", "qualified", None, 140),
    _p("ethan", "Ethan", "Cole", "Procurement Officer", "halcyon", "lead", "+1 555 0173", 45),
    _p(
        "mia",
        "Mia",
        "Chen",
        "Head of Retail Operations",
        "brightline",
        "customer",
        "+1 555 0181",
        410,
    ),
    _p(
        "raj",
        "Raj",
        "Mehta",
        "Chief Financial Officer",
        "brightline",
        "customer",
        "+1 555 0182",
        300,
    ),
    _p("olivia", "Olivia", "Grant", "Store Systems Lead", "brightline", "customer", None, 90),
    _p(
        "jonas",
        "Jonas",
        "Weber",
        "Chief Operating Officer",
        "atlas",
        "customer",
        "+1 555 0191",
        380,
    ),
    _p("aisha", "Aisha", "Bello", "Fleet Manager", "atlas", "qualified", "+1 555 0192", 110),
    _p("mark", "Mark", "Sullivan", "IT Director", "atlas", "customer", None, 250),
    _p("fatima", "Fatima", "Noor", "Head of Claims", "solace", "customer", "+1 555 0201", 360),
    _p(
        "george",
        "George",
        "Adams",
        "Chief Information Officer",
        "solace",
        "customer",
        "+1 555 0202",
        300,
    ),
    _p("wen", "Wen", "Li", "Underwriting Manager", "solace", "qualified", None, 80),
    _p("leo", "Leo", "Grant", "Plant Director", "kestrel", "customer", "+1 555 0211", 270),
    _p("hannah", "Hannah", "Fischer", "Operations Analyst", "kestrel", "lead", None, 35),
    _p(
        "diego", "Diego", "Ramos", "Procurement Manager", "kestrel", "qualified", "+1 555 0213", 130
    ),
    _p(
        "hana",
        "Hana",
        "Sato",
        "Head of Field Operations",
        "copperleaf",
        "customer",
        "+1 555 0221",
        350,
    ),
    _p(
        "victor",
        "Victor",
        "Nguyen",
        "Chief Technology Officer",
        "copperleaf",
        "qualified",
        None,
        170,
    ),
    _p("ruby", "Ruby", "Clarke", "Project Manager", "copperleaf", "customer", "+1 555 0223", 220),
    _p(
        "ruth",
        "Ruth",
        "Adeyemi",
        "Chief Operating Officer",
        "meridian",
        "qualified",
        "+1 555 0231",
        280,
    ),
    _p("simon", "Simon", "Clarke", "Head of IT", "meridian", "lead", None, 65),
    _p("elena", "Elena", "Petrova", "Compliance Lead", "meridian", "qualified", "+1 555 0233", 120),
    _p("sam", "Sam", "Carter", "VP Operations", "northwind", "customer", "+1 555 0241", 420),
    _p("yusuf", "Yusuf", "Demir", "Warehouse Manager", "northwind", "qualified", None, 140),
    _p(
        "laura", "Laura", "Bennett", "Finance Director", "northwind", "customer", "+1 555 0243", 330
    ),
    # Leads met before we know their company.
    _p("noah", "Noah", "Ellis", "Founder", None, "lead", "+1 555 0301", 12),
    _p("zara", "Zara", "Ahmed", "Operations Consultant", None, "lead", None, 20),
    _p("tomas", "Tomás", "Ortega", None, None, "lead", "+1 555 0303", 5),
]

# Within each stage, deals are listed in their order on the board, top first.
DEALS: list[Deal] = [
    # ---- New
    Deal(
        "tidewater-fleet",
        "Fleet tracking pilot",
        "tidewater",
        "priya",
        18_000,
        "new@9",
        close_in_days=66,
    ),
    Deal(
        "juniper-district",
        "District licence",
        "juniper",
        "marcus",
        64_000,
        "new@14",
        close_in_days=99,
    ),
    Deal(
        "riverbend-addon", "Analytics add-on", "riverbend", "ana", 12_500, "new@6", close_in_days=50
    ),
    Deal("granite-docs", "Document workflow", "granite", "tom", 27_500, "new@20", close_in_days=79),
    Deal("vantage-team", "Team subscription", "vantage", "lena", 9_000, "new@41", close_in_days=-7),
    Deal("orbit-portal", "Support portal", "orbit", "dev", 48_000, "new@3", close_in_days=120),
    Deal(
        "pinecrest-booking",
        "Booking integration",
        "pinecrest",
        "grace",
        35_000,
        "new@25",
        close_in_days=84,
    ),
    # ---- Qualified
    Deal(
        "halcyon-scheduling",
        "Patient scheduling suite",
        "halcyon",
        "owen",
        96_000,
        "new@48 qualified@30",
        close_in_days=42,
    ),
    Deal(
        "brightline-store",
        "Store analytics",
        "brightline",
        "mia",
        42_500,
        "new@55 qualified@21",
        close_in_days=7,
    ),
    Deal(
        "atlas-routes",
        "Route planning module",
        "atlas",
        "jonas",
        75_000,
        "qualified@27",
        close_in_days=63,
    ),
    Deal(
        "solace-claims",
        "Claims portal implementation",
        "solace",
        "fatima",
        120_000,
        "new@38 qualified@16",
        close_in_days=110,
    ),
    Deal(
        "kestrel-shopfloor",
        "Shop floor licences",
        "kestrel",
        "leo",
        31_000,
        "new@72 qualified@50",
        close_in_days=-14,
    ),
    Deal(
        "copperleaf-fieldapp",
        "Field app rollout",
        "copperleaf",
        "hana",
        24_000,
        "new@33 qualified@11",
        close_in_days=35,
    ),
    # ---- Proposal
    Deal(
        "meridian-platform",
        "Enterprise platform",
        "meridian",
        "ruth",
        250_000,
        "new@96 qualified@70 proposal@25",
        close_in_days=49,
    ),
    Deal(
        "northwind-warehouse",
        "Warehouse module",
        "northwind",
        "sam",
        68_000,
        "new@44 qualified@30 proposal@12",
        close_in_days=11,
    ),
    Deal(
        "pinecrest-impl",
        "Implementation services",
        "pinecrest",
        "grace",
        54_000,
        "qualified@40 proposal@18",
        close_in_days=56,
    ),
    Deal(
        "halcyon-migration",
        "Data migration",
        "halcyon",
        "owen",
        38_000,
        "new@62 qualified@45 proposal@28",
        close_in_days=-3,
    ),
    Deal(
        "orbit-renewal", "Annual renewal", "orbit", "dev", 52_000, "proposal@15", close_in_days=19
    ),
    # ---- Negotiation
    Deal(
        "solace-platform",
        "Platform subscription",
        "solace",
        "fatima",
        148_000,
        "new@88 qualified@66 proposal@35 negotiation@1",
        close_in_days=8,
    ),
    Deal(
        "brightline-rollout",
        "Multi-store rollout",
        "brightline",
        "mia",
        112_000,
        "new@75 qualified@58 proposal@40 negotiation@10",
        close_in_days=28,
    ),
    Deal(
        "copperleaf-impl",
        "Implementation",
        "copperleaf",
        "hana",
        61_000,
        "qualified@52 proposal@30 negotiation@13",
        close_in_days=4,
    ),
    Deal(
        "granite-annual",
        "Annual subscription",
        "granite",
        "tom",
        35_000,
        "new@70 qualified@55 proposal@38 negotiation@24",
        close_in_days=-9,
    ),
    # ---- Won, newest first. One every two weeks or so, and one today.
    Deal(
        "juniper-pilot",
        "Pilot licence",
        "juniper",
        "marcus",
        57_500,
        "new@70 qualified@50 proposal@30 negotiation@12 won@0",
    ),
    Deal(
        "atlas-platform",
        "Platform subscription",
        "atlas",
        "jonas",
        84_000,
        "new@80 qualified@62 proposal@40 negotiation@19 won@4",
    ),
    Deal(
        "riverbend-impl",
        "Implementation",
        "riverbend",
        "ana",
        46_000,
        "qualified@60 proposal@41 negotiation@25 won@13",
    ),
    Deal(
        "northwind-annual",
        "Annual subscription",
        "northwind",
        "sam",
        120_000,
        "new@110 qualified@90 proposal@60 negotiation@40 won@23",
    ),
    Deal(
        "kestrel-analytics",
        "Analytics",
        "kestrel",
        "leo",
        32_400,
        "new@85 qualified@70 proposal@52 won@31",
    ),
    Deal(
        "brightline-loyalty",
        "Loyalty analytics",
        "brightline",
        "raj",
        26_000,
        "new@100 qualified@84 proposal@66 negotiation@58 won@45",
    ),
    Deal(
        "halcyon-records",
        "Records integration",
        "halcyon",
        "owen",
        64_000,
        "new@130 qualified@110 proposal@90 negotiation@75 won@58",
    ),
    Deal(
        "granite-cases",
        "Case management",
        "granite",
        "tom",
        44_000,
        "new@140 qualified@118 proposal@96 negotiation@82 won@70",
    ),
    Deal(
        "solace-pilot",
        "Policy admin pilot",
        "solace",
        "george",
        55_000,
        "new@150 qualified@128 proposal@110 negotiation@95 won@80",
    ),
    Deal(
        "riverbend-supplier",
        "Supplier portal",
        "riverbend",
        "ana",
        29_000,
        "new@150 qualified@131 proposal@112 won@92",
    ),
    Deal(
        "pinecrest-platform",
        "Booking platform",
        "pinecrest",
        "grace",
        72_000,
        "new@170 qualified@150 proposal@130 negotiation@115 won@100",
    ),
    Deal(
        "atlas-driverapp",
        "Driver app",
        "atlas",
        "mark",
        41_000,
        "new@190 qualified@170 proposal@150 negotiation@140 won@125",
    ),
    Deal(
        "orbit-licences",
        "Support licences",
        "orbit",
        "dev",
        38_000,
        "new@200 qualified@182 proposal@165 negotiation@152 won@140",
    ),
    Deal(
        "copperleaf-assets",
        "Asset tracking",
        "copperleaf",
        "ruby",
        97_000,
        "new@210 qualified@190 proposal@175 negotiation@162 won@150",
    ),
    Deal(
        "brightline-pos",
        "Point-of-sale integration",
        "brightline",
        "mia",
        88_000,
        "new@235 qualified@215 proposal@200 negotiation@188 won@176",
    ),
    Deal(
        "northwind-pilot",
        "Warehouse pilot",
        "northwind",
        "laura",
        16_000,
        "new@230 qualified@215 proposal@204 won@190",
    ),
    # ---- Lost, newest first
    Deal(
        "vantage-upgrade",
        "Enterprise upgrade",
        "vantage",
        "lena",
        45_000,
        "new@70 qualified@50 proposal@26 lost@8",
        lost_reason="Chose a cheaper competitor",
    ),
    Deal(
        "tidewater-analytics",
        "Analytics",
        "tidewater",
        "priya",
        22_000,
        "new@64 qualified@45 lost@20",
        lost_reason="Budget frozen until Q3",
    ),
    Deal(
        "granite-integration",
        "Integration services",
        "granite",
        "erin",
        18_500,
        "new@90 qualified@71 proposal@55 lost@37",
        lost_reason="No decision made",
    ),
    Deal(
        "orbit-fieldapp",
        "Field app",
        "orbit",
        "sofia",
        60_000,
        "new@120 qualified@100 proposal@81 negotiation@70 lost@56",
        lost_reason="Built it in house",
    ),
    Deal(
        "copperleaf-drones",
        "Drone inspection add-on",
        "copperleaf",
        "victor",
        14_000,
        "new@110 qualified@92 lost@75",
    ),
    Deal(
        "meridian-branch",
        "Branch analytics",
        "meridian",
        "elena",
        85_000,
        "new@170 qualified@150 proposal@128 lost@110",
        lost_reason="Went with their existing vendor",
    ),
    Deal(
        "halcyon-rostering",
        "Staff rostering",
        "halcyon",
        "maya",
        33_000,
        "new@180 qualified@160 lost@140",
    ),
]


def _d(key: str) -> str:
    return f"deal:{key}"


def _c(key: str) -> str:
    return f"contact:{key}"


# Activities, roughly newest first. `days_ago` 0 is today.
ACTIVITIES: list[Activity] = [
    # ---- Follow-ups overdue (5)
    Activity(
        _d("northwind-warehouse"),
        "call",
        9,
        11,
        "Call Sam Carter about warehouse module pricing",
        follow_up_in_days=-5,
    ),
    Activity(
        _d("meridian-platform"),
        "email",
        6,
        15,
        "Send revised proposal to Ruth Adeyemi",
        follow_up_in_days=-2,
    ),
    Activity(_c("leo"), "call", 8, 10, "Check licence count with Leo Grant", follow_up_in_days=-1),
    Activity(
        _d("granite-annual"),
        "email",
        12,
        9,
        "Chase Tom Hale for the signed order form",
        follow_up_in_days=-3,
    ),
    Activity(
        _c("callum"),
        "note",
        14,
        16,
        "Book a demo for Callum Reid and his team",
        follow_up_in_days=-6,
    ),
    # ---- Follow-ups due in the next 7 days, today included (5)
    Activity(
        _d("solace-platform"),
        "call",
        1,
        14,
        "Confirm contract terms with Fatima Noor",
        follow_up_in_days=0,
    ),
    Activity(
        _d("brightline-rollout"),
        "email",
        3,
        10,
        "Email Mia Chen the rollout timeline",
        follow_up_in_days=1,
    ),
    Activity(
        _d("halcyon-migration"),
        "note",
        2,
        16,
        "Send Owen Brooks the migration plan",
        follow_up_in_days=3,
    ),
    Activity(
        _d("copperleaf-impl"),
        "call",
        4,
        11,
        "Agree kickoff date with Hana Sato",
        follow_up_in_days=4,
    ),
    Activity(
        _c("marcus"),
        "note",
        5,
        9,
        "Follow up with Marcus Bell on the district licence",
        follow_up_in_days=6,
    ),
    # ---- Follow-ups further out
    Activity(
        _d("pinecrest-impl"),
        "email",
        7,
        13,
        "Send Grace Kim the implementation plan for review",
        follow_up_in_days=12,
    ),
    Activity(
        _d("atlas-routes"),
        "call",
        10,
        15,
        "Route planning demo for the fleet team",
        follow_up_in_days=16,
    ),
    Activity(
        _c("noah"),
        "note",
        11,
        17,
        "Met Noah at the logistics meetup. Wants a call in the new year",
        follow_up_in_days=25,
    ),
    # ---- Follow-ups already done
    Activity(
        _d("juniper-pilot"),
        "call",
        15,
        10,
        "Confirm pilot sign-off with Marcus Bell",
        follow_up_in_days=-10,
        done=True,
    ),
    Activity(
        _d("atlas-platform"),
        "email",
        20,
        14,
        "Send Jonas Weber the final order form",
        follow_up_in_days=-12,
        done=True,
    ),
    Activity(
        _d("northwind-annual"),
        "call",
        30,
        11,
        "Walk Laura Bennett through the invoice schedule",
        follow_up_in_days=-24,
        done=True,
    ),
    Activity(
        _c("pete"),
        "email",
        28,
        9,
        "Send Pete Lindqvist the plant dashboard examples",
        follow_up_in_days=-21,
        done=True,
    ),
    Activity(
        _d("halcyon-scheduling"),
        "call",
        26,
        15,
        "Security questionnaire call with Halcyon IT",
        follow_up_in_days=-19,
        done=True,
    ),
    Activity(
        _c("sofia"),
        "note",
        35,
        10,
        "Ask Sofia Rossi about next year's renewal budget",
        follow_up_in_days=-28,
        done=True,
    ),
    # ---- Today and this week
    Activity(
        _d("solace-platform"),
        "call",
        0,
        10,
        "Walked through the security review. Legal sign-off expected next week.",
    ),
    Activity(
        _d("juniper-pilot"), "note", 0, 9, "Signed. Pilot starts in January across four schools."
    ),
    Activity(_d("brightline-rollout"), "email", 1, 11, "Sent the multi-store pricing sheet."),
    Activity(
        _d("meridian-platform"), "note", 2, 15, "CFO wants a phased rollout. Revising the proposal."
    ),
    Activity(
        _d("halcyon-migration"), "call", 4, 14, "Data migration scope is bigger than planned."
    ),
    Activity(_c("chloe"), "email", 3, 12, "Chloe asked for a case study from another publisher."),
    Activity(
        _d("atlas-platform"),
        "call",
        4,
        16,
        "Jonas confirmed the purchase order. Onboarding call booked.",
    ),
    Activity(
        _d("orbit-portal"),
        "note",
        3,
        10,
        "Dev wants a support portal for their business customers.",
    ),
    Activity(
        _c("tomas"),
        "email",
        5,
        13,
        "Inbound enquiry through the website about field service tools.",
    ),
    Activity(
        _d("riverbend-addon"),
        "call",
        6,
        11,
        "Ana would like the analytics add-on before their busy season.",
    ),
    # ---- Last few weeks
    Activity(
        _d("vantage-upgrade"),
        "note",
        8,
        16,
        "Lost to a cheaper competitor. Lena open to revisiting next year.",
    ),
    Activity(_d("vantage-team"), "email", 9, 10, "Sent Lena the team subscription quote."),
    Activity(
        _d("copperleaf-fieldapp"), "call", 11, 14, "Field app qualified. 60 engineers to start."
    ),
    Activity(
        _d("brightline-rollout"),
        "call",
        10,
        10,
        "Mia agreed terms in principle. Moving to contract.",
    ),
    Activity(
        _d("riverbend-impl"),
        "note",
        13,
        15,
        "Implementation signed off. Project starts next month.",
    ),
    Activity(_c("hannah"), "email", 13, 9, "Hannah asked how other plants track downtime."),
    Activity(
        _d("copperleaf-impl"), "call", 13, 11, "Hana confirmed budget. Negotiating payment terms."
    ),
    Activity(
        _d("northwind-warehouse"), "email", 12, 10, "Sent the warehouse module proposal to Sam."
    ),
    Activity(_d("solace-claims"), "call", 16, 15, "Claims team keen. Fatima to bring in IT."),
    Activity(_d("pinecrest-impl"), "note", 18, 10, "Proposal sent for implementation services."),
    Activity(
        _c("ben"),
        "call",
        18,
        14,
        "Ben Okafor asked about the parent app. Interested for next term.",
    ),
    Activity(
        _d("tidewater-analytics"), "call", 20, 11, "Priya says the budget is frozen until Q3."
    ),
    Activity(
        _d("brightline-store"), "call", 21, 10, "Store analytics qualified. Pilot in 12 stores."
    ),
    Activity(
        _d("northwind-annual"), "note", 23, 16, "Annual subscription renewed with a 20% uplift."
    ),
    Activity(
        _d("granite-annual"), "call", 24, 14, "Tom happy with terms. Waiting on partners' sign-off."
    ),
    Activity(
        _d("pinecrest-booking"),
        "email",
        25,
        9,
        "Grace introduced us to their booking engine vendor.",
    ),
    Activity(
        _d("meridian-platform"),
        "call",
        25,
        15,
        "Presented the enterprise platform proposal to the steering group.",
    ),
    Activity(
        _d("atlas-routes"),
        "note",
        27,
        12,
        "Jonas referred us to the routing team. Qualified straight away.",
    ),
    Activity(_d("halcyon-migration"), "email", 28, 10, "Sent the data migration proposal."),
    Activity(_c("rosa"), "call", 29, 14, "Rosa wants to see how the integrations work."),
    # ---- Earlier
    Activity(
        _d("kestrel-analytics"),
        "note",
        31,
        16,
        "Analytics live at two sites. Leo pleased with the dashboards.",
    ),
    Activity(
        _d("granite-integration"),
        "note",
        37,
        11,
        "No decision made. The partners shelved the project.",
    ),
    Activity(_d("solace-platform"), "email", 35, 9, "Sent the platform subscription proposal."),
    Activity(
        _d("pinecrest-impl"),
        "call",
        40,
        14,
        "Grace wants help moving 22 hotels onto the new platform.",
    ),
    Activity(_d("brightline-loyalty"), "call", 45, 10, "Raj approved the loyalty analytics order."),
    Activity(
        _d("kestrel-shopfloor"),
        "call",
        50,
        15,
        "Leo qualified the shop floor licences. Needs board approval.",
    ),
    Activity(
        _c("aisha"), "email", 47, 11, "Shared the fleet utilisation report template with Aisha."
    ),
    Activity(
        _d("orbit-fieldapp"), "note", 56, 10, "Lost. Orbit decided to build the field app in house."
    ),
    Activity(
        _d("halcyon-records"),
        "call",
        58,
        14,
        "Records integration won. Go-live planned for spring.",
    ),
    Activity(
        _d("meridian-platform"),
        "note",
        70,
        9,
        "Qualified. Ruth is the sponsor; Elena runs compliance.",
    ),
    Activity(_d("granite-cases"), "email", 70, 13, "Case management order received."),
    Activity(_c("diego"), "call", 66, 10, "Diego wants a three-year price."),
    Activity(
        _d("copperleaf-drones"),
        "note",
        75,
        15,
        "Drone add-on dropped. They went quiet after the trial.",
    ),
    Activity(_d("solace-pilot"), "call", 80, 11, "George signed the policy admin pilot."),
    Activity(_c("wen"), "email", 82, 14, "Sent Wen the underwriting workflow overview."),
    Activity(
        _d("riverbend-supplier"), "note", 92, 10, "Supplier portal won after a two-week trial."
    ),
    Activity(_c("victor"), "call", 95, 16, "Victor asked about our API for SCADA data."),
    Activity(_d("pinecrest-platform"), "email", 100, 9, "Booking platform contract countersigned."),
    Activity(
        _d("meridian-branch"), "note", 110, 15, "Lost. They stayed with their existing vendor."
    ),
    Activity(_c("olivia"), "call", 104, 11, "Olivia mapped out the store systems for us."),
    Activity(_d("atlas-driverapp"), "call", 125, 14, "Driver app won. Mark leads the rollout."),
    Activity(_c("maya"), "email", 128, 10, "Maya asked for references from other clinics."),
    Activity(_d("orbit-licences"), "note", 140, 11, "Support licences signed for 200 agents."),
    Activity(
        _d("halcyon-rostering"),
        "note",
        140,
        16,
        "Rostering project cancelled after their reorganisation.",
    ),
    Activity(
        _d("copperleaf-assets"), "call", 150, 10, "Asset tracking won. Ruby runs the project."
    ),
    Activity(_c("george"), "call", 155, 15, "George introduced the claims team."),
    Activity(_d("brightline-pos"), "email", 176, 9, "POS integration order confirmed."),
    Activity(_c("laura"), "email", 188, 13, "Laura confirmed the pilot purchase order."),
    Activity(
        _d("northwind-pilot"), "note", 190, 10, "Warehouse pilot won. Small start, room to grow."
    ),
    Activity(_c("jamal"), "call", 60, 15, "Jamal sees value but has no budget this year."),
    Activity(_c("zara"), "note", 19, 12, "Zara advises two logistics firms. Could refer us."),
]


@dataclass(frozen=True)
class TeamMember:
    """A person in the sample team (S6). They exist only in the users table and can't sign in."""

    id: str
    email: str
    display_name: str


# Fixed ids, so a reset gives the same people and leaves everyone else in `users` alone (S1).
SAMPLE_TEAM: list[TeamMember] = [
    TeamMember("5a3f0c1e-0000-4000-8000-000000000001", "rowan.achebe@example.com", "Rowan Achebe"),
    TeamMember(
        "5a3f0c1e-0000-4000-8000-000000000002", "freya.lindgren@example.com", "Freya Lindgren"
    ),
    TeamMember("5a3f0c1e-0000-4000-8000-000000000003", "kai.moreno@example.com", "Kai Moreno"),
]


def added_by(index: int) -> TeamMember:
    """Who added the index-th record of a kind: the team takes turns."""
    return SAMPLE_TEAM[index % len(SAMPLE_TEAM)]


def last_changed_by(index: int) -> TeamMember:
    """Every third record was last changed by someone other than who added it (S6)."""
    if index % 3 == 1:
        return SAMPLE_TEAM[(index + 1) % len(SAMPLE_TEAM)]
    return added_by(index)
