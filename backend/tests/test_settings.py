"""The settings and the choice of database (R1, R2, R3, R9)."""

import pytest
from accountable.config import DEFAULT_DB, REPO_ROOT, MissingSettingError, Settings
from accountable.db import make_engine
from accountable.main import create_app
from conftest import make_settings
from fastapi.testclient import TestClient

POSTGRES = "postgresql://owner:secret@pooler.supabase.test:5432/postgres"
SHARED = {
    "DATABASE_URL": POSTGRES,
    "SUPABASE_URL": "https://project.supabase.test/",
    "SUPABASE_PUBLISHABLE_KEY": "publishable",
}
TEST_MODE = {"ACCOUNTABLE_TEST_MODE": "1"}


def test_the_local_copy_is_the_default_sqlite_file_in_test_mode():
    settings = Settings.from_env(environ=TEST_MODE)
    assert settings.test_mode
    assert not settings.is_postgres
    assert settings.db_path == DEFAULT_DB
    assert settings.database_url == f"sqlite:///{DEFAULT_DB.as_posix()}"


def test_accountable_db_moves_the_sqlite_file(tmp_path):
    absolute = Settings.local({"ACCOUNTABLE_DB": str(tmp_path / "x.db")})
    relative = Settings.local({"ACCOUNTABLE_DB": "data/y.db"})
    assert absolute.db_path == tmp_path / "x.db"
    assert relative.db_path == REPO_ROOT / "data" / "y.db"


def test_the_shared_app_is_postgres_through_psycopg_and_supabase():
    settings = Settings.from_env(environ=SHARED)
    assert not settings.test_mode
    assert settings.is_postgres
    assert settings.database_url.startswith("postgresql+psycopg://owner:secret@pooler")
    assert settings.supabase_url == "https://project.supabase.test"
    assert settings.supabase_publishable_key == "publishable"
    settings.require_supabase()
    engine = make_engine(settings)  # makes no connection until asked
    assert engine.dialect.name == "postgresql"
    assert engine.dialect.driver == "psycopg"
    engine.dispose()


def test_test_mode_ignores_the_shared_settings():
    settings = Settings.from_env(environ={**TEST_MODE, **SHARED})
    assert settings.test_mode
    assert not settings.is_postgres
    assert settings.database_url.startswith("sqlite:///")
    assert settings.supabase_url is None
    settings.require_supabase()  # needs none of them


@pytest.mark.parametrize("missing", list(SHARED))
def test_outside_test_mode_each_shared_setting_is_needed(missing):
    environ = {**SHARED, missing: "  "}  # blank counts as missing
    settings = Settings.from_env(environ=environ)
    with pytest.raises(MissingSettingError, match=missing):
        settings.require_supabase()


def test_with_no_settings_at_all_it_names_all_three_and_the_local_copy():
    settings = Settings.from_env(environ={})
    with pytest.raises(MissingSettingError) as refused:
        settings.require_supabase()
    message = str(refused.value)
    assert "set DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY." in message
    assert "npm run dev" in message


def test_the_server_refuses_to_start_without_supabase(tmp_path):
    settings = make_settings(tmp_path / "x.db", supabase_url=None)
    with pytest.raises(MissingSettingError, match="SUPABASE_URL"), TestClient(create_app(settings)):
        pass


def test_the_server_refuses_to_start_on_sqlite_outside_test_mode():
    with (
        pytest.raises(MissingSettingError, match="DATABASE_URL"),
        TestClient(
            create_app(
                Settings.from_env(environ={k: v for k, v in SHARED.items() if k != "DATABASE_URL"})
            )
        ),
    ):
        pass
