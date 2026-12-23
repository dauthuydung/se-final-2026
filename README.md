# TOP500 Explorer

- Name: Dau Thuy Dung
- Student ID: D11505807

A three-tier web application for exploring the TOP500 supercomputer lists from June 2018 to November 2026.

## How to run

```bash
git clone https://github.com/dauthuydung/se-final-2026.git
cd se-final-2026
docker compose up
```

Wait until the log shows `Open http://localhost:3000`, then open that address. The first start also creates the tables and runs the ETL. To rebuild the database from zero: `docker compose down -v`, then `docker compose up`.

## Architecture

| Tier | Technology | Location |
| --- | --- | --- |
| Presentation | HTML, CSS, HTMX | `app/public` |
| Application | Express | `app/server.js`, `app/routes` |
| Data | MySQL 8.4 | `db`, `data/data.tsv` |

## Features

1. Average Rpeak per list and continent, ordered
2. Number of supercomputers per continent in a list
3. All supercomputers at a site
4. Sites of a country in a list, ordered by number of supercomputers
5. Search a list by rank range
6. Extra: compare two countries over time (number of systems and total Rpeak, with charts)
7. Extra: rank history of one supercomputer, with a chart
8. Extra: share of each manufacturer in a list, by number of systems and by total Rmax
9. Extra: systems that entered or left a list, compared with the previous list
10. Extra: search supercomputers by keyword while typing, with a link to the rank history

## ER model

```mermaid
erDiagram
    REGION ||--o{ COUNTRY : contains
    CONTINENT ||--o{ COUNTRY : contains
    COUNTRY ||--o{ SITE : has
    MANUFACTURER ||--o{ SUPERCOMPUTER : builds
    TOP500_LIST ||--|{ LIST_ENTRY : includes
    SUPERCOMPUTER ||--|{ LIST_ENTRY : "appears in"
    SITE ||--|{ LIST_ENTRY : hosts

    REGION {
        int region_id PK
        varchar name UK
    }
    CONTINENT {
        int continent_id PK
        varchar name UK
    }
    COUNTRY {
        int country_id PK
        varchar name UK
        int region_id FK
        int continent_id FK
    }
    SITE {
        int site_id PK
        varchar name
        int country_id FK
    }
    MANUFACTURER {
        int manufacturer_id PK
        varchar name UK
    }
    SUPERCOMPUTER {
        int system_id PK
        varchar computer
        smallint year_appear
        varchar segment
        int manufacturer_id FK
    }
    TOP500_LIST {
        int list_id PK
        smallint year
        tinyint month
    }
    LIST_ENTRY {
        int list_id PK, FK
        int system_id PK, FK
        smallint list_rank
        decimal rmax
        decimal rpeak
        int total_cores
        int site_id FK
    }
```

## Normalization

- **1NF:** every column holds one value, and every table has a primary key.
- **2NF:** only `list_entry` has a composite key. Rank, Rmax, Rpeak, cores and site depend on the whole key (list and system). Year and month depend only on the list, so they are in `top500_list`. The machine description depends only on the system, so it is in `supercomputer`.
- **3NF:** no non-key column depends on another non-key column. Site name and country depend on the site, and region and continent depend on the country, so each has its own table. Region does not determine continent (Europe and Northern America covers two continents), so `country` refers to both.

## Design decisions

- **Why Rpeak is in `list_entry`:** the same supercomputer can have a different Rpeak in different lists (113 systems do). It depends on the list and the system together, so storing it in `supercomputer` would keep only one of the values.
- **Why `country` is separate from `site`:** a country's region and continent do not depend on the site. Keeping them in `country` stores each fact once instead of repeating it for every site.
- **Why the extra features:** the required features mostly look at one list or one site. Features 6, 7 and 9 show changes over time. For example, a system can keep the same Rmax and still lose rank because newer systems are faster.

## Assumptions about the data

- List numbers run backwards (60 is June 2018, 43 is November 2026), so lists are ordered by year and month.
- The header says TFlop/s, but the values are GFlop/s (the first system of June 2018 has Rpeak 187,659,268, which is 187.66 PFlop/s). The application divides by 1,000,000 and shows PFlop/s.
- "Korea, South" and "South Korea" are one country, and so are "Czech Republic" and "Czechia".
- Some systems and sites have a different description, manufacturer, segment, first year or name in different lists. The most recent value is kept.
- Lists before 2020 give the segment as a number. The names were found from systems that appear before and after the change.

- "Ordered" average Rpeak means: newest list first, then highest average first inside each list.
- Manufacturer names are kept as given, so `HPE` and `Cray/HPE` are counted separately.
- The counts describe systems that appear in the TOP500, not all supercomputers in a country.

## Create the tables

The same statements are in `db/01_schema.sql`.

```sql
-- Use UTF-8 so that names with accents are stored correctly
SET NAMES utf8mb4;

-- Continents (Asia, Europe, ...)
CREATE TABLE continent (
  continent_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
);

-- UN SDG regions
CREATE TABLE region (
  region_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE
);

-- Countries: each country belongs to one region and one continent
CREATE TABLE country (
  country_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  region_id INT NOT NULL,
  continent_id INT NOT NULL,
  FOREIGN KEY (region_id) REFERENCES region(region_id),
  FOREIGN KEY (continent_id) REFERENCES continent(continent_id)
);

-- Sites: site_id is the SiteID given in the data
CREATE TABLE site (
  site_id INT PRIMARY KEY,
  name VARCHAR(300) NOT NULL,
  country_id INT NOT NULL,
  FOREIGN KEY (country_id) REFERENCES country(country_id)
);

-- Manufacturers (IBM, Fujitsu, ...)
CREATE TABLE manufacturer (
  manufacturer_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL UNIQUE
);

-- Supercomputers: facts about the machine itself (most recent description)
CREATE TABLE supercomputer (
  system_id INT PRIMARY KEY,
  computer VARCHAR(500) NOT NULL,
  year_appear SMALLINT,
  segment VARCHAR(50),
  manufacturer_id INT NOT NULL,
  FOREIGN KEY (manufacturer_id) REFERENCES manufacturer(manufacturer_id)
);

-- TOP500 editions: one row per published list
CREATE TABLE top500_list (
  list_id INT PRIMARY KEY,
  year SMALLINT NOT NULL,
  month TINYINT NOT NULL,
  UNIQUE (year, month)
);

-- Associative table: resolves the many-to-many between lists and supercomputers.
-- Rank, performance, cores and site depend on BOTH the list and the system
-- (five systems have a different SiteID in different lists).
CREATE TABLE list_entry (
  list_id INT NOT NULL,
  system_id INT NOT NULL,
  list_rank SMALLINT NOT NULL,      -- RANK is a reserved word in MySQL 8
  rmax DECIMAL(20,3),
  rpeak DECIMAL(20,3),
  total_cores INT,
  site_id INT NOT NULL,
  PRIMARY KEY (list_id, system_id),
  UNIQUE (list_id, list_rank),
  FOREIGN KEY (list_id) REFERENCES top500_list(list_id),
  FOREIGN KEY (system_id) REFERENCES supercomputer(system_id),
  FOREIGN KEY (site_id) REFERENCES site(site_id)
);
```

## ETL

The same statements are in `db/02_etl.sql`. MySQL runs both files automatically on the first start.

```sql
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
```
