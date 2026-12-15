"""The settings and the choice of database (R1, R2, R3, R9)."""

import pytest
from accountable.config import DEFAULT_DB, REPO_ROOT, MissingSettingError, Settings
from accountable.db import make_engine
from accountable.main import create_app
from conftest import make_settings
from fastapi.testclient import TestClient

SUPABASE = {
    "SUPABASE_URL": "https://project.supabase.test",
    "SUPABASE_PUBLISHABLE_KEY": "publishable",
}
POSTGRES = "postgresql://owner:secret@pooler.supabase.test:5432/postgres"


@pytest.fixture
def no_file(tmp_path):
    return tmp_path / "missing-settings"


@pytest.fixture
def settings_file(tmp_path):
    path = tmp_path / "settings"
    path.write_text(
        f"DATABASE_URL={POSTGRES}\n"
        "SUPABASE_URL=https://from-file.supabase.test/\n"
        "SUPABASE_PUBLISHABLE_KEY=from-file\n"
    )
    return path


def test_without_database_url_it_is_the_default_sqlite_file(no_file):
    settings = Settings.from_env(environ={}, dotenv_path=no_file)
    assert not settings.is_postgres
    assert settings.db_path == DEFAULT_DB
    assert settings.database_url == f"sqlite:///{DEFAULT_DB.as_posix()}"


def test_accountable_db_moves_the_sqlite_file(no_file, tmp_path):
    absolute = Settings.from_env(
        environ={"ACCOUNTABLE_DB": str(tmp_path / "x.db")}, dotenv_path=no_file
    )
    relative = Settings.from_env(environ={"ACCOUNTABLE_DB": "data/y.db"}, dotenv_path=no_file)
    assert absolute.db_path == tmp_path / "x.db"
    assert relative.db_path == REPO_ROOT / "data" / "y.db"


def test_database_url_means_postgres_through_psycopg(no_file):
    settings = Settings.from_env(environ={"DATABASE_URL": POSTGRES}, dotenv_path=no_file)
    assert settings.is_postgres
    assert settings.database_url.startswith("postgresql+psycopg://owner:secret@pooler")
    engine = make_engine(settings)  # makes no connection until asked
    assert engine.dialect.name == "postgresql"
    assert engine.dialect.driver == "psycopg"
    engine.dispose()


def test_the_settings_file_is_read_outside_test_mode(settings_file):
    settings = Settings.from_env(environ={}, dotenv_path=settings_file)
    assert settings.is_postgres
    assert settings.supabase_url == "https://from-file.supabase.test"
    assert settings.supabase_publishable_key == "from-file"


def test_the_environment_wins_over_the_settings_file(settings_file):
    settings = Settings.from_env(
        environ={"SUPABASE_PUBLISHABLE_KEY": "from-env"}, dotenv_path=settings_file
    )
    assert settings.supabase_publishable_key == "from-env"


def test_test_mode_ignores_the_settings_file_and_its_database(settings_file, no_file):
    from_file = Settings.from_env(environ={"ACCOUNTABLE_TEST_MODE": "1"}, dotenv_path=settings_file)
    from_env = Settings.from_env(
        environ={"ACCOUNTABLE_TEST_MODE": "1", "DATABASE_URL": POSTGRES, **SUPABASE},
        dotenv_path=no_file,
    )
    for settings in (from_file, from_env):
        assert settings.test_mode
        assert not settings.is_postgres
        assert settings.database_url.startswith("sqlite:///")
        assert settings.supabase_url is None


@pytest.mark.parametrize("missing", ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"])
def test_outside_test_mode_a_missing_supabase_setting_stops_the_start(no_file, missing):
    environ = {k: v for k, v in SUPABASE.items() if k != missing}
    settings = Settings.from_env(environ=environ, dotenv_path=no_file)
    with pytest.raises(MissingSettingError, match=missing):
        settings.require_supabase()


def test_the_server_refuses_to_start_without_supabase(tmp_path):
    settings = make_settings(tmp_path / "x.db", supabase_url=None)
    with pytest.raises(MissingSettingError, match="SUPABASE_URL"), TestClient(create_app(settings)):
        pass


def test_test_mode_needs_no_supabase_settings(no_file):
    Settings.from_env(
        environ={"ACCOUNTABLE_TEST_MODE": "1"}, dotenv_path=no_file
    ).require_supabase()
