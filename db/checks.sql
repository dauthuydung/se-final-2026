-- Run by hand after the ETL.
-- staging_rows, entry_rows and rebuilt_rows must all be 9000. rebuilt_rows joins the tables
-- back together and counts the source rows that come out with every value unchanged.
SELECT (SELECT COUNT(*) FROM staging) AS staging_rows,
       (SELECT COUNT(*) FROM list_entry) AS entry_rows,
       (SELECT COUNT(*)
        FROM staging s
        JOIN list_entry e ON e.list_id = s.list_no AND e.system_id = s.system_id
        JOIN top500_list l ON l.list_id = e.list_id
        JOIN manufacturer m ON m.manufacturer_id = e.manufacturer_id
        JOIN site_history h ON h.list_id = e.list_id AND h.site_id = e.site_id
        JOIN site si ON si.site_id = e.site_id
        JOIN country c ON c.country_id = si.country_id
        JOIN region r ON r.region_id = c.region_id
        JOIN continent ct ON ct.continent_id = c.continent_id
        WHERE l.year = s.year AND l.month = s.month AND e.list_rank = s.list_rank
          AND e.computer = s.computer AND m.name = s.manufacturer AND e.year_appear = s.year_appear
          AND e.rmax = CAST(s.rmax AS DECIMAL(20,3)) AND e.rpeak = CAST(s.rpeak AS DECIMAL(20,3))
          AND e.total_cores = s.total_cores AND e.site_id = s.site_id
          AND h.name = s.site AND h.segment = s.segment
          AND c.name = s.country AND r.name = s.region AND ct.name = s.continent) AS rebuilt_rows;

-- The functional dependencies behind the design. Every number must be 0.
SELECT 'country -> region, continent' AS dependency, COUNT(*) AS violations
FROM (SELECT country FROM staging GROUP BY country HAVING COUNT(DISTINCT region, continent) > 1) t
UNION ALL SELECT 'site -> country', COUNT(*)
FROM (SELECT site_id FROM staging GROUP BY site_id HAVING COUNT(DISTINCT country) > 1) t
UNION ALL SELECT 'list, site -> name, segment', COUNT(*)
FROM (SELECT list_no, site_id FROM staging GROUP BY list_no, site_id HAVING COUNT(DISTINCT site, segment) > 1) t
UNION ALL SELECT 'list, system -> everything else', COUNT(*)
FROM (SELECT list_no, system_id FROM staging GROUP BY list_no, system_id HAVING COUNT(*) > 1) t;

-- Rows with blanks in important columns, and lists that do not have 500 rows (none expected)
SELECT COUNT(*) AS blank_rows FROM staging
WHERE '' IN (list_no, list_rank, system_id, manufacturer, computer, country, site_id, site, region, continent, rmax, rpeak);
SELECT list_no, COUNT(*) AS n FROM staging GROUP BY list_no HAVING n <> 500;
