#!/usr/bin/env bash
# Server-side tests of the ported schema on a throwaway PostgreSQL (all migrations + stub of auth.*), then three concurrency checks.
# Interim harness: the Docker daemon is not available in the cloud session, so `supabase test db` (pgTAP) cannot run there.
# The plain-SQL tests (supabase/tests/sql/<object>.test.sql) raise on the first failed expectation; pgTAP ones stay in supabase/tests/database.
#   pnpm test:db   (or: bash scripts/test-db.sh)
set -euo pipefail


ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
case "${PERMISSION_MATRIX:-}" in
  "" | record | record-new) ;;
  *) echo "PERMISSION_MATRIX must be record or record-new (or unset), not '${PERMISSION_MATRIX}'" >&2; exit 2 ;;
esac
BIN="${PG_BIN:-}"
if [ -z "$BIN" ]; then
  BIN="$(pg_config --bindir 2>/dev/null || true)"
fi
if [ -z "$BIN" ] || [ ! -x "$BIN/initdb" ]; then
  BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
fi
if [ -z "$BIN" ] || [ ! -x "$BIN/initdb" ]; then
  echo "PostgreSQL server binaries not found: set PG_BIN to the directory with initdb, pg_ctl and psql." >&2
  exit 2
fi

WORK="$(mktemp -d /tmp/studybloom-db.XXXXXX)"
PORT="${PG_TEST_PORT:-55432}"
# PostgreSQL refuses to run as root: a root shell (a container) hands the cluster to the postgres user.
AS=()
if [ "$(id -u)" = "0" ]; then
  chown postgres:postgres "$WORK"
  AS=(runuser -u postgres --)
fi

cleanup() {
  "${AS[@]}" "$BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

"${AS[@]}" "$BIN/initdb" -D "$WORK/data" -A trust -U postgres -E UTF8 --locale=C.UTF-8 >/dev/null
"${AS[@]}" "$BIN/pg_ctl" -D "$WORK/data" -o "-k $WORK -p $PORT -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null

psql_db() { "$BIN/psql" -h "$WORK" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q "$@"; }

TEMPLATE=migrated_template

# Every migration is replayed once, into a pristine template that no test touches; each test database is then a copy of it
# (replaying all migrations for each of the five databases was most of this script's time).
migrate_template() {
  psql_db -d postgres -c "create database $TEMPLATE" >/dev/null
  psql_db -d "$TEMPLATE" -f "$ROOT/supabase/tests/sql/support/stub-supabase.sql" >/dev/null
  for migration in "$ROOT"/supabase/migrations/*.sql; do
    psql_db -d "$TEMPLATE" -f "$migration" >/dev/null 2>&1 || { echo "migration failed: $migration" >&2; exit 1; }
  done
}

new_database() {
  psql_db -d postgres -c "create database $1 template $TEMPLATE" >/dev/null
}

echo "== no routine gate decides by role name (P5, scripts/check-permission-gates.mjs)"
# While the snapshot takes the cells of a new routine (PERMISSION_MATRIX=record-new), its gate may still be on roles: report only.
if [ -n "${PERMISSION_MATRIX:-}" ]; then
  node "$ROOT/scripts/check-permission-gates.mjs" --report | tail -1
else
  node "$ROOT/scripts/check-permission-gates.mjs" | tail -1
fi
echo "== migrations on a fresh database"
migrate_template
new_database sql_tests
echo "applied $(ls "$ROOT"/supabase/migrations/*.sql | wc -l) migrations"
echo "== every routine after the migrations has the body of its file in supabase/schemas (scripts/check-schema-routines.mjs)"
psql_db -d sql_tests -At -F $'\t' -c "select n.nspname, p.proname, translate(encode(convert_to(p.prosrc, 'UTF8'), 'base64'), E'\n', '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') order by 1, 2" > "$WORK/routines.tsv"
node "$ROOT/scripts/check-schema-routines.mjs" "$WORK/routines.tsv"

for test in "$ROOT"/supabase/tests/sql/*.test.sql; do
  echo "== $(basename "$test" .test.sql)"
  # A failed expectation raises: ON_ERROR_STOP + pipefail stop the run here, so "ok" is only printed for a test that passed.
  psql_db -d sql_tests -At -f "$test" >/dev/null
  echo "ok"
done
echo "== every gate gives each kind of account the same answer as the snapshot taken before P5 (permission matrix)"
# PERMISSION_MATRIX=record pnpm test:db rewrites the snapshot; record only on code whose gates P5 has not changed (design section 7.1).
MATRIX_SQL="$ROOT/supabase/tests/sql/support/permission-matrix.sql"
MATRIX_EXPECTED="$ROOT/supabase/tests/sql/support/permission-matrix.expected"
new_database permission_matrix
MATRIX_ACTUAL="$WORK/permission-matrix.actual"
psql_db -d permission_matrix -At -f "$MATRIX_SQL" | tr -d '\r' > "$MATRIX_ACTUAL"
# A Windows checkout with core.autocrlf=true writes the snapshot with CRLF (.gitattributes keeps it LF from now on): compare its lines without the CR.
MATRIX_SNAPSHOT="$WORK/permission-matrix.snapshot"
if [ -f "$MATRIX_EXPECTED" ]; then tr -d '\r' < "$MATRIX_EXPECTED" > "$MATRIX_SNAPSHOT"; else : > "$MATRIX_SNAPSHOT"; fi
if [ "${PERMISSION_MATRIX:-}" = "record" ]; then
  {
    echo "# Permission probe matrix: probe|account|result (SQLSTATE, 00000 for success, or rows seen). Written by PERMISSION_MATRIX=record pnpm test:db."
    echo "# Recorded on $(git -C "$ROOT" rev-parse --short HEAD) (origin/main $(git -C "$ROOT" rev-parse --short origin/main 2>/dev/null || echo unknown)), last migration $(ls "$ROOT"/supabase/migrations/*.sql | tail -1 | xargs basename)."
    cat "$MATRIX_ACTUAL"
  } > "$MATRIX_EXPECTED"
  echo "recorded $(wc -l < "$MATRIX_ACTUAL") cells into supabase/tests/sql/support/permission-matrix.expected"
elif [ "${PERMISSION_MATRIX:-}" = "record-new" ]; then
  # Adds the cells of routines the snapshot does not know (a new routine), keeps every recorded cell as it was, refuses when a recorded cell is gone.
  MERGED="$WORK/permission-matrix.merged"
  awk -F'|' -v added="$WORK/permission-matrix.added" '
    NR == FNR { if ($0 ~ /^#/) next; old[$1 "|" $2] = $0; probe[$1] = 1; next }
    { key = $1 "|" $2; seen[key] = 1
      if (key in old) print old[key]
      else if ($1 in probe) { print "FAIL: " key " is not in the snapshot although its probe is" > "/dev/stderr"; failed = 1 }
      else { print; print > added } }
    END { for (key in old) if (!(key in seen)) { print "FAIL: " key " is in the snapshot but no longer probed" > "/dev/stderr"; failed = 1 }
          exit failed }' "$MATRIX_SNAPSHOT" "$MATRIX_ACTUAL" > "$MERGED"
  ADDED=$(wc -l < "$WORK/permission-matrix.added" 2>/dev/null || echo 0)
  { grep '^#' "$MATRIX_SNAPSHOT"
    echo "# Added on $(git -C "$ROOT" rev-parse --short HEAD) by PERMISSION_MATRIX=record-new: $ADDED cells of routines new since the snapshot."
    cat "$MERGED"; } > "$WORK/permission-matrix.next"
  cp "$WORK/permission-matrix.next" "$MATRIX_EXPECTED"
  echo "added $ADDED cells of new routines to supabase/tests/sql/support/permission-matrix.expected"
else
  if ! diff <(grep -v '^#' "$MATRIX_SNAPSHOT") "$MATRIX_ACTUAL" > "$WORK/permission-matrix.diff"; then
    echo "FAIL: the permission matrix differs from the snapshot (< snapshot, > now); cells of a new routine are added with PERMISSION_MATRIX=record-new pnpm test:db:" >&2
    head -40 "$WORK/permission-matrix.diff" >&2
    exit 1
  fi
  echo "$(wc -l < "$MATRIX_ACTUAL") cells match the snapshot"
fi
echo "== the snapshot validators agree with the cases they share with the app (Zod)"
for snapshot in new-learning-v1 new-learning-v2 new-learning-v3 new-learning-v4 repeat-v1; do
  PARITY=$(node "$ROOT/scripts/session-state-parity-sql.mjs" "$snapshot" | psql_db -d sql_tests -At)
  MATCHING=${PARITY%%|*}
  REST=${PARITY#*|}
  if [ "$MATCHING" != "${REST%%|*}" ] || [ "${REST#*|}" != "-" ]; then
    echo "FAIL: $snapshot disagrees with its shared cases ($PARITY)" >&2
    exit 1
  fi
  echo "$snapshot: $MATCHING cases"
done
echo "== the app grades exams as the server did (cases shared with apps/web/src/features/exams/domain/exam-grading.ts)"
PARITY=$(node "$ROOT/scripts/exam-grading-parity-sql.mjs" | psql_db -d sql_tests -At)
MATCHING=${PARITY%%|*}
REST=${PARITY#*|}
if [ "$MATCHING" != "${REST%%|*}" ] || [ "${REST#*|}" != "-" ]; then
  echo "FAIL: exam grading disagrees with its shared cases ($PARITY)" >&2
  exit 1
fi
echo "exam-grading: $MATCHING cases"
# save_study_session reaches a validator through the mode and version of the row: v3 and v4 must be wired in.
WIRED=$(psql_db -d sql_tests -At -c "select public.fc_study_validate_study_session_state('new_learning', 3, '{\"deckId\": null, \"languagePair\": {\"firstLanguageId\": 1, \"secondLanguageId\": 2}, \"queue\": [\"33333333-3333-4333-8333-333333333331\"], \"steps\": [\"review\"], \"currentStep\": \"review\", \"position\": 0, \"replayQueue\": [], \"replaying\": false, \"pending\": null, \"results\": {}}'::jsonb)")
if [ "$WIRED" != "t" ]; then
  echo "FAIL: a New Learning v3 snapshot of the root is not accepted by fc_study_validate_study_session_state" >&2
  exit 1
fi
WIRED=$(psql_db -d sql_tests -At -c "select public.fc_study_validate_study_session_state('new_learning', 4, '{\"deckId\": null, \"languagePair\": {\"firstLanguageId\": 1, \"secondLanguageId\": 2}, \"queue\": [\"33333333-3333-4333-8333-333333333331\"], \"steps\": [\"review\"], \"currentStep\": \"review\", \"position\": 0, \"replayQueue\": [], \"replaying\": false, \"pending\": null, \"results\": {}, \"learned\": []}'::jsonb)")
if [ "$WIRED" != "t" ]; then
  echo "FAIL: a New Learning v4 snapshot is not accepted by fc_study_validate_study_session_state" >&2
  exit 1
fi

echo "== two devices move decks into a loop at the same time"
new_database race
psql_db -d race >/dev/null <<'SQL'
insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language') on conflict (id) do nothing;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000a1', 'race@example.test');
insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name) values
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000a1', 1, 2, 'P'),
  ('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-0000000000a1', 1, 2, 'Q');
SQL
P='00000000-0000-4000-8000-00000000000a'
Q='00000000-0000-4000-8000-00000000000b'
# Device 1 puts P under Q and keeps its transaction open for two seconds; device 2 puts Q under P meanwhile.
psql_db -d race -c "begin; update public.decks set parent_id = '$Q' where id = '$P'; select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
START=$(date +%s.%N)
STATE=$(psql_db -d race -At -c "update public.decks set parent_id = '$P' where id = '$Q'" 2>&1 >/dev/null | sed -n 's/.*ERROR:  \(.*\)/\1/p' | head -1 || true)
ELAPSED=$(awk "BEGIN { print $(date +%s.%N) - $START }")
wait "$FIRST"
CODE=$(psql_db -d race -At -c "select count(*) from public.decks where parent_id is not null")
if [ -z "$STATE" ]; then
  echo "FAIL: the second move was accepted, the decks now form a loop" >&2
  exit 1
fi
if ! awk "BEGIN { exit !($ELAPSED >= 1.0) }"; then
  echo "FAIL: the second move did not wait for the first (took ${ELAPSED}s), so the check could not see it" >&2
  exit 1
fi
if [ "$CODE" != "1" ]; then
  echo "FAIL: expected exactly one parent link after the race, found $CODE" >&2
  exit 1
fi
echo "second move refused after waiting ${ELAPSED}s: $STATE"

echo "== two uploads into the same teacher's space at the same time cannot pass the quota (WBS-EDU-BE-014)"
new_database quota_race
psql_db -d quota_race >/dev/null <<'SQL'
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000e1', 't@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'teacher');
update public.app_settings set value = '10000' where key = 'limits.personal_media_bytes';
SQL
begin_upload() {
  echo "select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000e1', '$1', 'image/png', 6000, 'a.png', 300, 'personal');"
}
# Upload 1 reserves 6000 of 10000 and keeps its transaction open for two seconds; upload 2 asks for 6000 meanwhile.
psql_db -d quota_race -c "begin; $(begin_upload 20000000-0000-4000-8000-000000000001) select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
STATE=$(psql_db -d quota_race -At -c "$(begin_upload 20000000-0000-4000-8000-000000000002)" 2>&1 >/dev/null | sed -n 's/.*ERROR:  \(.*\)/\1/p' | head -1 || true)
wait "$FIRST"
USED=$(psql_db -d quota_race -At -c "select used_bytes from public.media_quota_usage")
TICKETS=$(psql_db -d quota_race -At -c "select count(*) from public.media_uploads")
if [ -z "$STATE" ] || [ "$USED" != "6000" ] || [ "$TICKETS" != "1" ]; then
  echo "FAIL: expected one upload refused, 6000 bytes used and one ticket; got '$STATE', $USED, $TICKETS" >&2
  exit 1
fi
echo "second upload refused: $STATE"

echo "== two devices upload attempts for a one-slot assignment at the same time (WBS-EDU-BE-006, §6.4 item 6)"
new_database slot_race
psql_db -d slot_race >/dev/null <<'SQL'
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000f1', 't@example.test'), ('00000000-0000-4000-8000-0000000000f2', 'l@example.test');
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-test', 'pbt', 'TOPIK test');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status) values ('00000000-0000-4000-8000-00000000f004', 'de-1', 'Đề 1', '00000000-0000-4000-8000-00000000f002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds)
values ('00000000-0000-4000-8000-00000000f012', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
  '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-1", "title": "Đề 1"}, "groups": []}', '{}', '{}', 1, 1, 60);
insert into public.classes (id, owner_user_id, name, join_code) values ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-0000000000f1', 'Lớp', 'ABCDEFGH');
insert into public.class_member_periods (class_id, user_id, role, joined_via, joined_at)
values ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-0000000000f2', 'student', 'code', now() - interval '1 day');
insert into public.class_assignments (id, class_id, version_id, mode, max_attempts, grading_policy, created_by)
values ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-00000000f012', 'mock', 1, 'first',
  '00000000-0000-4000-8000-0000000000f1');
SQL
upload_attempt() {
  echo "set role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f2', false);
    select public.fc_exams_save_attempt(jsonb_build_object('id', '$1', 'version_id', '00000000-0000-4000-8000-00000000f012', 'mode', 'mock',
      'status', 'in_progress', 'started_at', '2026-11-14T08:00:00Z', 'deadline_at', '2026-11-14T09:00:00Z', 'answers', '[]'::jsonb,
      'assignment_id', '00000000-0000-4000-8000-00000000a001'));"
}
# Device 1 uploads its attempt and keeps the transaction open for two seconds; device 2 uploads another meanwhile.
psql_db -d slot_race -c "begin; $(upload_attempt 10000000-0000-4000-8000-000000000001) select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
START=$(date +%s.%N)
psql_db -d slot_race -c "$(upload_attempt 10000000-0000-4000-8000-000000000002)" >/dev/null
ELAPSED=$(awk "BEGIN { print $(date +%s.%N) - $START }")
wait "$FIRST"
DECIDED=$(psql_db -d slot_race -At -c "select string_agg(assignment_status, ',' order by id) from public.exam_attempts")
if [ "$DECIDED" != "counted,personal" ]; then
  echo "FAIL: expected the first upload counted and the second personal, got $DECIDED" >&2
  exit 1
fi
if ! awk "BEGIN { exit !($ELAPSED >= 1.0) }"; then
  echo "FAIL: the second upload did not wait for the first (took ${ELAPSED}s)" >&2
  exit 1
fi
echo "second upload waited ${ELAPSED}s and was stored as personal: $DECIDED"
echo "== two invitations at the last place of the daily limit at the same time (WBS-EDU-BE-027, AC-26)"
new_database invite_race
psql_db -d invite_race >/dev/null <<'SQL'
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000d1', 't@example.test');
insert into public.classes (id, owner_user_id, name, join_code) values ('00000000-0000-4000-8000-00000000c0d1', '00000000-0000-4000-8000-0000000000d1', 'Lớp', 'ABCDEFGH');
update public.app_settings set value = '1' where key = 'limits.class_invites_per_teacher_day';
SQL
take_invite() {
  echo "select public.fc_classes_take_invite_quota('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-00000000c0d1', '$1', null);"
}
# Invitation 1 takes the only place and keeps its transaction open for two seconds; invitation 2 asks for it meanwhile.
psql_db -d invite_race -c "begin; $(take_invite one@example.test) select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
STATE=$(psql_db -d invite_race -At -c "$(take_invite two@example.test)" 2>&1 >/dev/null | sed -n 's/.*ERROR:  \(.*\)/\1/p' | head -1 || true)
wait "$FIRST"
USED=$(psql_db -d invite_race -At -c "select coalesce(sum(sent), 0) from public.invite_quota")
if [ -z "$STATE" ] || [ "$USED" != "1" ]; then
  echo "FAIL: expected the second invitation refused and one place used; got '$STATE', $USED" >&2
  exit 1
fi
echo "second invitation refused: $STATE"
echo "== two admins activate two drafts of the same frame at the same time (P4b review: one active frame per format, skill and edition)"
new_database frame_race
psql_db -d frame_race >/dev/null <<'SQL'
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000b1', 'race-admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000b1', 'admin');
select id as race_format from public.exam_formats where code = 'topik-i' and delivery = 'pbt' \gset
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', false);
create temporary table drafts (name text, id uuid);
insert into drafts
select name, public.fc_exams_save_frame(null, jsonb_build_object('format_id', :'race_format',
  'skill', 'listening', 'edition', 'RACE', 'question_count', 2, 'duration_seconds', 60, 'max_score', 2, 'first_number', 1,
  'bands', jsonb_build_array(jsonb_build_object('level', 0, 'min_total', 0))))
from (values ('a'), ('b')) v(name);
reset role;
create table public.race_drafts as select d.name, d.id, s.id as section_id from drafts d join public.exam_blueprint_sections s on s.blueprint_id = d.id;
grant select on public.race_drafts to authenticated;
set role authenticated;
select public.fc_exams_save_section_templates(section_id, '[{"label": "A", "question_count": 2, "has_passage": false, "question_content": "text"}]') from public.race_drafts;
SQL
activate_frame() {
  echo "set role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', false);
    select public.fc_exams_set_frame_status((select id from public.race_drafts where name = '$1'), 'active');"
}
# Admin 1 activates draft a and keeps the transaction open for two seconds; admin 2 activates draft b meanwhile.
psql_db -d frame_race -c "begin; $(activate_frame a) select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
START=$(date +%s.%N)
psql_db -d frame_race -c "$(activate_frame b)" >/dev/null
ELAPSED=$(awk "BEGIN { print $(date +%s.%N) - $START }")
wait "$FIRST"
ACTIVE=$(psql_db -d frame_race -At -c "select string_agg(d.name || ':' || b.status, ',' order by d.name) from public.race_drafts d join public.exam_blueprints b on b.id = d.id")
if [ "$ACTIVE" != "a:retired,b:active" ]; then
  echo "FAIL: expected the second activation to replace the first (a:retired,b:active), got $ACTIVE" >&2
  exit 1
fi
if ! awk "BEGIN { exit !($ELAPSED >= 1.0) }"; then
  echo "FAIL: the second activation did not wait for the first (took ${ELAPSED}s)" >&2
  exit 1
fi
echo "second activation waited ${ELAPSED}s and replaced the first: $ACTIVE"
echo "== two admins add a part of speech at the same time, and an admin editing a language does not hold up a learner (P3a, ADM-CAT-01)"
new_database catalogue_race
psql_db -d catalogue_race >/dev/null <<'SQL'
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000b1', 'admin@example.test'), ('00000000-0000-4000-8000-0000000000b2', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000b1', 'admin');
SQL
as_admin() {
  echo "set local role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);"
}
# Admin 1 adds a part of speech and keeps its transaction open for two seconds; admin 2 adds another meanwhile.
psql_db -d catalogue_race -c "begin; $(as_admin) select public.fc_reference_save_part_of_speech(null, 'particle', 'part.', 'Trợ từ', 'Particle', true); select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
STATE=$(psql_db -d catalogue_race -At -c "begin; $(as_admin) select public.fc_reference_save_part_of_speech(null, 'numeral', 'num.', 'Số từ', 'Numeral', true); commit;" 2>&1 >/dev/null | sed -n 's/.*ERROR:  \(.*\)/\1/p' | head -1 || true)
wait "$FIRST"
IDS=$(psql_db -d catalogue_race -At -c "select string_agg(code || '=' || id, ',' order by id) from public.parts_of_speech where id >= 1000")
if [ -n "$STATE" ] || [ "$IDS" != "particle=1000,numeral=1001" ]; then
  echo "FAIL: expected both parts of speech added as 1000 and 1001; got error '$STATE', ids '$IDS'" >&2
  exit 1
fi
echo "both parts of speech added: $IDS"
# The admin edits Arabic and keeps the row lock for two seconds; a learner's new Arabic deck (a foreign key to it) must not wait.
psql_db -d catalogue_race -c "begin; $(as_admin) select public.fc_reference_save_language(4, 'ar', 'Arabic (MSA)', 'العربية', 'ar', 'ara', 'ar', 'rtl', 'language', 1, 80, true); select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
START=$(date +%s.%N)
psql_db -d catalogue_race -c "insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name) values ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-0000000000b2', 4, 2, 'Arabic')" >/dev/null
ELAPSED=$(awk "BEGIN { print $(date +%s.%N) - $START }")
wait "$FIRST"
if ! awk "BEGIN { exit !($ELAPSED < 1.0) }"; then
  echo "FAIL: the learner's deck waited ${ELAPSED}s for the admin's language edit (the edit must lock FOR NO KEY UPDATE, not FOR UPDATE)" >&2
  exit 1
fi
echo "the learner's deck did not wait for the language edit (${ELAPSED}s)"
echo "== deleting a media type races an upload of that type (P3b, ADM-CAT-06)"
new_database media_rule_race
psql_db -d media_rule_race >/dev/null <<'SQL'
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000b1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000b1', 'admin');
SQL
begin_ogg_upload() {
  echo "select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000b1', '$1', 'audio/ogg', 1000, 'take.ogg', 300, 'system');"
}
media_rule_state() {
  psql_db -d media_rule_race -At -c "select (select count(*) from public.media_type_rules where mime_type = 'audio/ogg') || ',' || (select count(*) from public.media_uploads where mime_type = 'audio/ogg') || ',' || (select count(*) from public.admin_audit_logs where action = 'media.rule_deleted')"
}
sqlstate_of() {
  sed -n 's/.*ERROR:  \([0-9A-Z]\{5\}\):.*/\1/p' | head -1
}
# A: the admin deletes audio/ogg and keeps the lock for two seconds; an upload of audio/ogg starts meanwhile, waits, then fails on the gone type.
psql_db -d media_rule_race -c "begin; $(as_admin) select public.fc_media_delete_media_rule('audio/ogg'); select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
START=$(date +%s.%N)
STATE=$(psql_db -d media_rule_race -v VERBOSITY=verbose -c "$(begin_ogg_upload 00000000-0000-4000-8000-0000000000e1)" 2>&1 >/dev/null | sqlstate_of || true)
ELAPSED=$(awk "BEGIN { print $(date +%s.%N) - $START }")
wait "$FIRST"
RESULT=$(media_rule_state)
if [ "$STATE" != "23503" ] || [ "$RESULT" != "0,0,1" ] || ! awk "BEGIN { exit !($ELAPSED >= 1.0) }"; then
  echo "FAIL: expected the upload to wait for the delete and fail with 23503 (rule 0, upload 0, audit 1); got '$STATE' after ${ELAPSED}s, '$RESULT'" >&2
  exit 1
fi
echo "the upload waited ${ELAPSED}s for the delete and failed with $STATE: $RESULT"
psql_db -d media_rule_race -c "insert into public.media_type_rules (mime_type, kind, extension, max_bytes, sniff_format) values ('audio/ogg', 'audio', 'ogg', 20971520, 'ogg')" >/dev/null
# B: an upload of audio/ogg starts and keeps its transaction open for two seconds; the admin deletes audio/ogg meanwhile, waits, then is refused (no second delete audited).
psql_db -d media_rule_race -c "begin; $(begin_ogg_upload 00000000-0000-4000-8000-0000000000e2) select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
START=$(date +%s.%N)
STATE=$(psql_db -d media_rule_race -v VERBOSITY=verbose -c "begin; $(as_admin) select public.fc_media_delete_media_rule('audio/ogg'); commit;" 2>&1 >/dev/null | sqlstate_of || true)
ELAPSED=$(awk "BEGIN { print $(date +%s.%N) - $START }")
wait "$FIRST"
RESULT=$(media_rule_state)
if [ "$STATE" != "23503" ] || [ "$RESULT" != "1,1,1" ] || ! awk "BEGIN { exit !($ELAPSED >= 1.0) }"; then
  echo "FAIL: expected the delete to wait for the upload and fail with 23503 (rule 1, upload 1, still one delete audited); got '$STATE' after ${ELAPSED}s, '$RESULT'" >&2
  exit 1
fi
echo "the delete waited ${ELAPSED}s for the upload and was refused with $STATE: $RESULT"
echo "== an editor saves a chapter while another adds a language to its story (stories-editions.md ED4: the read model stays exact)"
new_database edition_race
psql_db -d edition_race >/dev/null <<'SQL'
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000e1', 'race-editor@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind) values
  (900, 'xx-race-a', null, null, 'Lang 900', 'Lang 900', null, 9, 0, 'ltr', 'language'),
  (901, 'xx-race-b', null, null, 'Lang 901', 'Lang 901', null, 9, 0, 'ltr', 'language');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', false);
create table public.race_story as
select public.fc_stories_save_story(null, 'Race', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, '{900}'::smallint[], null, false, false, null) as story_id,
  null::uuid as chapter_id;
update public.race_story set chapter_id = public.fc_stories_save_chapter(null, story_id, 'One');
select public.fc_stories_save_chapter_content(chapter_id, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "Before."}]') from public.race_story;
select public.fc_stories_set_chapter_status(chapter_id, 'published') from public.race_story;
select public.fc_stories_set_story_status(story_id, 'published') from public.race_story;
SQL
as_race_editor() { echo "select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', false);"; }
# Editor 1 changes the text of the chapter and keeps the transaction open for two seconds; editor 2 adds language 901 meanwhile.
# Unserialised, the edition in 901 is built from the text editor 2 can see, the old one, and stays that way.
psql_db -d edition_race -c "begin; $(as_race_editor) select public.fc_stories_save_chapter_content(chapter_id, '[{\"id\": \"00000000-0000-4000-8000-000000000b01\", \"kind\": \"text\", \"text\": \"After.\"}]') from public.race_story; select pg_sleep(2); commit;" >/dev/null &
FIRST=$!
sleep 0.5
START=$(date +%s.%N)
psql_db -d edition_race -c "$(as_race_editor) select public.fc_stories_save_story(story_id, 'Race', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, '{900,901}'::smallint[], null, false, false, null) from public.race_story;" >/dev/null
ELAPSED=$(awk "BEGIN { print $(date +%s.%N) - $START }")
wait "$FIRST"
RESULT=$(psql_db -d edition_race -At -c "select (select count(*) from public.story_chapter_editions e cross join lateral (select private.fc_stories_get_chapter_edition_document(e.chapter_id, e.language_id) as document) d where d.document -> 'blocks' -> 0 ->> 'text' = 'After.' and e.content_hash = encode(sha256(convert_to(d.document::text, 'UTF8')), 'hex')) || ' exact, ' || (select count(*) from private.fc_stories_validate_chapter_editions()) || ' wrong'")
if [ "$RESULT" != "3 exact, 0 wrong" ] || ! awk "BEGIN { exit !($ELAPSED >= 1.0) }"; then
  echo "FAIL: expected the language change to wait for the chapter save and leave three exact editions; got '$RESULT' after ${ELAPSED}s" >&2
  exit 1
fi
echo "the language change waited ${ELAPSED}s for the chapter save: $RESULT"
echo "test-db: ok"
