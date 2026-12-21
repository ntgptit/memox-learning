-- Local changes the server has not acknowledged yet (PowerSync's upload queue), per table.
-- No parameters.
SELECT json_extract(data, '$.type') AS table_name, COUNT(*) AS pending FROM ps_crud GROUP BY json_extract(data, '$.type')
