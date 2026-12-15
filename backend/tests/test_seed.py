from datetime import date, datetime, timedelta
from itertools import pairwise

import pytest
from accountable import clock as clock_module
from accountable.config import Settings
from accountable.db import make_engine
from accountable.schema import activities, contacts, deals, organizations, stage_changes, users
from accountable.seed import __main__ as seed_command
from accountable.seed import sample_data
from accountable.seed.loader import reset
from conftest import ANA, make_settings, ok, signed_in_client
from sqlalchemy import select


def seeded(tmp_path, name="seeded.db"):
    return signed_in_client(make_settings(tmp_path / name, seed_new_database=True))


@pytest.fixture
def sample(tmp_path):
    with seeded(tmp_path) as c:
        yield c


def test_new_database_is_seeded_existing_one_is_not(tmp_path):
    with seeded(tmp_path) as c:
        assert len(ok(c.get("/api/organizations"))) == len(sample_data.ORGANIZATIONS)
        org = ok(c.post("/api/organizations", json={"name": "Mine"}), 201)
    with seeded(tmp_path) as c:
        rows = ok(c.get("/api/organizations"))
        assert len(rows) == len(sample_data.ORGANIZATIONS) + 1
        assert org["id"] in {o["id"] for o in rows}


def test_database_emptied_by_the_user_is_not_reseeded(tmp_path):
    with seeded(tmp_path) as c:
        for o in ok(c.get("/api/organizations")):
            c.delete(f"/api/organizations/{o['id']}")
    with seeded(tmp_path) as c:
        assert ok(c.get("/api/organizations")) == []


def test_counts_and_variety(sample):
    orgs = ok(sample.get("/api/organizations"))
    people = ok(sample.get("/api/contacts"))
    all_deals = ok(sample.get("/api/deals"))
    assert 13 <= len(orgs) <= 17
    assert 40 <= len(people) <= 50
    assert 35 <= len(all_deals) <= 50
    assert 70 <= len(sample_data.ACTIVITIES) <= 90
    assert len({o["industry"] for o in orgs}) >= 6
    statuses = ok(sample.get("/api/contacts/status-counts"))
    assert min(statuses["lead"], statuses["qualified"], statuses["customer"]) > 0
    assert 0.4 <= statuses["customer"] / statuses["all"] <= 0.6  # about half customers
    values = [d["value_cents"] for d in all_deals]
    assert min(values) >= 5_000_00 and max(values) <= 250_000_00
    assert {d["stage"] for d in all_deals} == {
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    }


def test_open_deals_close_in_the_next_months_and_a_few_are_late(sample, clock):
    open_deals = [d for d in ok(sample.get("/api/deals")) if d["stage"] not in ("won", "lost")]
    late = [d for d in open_deals if d["is_late"]]
    assert 3 <= len(late) <= 4
    soon = [
        d for d in open_deals if 0 <= (date.fromisoformat(d["close_date"]) - clock.today).days <= 92
    ]
    assert len(soon) >= len(open_deals) // 2


def test_lost_deals_some_with_reasons(sample):
    lost = [d for d in ok(sample.get("/api/deals")) if d["stage"] == "lost"]
    with_reason = [d for d in lost if d["lost_reason"]]
    assert len(lost) >= 3 and 0 < len(with_reason) < len(lost)


@pytest.mark.parametrize(
    "today", [datetime(2026, 12, 11, 12), datetime(2027, 3, 1, 8), datetime(2026, 8, 31, 18)]
)
def test_every_one_of_the_last_six_months_has_a_won_deal(tmp_path, clock, today):
    clock.set(today)
    with seeded(tmp_path) as c:
        months = ok(c.get("/api/dashboard"))["months"]
    assert all(m["deals_won"] >= 1 for m in months), months
    assert months[-1]["is_current"] and months[-1]["deals_won"] >= 1


def test_follow_ups(sample):
    fus = ok(sample.get("/api/dashboard"))["follow_ups"]
    overdue = [f for f in fus if f["is_overdue"]]
    due = [f for f in fus if not f["is_overdue"]]
    assert 4 <= len(overdue) <= 6
    assert 4 <= len(due) <= 6


def test_every_won_deals_main_contact_is_a_customer(sample):
    status = {c["id"]: c["status"] for c in ok(sample.get("/api/contacts"))}
    for d in ok(sample.get("/api/deals")):
        if d["stage"] == "won" and d["main_contact_id"]:
            assert status[d["main_contact_id"]] == "customer", d["name"]


def test_stage_histories_match_the_deals(sample):
    engine = sample.app.state.engine
    with engine.connect() as conn:
        rows = conn.execute(select(deals.c.id, deals.c.stage, deals.c.created_at)).all()
        for deal_id, stage, created_at in rows:
            history = conn.execute(
                select(
                    stage_changes.c.from_stage, stage_changes.c.to_stage, stage_changes.c.changed_at
                )
                .where(stage_changes.c.deal_id == deal_id)
                .order_by(stage_changes.c.changed_at)
            ).all()
            if history:
                assert history[-1].to_stage == stage
                assert history[0].changed_at >= created_at
                for before, after in pairwise(history):
                    assert before.to_stage == after.from_stage
    steps = [s["value_cents"] for s in ok(sample.get("/api/dashboard"))["funnel"]]
    assert steps == sorted(steps, reverse=True) and steps[-1] > 0


def test_board_positions_are_dense(sample):
    for col in ok(sample.get("/api/pipeline"))["columns"]:
        assert [d["position"] for d in col["deals"]] == list(range(len(col["deals"])))


def test_nothing_is_in_the_future(tmp_path, clock):
    clock.set(
        datetime(2026, 12, 11, 7, 30)
    )  # early morning: today's entries must still be in the past
    with seeded(tmp_path) as c:
        engine = c.app.state.engine
        with engine.connect() as conn:
            latest = max(conn.execute(select(activities.c.occurred_at)).scalars())
            latest_change = max(conn.execute(select(stage_changes.c.changed_at)).scalars())
    assert latest <= clock_module.now_utc() and latest_change <= clock_module.now_utc()


def _snapshot(engine):
    """Every record, with dates and times as local dates."""
    out = {}
    with engine.connect() as conn:
        for table in (organizations, contacts, deals, activities, stage_changes):
            rows = []
            for r in conn.execute(select(table).order_by(table.c.id)).mappings():
                row = {}
                for k, v in r.items():
                    if isinstance(v, datetime):
                        v = clock_module.to_local(v).date()
                    row[k] = v
                rows.append(row)
            out[table.name] = rows
    return out


def _shift(snapshot, days):
    def move(v):
        return v + timedelta(days=days) if isinstance(v, date) else v

    return {
        t: [{k: move(v) for k, v in row.items()} for row in rows] for t, rows in snapshot.items()
    }


def test_same_day_same_records_and_a_month_later_shifts_every_date(tmp_path, clock):
    engine = make_engine(Settings(db_path=tmp_path / "s.db"))
    clock.set(datetime(2026, 12, 11, 12))
    reset(engine)
    first = _snapshot(engine)
    clock.set(datetime(2026, 12, 11, 17))
    reset(engine)
    assert _snapshot(engine) == first
    clock.set(datetime(2027, 1, 10, 12))  # 30 days later
    reset(engine)
    assert _snapshot(engine) == _shift(first, 30)
    engine.dispose()


def test_seed_command_refuses_anything_but_yes(tmp_path, monkeypatch, make, client):
    db = tmp_path / "cmd.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(db))
    for answer in ("", "no", "y", "YES please"):
        assert seed_command.main([], ask=lambda _prompt, a=answer: a) == 1
    assert not db.exists()

    prompts = []
    assert seed_command.main([], ask=lambda p: prompts.append(p) or "yes") == 0
    assert prompts == [
        "This deletes all your data and loads the sample data. Type yes to continue: "
    ]
    assert db.exists()


def test_seed_command_resets_changed_data(tmp_path, monkeypatch):
    db = tmp_path / "cmd.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(db))
    with signed_in_client(make_settings(db, seed_new_database=True)) as c:
        ok(c.post("/api/organizations", json={"name": "Temporary"}), 201)
        first_org = ok(c.get("/api/organizations"))[0]
        ok(c.delete(f"/api/organizations/{first_org['id']}"), 204)
    assert seed_command.main(["--yes"]) == 0
    with signed_in_client(make_settings(db, seed_new_database=True)) as c:
        names = {o["name"] for o in ok(c.get("/api/organizations"))}
    assert names == {o.name for o in sample_data.ORGANIZATIONS}


def test_a_new_database_whose_seed_failed_is_seeded_on_the_next_start(tmp_path, monkeypatch):
    from accountable.seed import loader

    real_load = loader.load

    def broken_load(conn):
        real_load(conn)
        raise RuntimeError("seed broke half way")

    monkeypatch.setattr(loader, "load", broken_load)
    with pytest.raises(RuntimeError), seeded(tmp_path):
        pass
    monkeypatch.setattr(loader, "load", real_load)
    with seeded(tmp_path) as c:
        assert len(ok(c.get("/api/organizations"))) == len(sample_data.ORGANIZATIONS)
        assert len(ok(c.get("/api/deals"))) == len(sample_data.DEALS)


# ---------------------------------------------------------------- the sample team (S6)

TEAM_IDS = {m.id for m in sample_data.SAMPLE_TEAM}
RECORD_TABLES = (organizations, contacts, deals, activities)


def test_the_sample_team_is_three_people_with_example_emails(sample):
    with sample.app.state.engine.connect() as conn:
        team = conn.execute(select(users).where(users.c.id.in_(TEAM_IDS))).mappings().all()
    assert len(team) == 3
    assert all(p["email"].endswith("@example.com") and p["display_name"] for p in team)


def test_every_sample_record_was_added_by_the_team_and_a_third_changed_by_another(sample):
    with sample.app.state.engine.connect() as conn:
        for table in RECORD_TABLES:
            rows = conn.execute(select(table.c.created_by, table.c.updated_by)).all()
            assert {added for added, _ in rows} == TEAM_IDS, table.name
            assert {changed for _, changed in rows} <= TEAM_IDS, table.name
            changed_by_another = sum(1 for added, changed in rows if added != changed)
            assert 0.25 <= changed_by_another / len(rows) <= 0.4, table.name


def test_sample_records_show_the_team_in_the_api(sample):
    org = ok(sample.get("/api/organizations"))[0]
    names = {m.display_name for m in sample_data.SAMPLE_TEAM}
    assert org["created_by"]["name"] in names
    assert org["updated_by"]["name"] in names


def test_a_reset_keeps_people_outside_the_sample_team(tmp_path):
    db = tmp_path / "keep-people.db"
    with signed_in_client(make_settings(db, seed_new_database=True)) as c:
        ok(c.get("/api/me"))  # Ana is now in users
    engine = make_engine(Settings(db_path=db))
    reset(engine)
    with engine.connect() as conn:
        ids = set(conn.execute(select(users.c.id)).scalars())
    engine.dispose()
    assert ids == TEAM_IDS | {ANA.id}


def test_the_seed_command_never_touches_supabase(tmp_path, capsys):
    """Refused before it asks, so it never connects (Concern 21)."""
    db = tmp_path / "local.db"
    postgres = Settings(
        db_path=tmp_path / "unused.db", postgres_url="postgresql+psycopg://owner@db.test/postgres"
    )
    prompts = []

    def ask(prompt: str) -> str:
        prompts.append(prompt)
        return "yes"

    assert seed_command.main(["--yes"], ask=ask, settings=postgres) == 1
    shared = {"ACCOUNTABLE_DB": str(db), "DATABASE_URL": "postgresql://owner@db.test/postgres"}
    assert seed_command.main([], ask=ask, environ=shared) == 1
    assert prompts == []
    assert not db.exists()
    assert capsys.readouterr().out.count("DATABASE_URL is set") == 2
