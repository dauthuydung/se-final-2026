-- Use UTF-8 so that names with accents are read correctly
SET NAMES utf8mb4;

-- EXTRACT 1: staging table, a raw text copy of the TSV (not part of the ER model)
CREATE TABLE staging (
  list_no VARCHAR(50), year VARCHAR(50), month VARCHAR(50), list_rank VARCHAR(50),
  system_id VARCHAR(50), manufacturer VARCHAR(300), computer VARCHAR(1000),
  rmax VARCHAR(50), rpeak VARCHAR(50), country VARCHAR(200), year_appear VARCHAR(50),
  total_cores VARCHAR(50), segment VARCHAR(50), site_id VARCHAR(50), site VARCHAR(500),
  region VARCHAR(200), continent VARCHAR(200)
);

-- EXTRACT 2: load the file, skip the header, trim extra spaces
LOAD DATA INFILE '/data/data.tsv'
INTO TABLE staging
CHARACTER SET utf8mb4
FIELDS TERMINATED BY '\t'
LINES TERMINATED BY '\n'
IGNORE 1 LINES
(@c1,@c2,@c3,@c4,@c5,@c6,@c7,@c8,@c9,@c10,@c11,@c12,@c13,@c14,@c15,@c16,@c17)
SET list_no=TRIM(@c1), year=TRIM(@c2), month=TRIM(@c3), list_rank=TRIM(@c4),
    system_id=TRIM(@c5), manufacturer=TRIM(@c6), computer=TRIM(@c7),
    rmax=TRIM(@c8), rpeak=TRIM(@c9), country=TRIM(@c10), year_appear=TRIM(@c11),
    total_cores=TRIM(@c12), segment=TRIM(@c13), site_id=TRIM(@c14), site=TRIM(@c15),
    region=TRIM(@c16), continent=TRIM(@c17);

-- TRANSFORM 1: use one name for countries that were renamed between lists
UPDATE staging SET country = 'South Korea' WHERE country = 'Korea, South';
-- TRANSFORM 1b: use one name for Czechia, which older lists call Czech Republic
UPDATE staging SET country = 'Czechia' WHERE country = 'Czech Republic';

-- TRANSFORM 2: remove the suffix that only some region names have
UPDATE staging SET region = REPLACE(region, ' (UN SDG)', '');

-- TRANSFORM 3: lists before 2020 store the segment as a code; replace it with the name.
-- The code meanings come from systems that appear both before and after the change.
UPDATE staging SET segment = CASE segment
  WHEN '1' THEN 'Academic'  WHEN '3' THEN 'Government' WHEN '4' THEN 'Industry'
  WHEN '5' THEN 'Others'    WHEN '6' THEN 'Research'   WHEN '7' THEN 'Vendor'
  ELSE segment END;

-- LOAD continent: one row per distinct continent name
INSERT INTO continent (name)
SELECT DISTINCT continent FROM staging;

-- LOAD region: one row per distinct region name
INSERT INTO region (name)
SELECT DISTINCT region FROM staging;

-- LOAD manufacturer: one row per distinct manufacturer name
INSERT INTO manufacturer (name)
SELECT DISTINCT manufacturer FROM staging;

-- LOAD top500_list: one row per edition, text converted to numbers
INSERT INTO top500_list (list_id, year, month)
SELECT DISTINCT CAST(list_no AS UNSIGNED), CAST(year AS UNSIGNED), CAST(month AS UNSIGNED)
FROM staging;

-- LOAD country: one row per country; names replaced by region and continent keys
INSERT INTO country (name, region_id, continent_id)
SELECT DISTINCT s.country, r.region_id, c.continent_id
FROM staging s
JOIN region r ON r.name = s.region
JOIN continent c ON c.name = s.continent;

-- LOAD site: if a site was renamed, keep the row of the most recent list (rn = 1).
-- Order by year and month, not by list number: list 60 is the oldest, 43 the newest.
INSERT INTO site (site_id, name, country_id)
SELECT x.site_id, x.site, c.country_id
FROM (
  SELECT CAST(site_id AS UNSIGNED) AS site_id, site, country,
         ROW_NUMBER() OVER (PARTITION BY site_id
           ORDER BY year DESC, month DESC, CAST(list_rank AS UNSIGNED)) AS rn
  FROM staging
) x
JOIN country c ON c.name = x.country
WHERE x.rn = 1;

-- LOAD supercomputer: one row per SystemID, taken from its most recent list (rn = 1)
INSERT INTO supercomputer (system_id, computer, year_appear, segment, manufacturer_id)
SELECT x.system_id, x.computer, x.year_appear, x.segment, m.manufacturer_id
FROM (
  SELECT CAST(system_id AS UNSIGNED) AS system_id, computer, manufacturer,
         CAST(year_appear AS UNSIGNED) AS year_appear,
         segment,
         ROW_NUMBER() OVER (PARTITION BY system_id
           ORDER BY year DESC, month DESC) AS rn
  FROM staging
) x
JOIN manufacturer m ON m.name = x.manufacturer
WHERE x.rn = 1;

-- LOAD list_entry: one row per system per list, text converted to numbers
INSERT INTO list_entry (list_id, system_id, list_rank, rmax, rpeak, total_cores, site_id)
SELECT CAST(list_no AS UNSIGNED), CAST(system_id AS UNSIGNED), CAST(list_rank AS UNSIGNED),
       CAST(rmax AS DECIMAL(20,3)),
       CAST(rpeak AS DECIMAL(20,3)),
       CAST(total_cores AS UNSIGNED), CAST(site_id AS UNSIGNED)
FROM staging;
