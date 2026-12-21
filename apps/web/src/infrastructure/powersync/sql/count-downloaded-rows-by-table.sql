-- Rows the server has synced down to this device, per table (PowerSync's operation log). A row in two buckets is
-- one row. Local changes not uploaded yet are not here: they wait in ps_crud.
-- No parameters.
SELECT row_type AS table_name, COUNT(DISTINCT row_id) AS row_count FROM ps_oplog GROUP BY row_type
