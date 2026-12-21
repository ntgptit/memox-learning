-- The inbox of the signed-in person, newest change first (the server keeps at most 200 rows each, NTF-10). No parameters.
SELECT id, category, kind, actionable, counts_badge, payload, ref_kind, ref_id, count, created_at, updated_at, read_at, resolved_at, expires_at
  FROM notifications
 ORDER BY updated_at DESC, id
