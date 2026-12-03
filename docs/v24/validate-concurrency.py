"""Exercise both quota triggers with two real connections to disposable PostgreSQL."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha1
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile
import time
from uuid import uuid4

import psycopg
from psycopg.types.json import Jsonb


ACCOUNT = "00000000-0000-4000-8000-000000000011"
FIXTURE_AUTH = """
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
"""
SAMPLE = {"recorded_at": "2026-01-01T00:00:00Z", "cpu": 42}


def as_user(connection):
    connection.execute("SELECT set_config('request.jwt.claim.sub', %s, false)", (ACCOUNT,))
    connection.execute("SET ROLE authenticated")


def rpc(connection, action, data):
    return connection.execute(
        "SELECT public.bba_memory(%s, %s)", (action, Jsonb(data))
    ).fetchone()[0]


def check_race(connect, action, table, cap, payload, quota_message):
    def second_writer():
        try:
            with connect(application_name="bba_quota_second") as second:
                as_user(second)
                rpc(second, action, payload(cap + 1))
        except psycopg.errors.CheckViolation as error:
            return error.diag.message_primary
        raise AssertionError("Second writer exceeded the quota")

    with connect(application_name="bba_quota_first") as first:
        as_user(first)
        for index in range(cap - 1):
            rpc(first, action, payload(index))
        first.commit()
        rpc(first, action, payload(cap))

        with ThreadPoolExecutor(max_workers=1) as pool:
            pending = pool.submit(second_writer)
            try:
                with connect(autocommit=True) as observer:
                    deadline = time.monotonic() + 8
                    while time.monotonic() < deadline:
                        blocked = observer.execute("""
                            SELECT EXISTS (
                                SELECT FROM pg_locks l JOIN pg_stat_activity a USING (pid)
                                WHERE a.application_name = 'bba_quota_second'
                                  AND l.locktype = 'advisory' AND NOT l.granted
                            )
                        """).fetchone()[0]
                        if blocked or pending.done():
                            break
                        time.sleep(0.05)
            finally:
                first.commit()
            assert pending.result(timeout=10) == quota_message
            assert blocked, "Second writer never waited for the advisory lock"

        count = first.execute(f"SELECT count(*) FROM public.{table}").fetchone()[0]
        assert count == cap
        print(f"PASS {table}: independent writers contended; stored {count} rows")


def validate(schema_path, bin_path):
    schema = schema_path.read_bytes()
    blob = sha1(f"blob {len(schema)}\0".encode() + schema).hexdigest()
    assert blob == "453335fca0b538631f8d358dab2d5d4005016986"
    suffix = ".exe" if (bin_path / "initdb.exe").exists() else ""
    with tempfile.TemporaryDirectory(prefix="bba-concurrency-", dir=schema_path.parent) as temp:
        temp = Path(temp)
        data = temp / "data"
        password = secrets.token_urlsafe(32)
        password_file = temp / "fixture-password"
        password_file.write_text(password + "\n", encoding="ascii")
        try:
            subprocess.run([
                str(bin_path / f"initdb{suffix}"), "-D", str(data), "--locale=C",
                "--encoding=UTF8", "--username=fixture_admin", "--auth=scram-sha-256",
                "--pwfile=" + str(password_file),
            ], check=True, stdout=subprocess.DEVNULL, timeout=45)
        finally:
            password_file.unlink()

        with socket.socket() as ephemeral:
            ephemeral.bind(("127.0.0.1", 0))
            port = ephemeral.getsockname()[1]

        def connect(**options):
            return psycopg.connect(
                host="127.0.0.1", port=port, dbname="postgres", user="fixture_admin",
                password=password, connect_timeout=2,
                options="-c statement_timeout=15000 -c lock_timeout=12000", **options,
            )

        with (temp / "postgres.log").open("w", encoding="utf-8") as log:
            service = subprocess.Popen([
                str(bin_path / f"postgres{suffix}"), "-D", str(data), "-h", "127.0.0.1",
                "-p", str(port),
            ], stdout=log, stderr=log, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            try:
                deadline = time.monotonic() + 15
                while True:
                    try:
                        admin = connect(autocommit=True)
                        break
                    except psycopg.OperationalError:
                        if service.poll() is not None or time.monotonic() >= deadline:
                            raise RuntimeError("Loopback PostgreSQL did not start") from None
                        time.sleep(0.25)

                with admin:
                    print(admin.execute("SHOW server_version").fetchone()[0])
                    admin.execute(FIXTURE_AUTH)
                    admin.execute("INSERT INTO auth.users VALUES (%s)", (ACCOUNT,))
                    admin.execute(schema.decode("utf-8"))

                check_race(
                    connect, "device_add", "devices", 20,
                    lambda index: {"name": f"Fixture device {index}", "type": "desktop"},
                    "Device limit (20)",
                )
                check_race(
                    connect, "save", "incidents", 10,
                    lambda _: {"id": str(uuid4()), "scenario": "normal", "language": "en",
                               "samples": [SAMPLE]},
                    "Incident limit (10)",
                )
            finally:
                if service.poll() is None:
                    subprocess.run([
                        str(bin_path / f"pg_ctl{suffix}"), "-D", str(data), "-m", "fast",
                        "-w", "-t", "10", "stop",
                    ], check=True, stdout=subprocess.DEVNULL, timeout=15)
                    service.wait(timeout=15)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("schema", type=lambda value: Path(value).resolve())
    parser.add_argument("postgres_bin", type=lambda value: Path(value).resolve())
    args = parser.parse_args()
    validate(args.schema, args.postgres_bin)
