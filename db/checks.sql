-- Run by hand after the ETL. staging_rows must equal entry_rows (9000).
-- fd_country and fd_site->country must be 0. The other numbers show values that changed
-- between lists; the ETL keeps the most recent value.
SELECT (SELECT COUNT(*) FROM staging) AS staging_rows, (SELECT COUNT(*) FROM list_entry) AS entry_rows;
-- How many keys have more than one value for the attribute on the right?
SELECT 'fd_country->region,continent' AS chk, COUNT(*) AS violations FROM (SELECT country FROM staging GROUP BY country HAVING COUNT(DISTINCT region, continent)>1) t
UNION ALL SELECT 'fd_site->name', COUNT(*) FROM (SELECT site_id FROM staging GROUP BY site_id HAVING COUNT(DISTINCT site)>1) t
UNION ALL SELECT 'fd_site->country', COUNT(*) FROM (SELECT site_id FROM staging GROUP BY site_id HAVING COUNT(DISTINCT country)>1) t
UNION ALL SELECT 'fd_system->site', COUNT(*) FROM (SELECT system_id FROM staging GROUP BY system_id HAVING COUNT(DISTINCT site_id)>1) t
UNION ALL SELECT 'fd_system->computer', COUNT(*) FROM (SELECT system_id FROM staging GROUP BY system_id HAVING COUNT(DISTINCT computer)>1) t
UNION ALL SELECT 'fd_system->manufacturer', COUNT(*) FROM (SELECT system_id FROM staging GROUP BY system_id HAVING COUNT(DISTINCT manufacturer)>1) t
UNION ALL SELECT 'fd_system->segment', COUNT(*) FROM (SELECT system_id FROM staging GROUP BY system_id HAVING COUNT(DISTINCT segment)>1) t
UNION ALL SELECT 'fd_system->year_appear', COUNT(*) FROM (SELECT system_id FROM staging GROUP BY system_id HAVING COUNT(DISTINCT year_appear)>1) t
UNION ALL SELECT 'info_computer->manufacturer', COUNT(*) FROM (SELECT computer FROM staging GROUP BY computer HAVING COUNT(DISTINCT manufacturer)>1) t;
-- Rows with blanks in important columns, and lists that do not have 500 rows
SELECT COUNT(*) AS blank_rows FROM staging WHERE '' IN (list_no,list_rank,system_id,manufacturer,country,site_id,site,region,continent,rpeak);
SELECT list_no, COUNT(*) AS n FROM staging GROUP BY list_no HAVING n<>500;
