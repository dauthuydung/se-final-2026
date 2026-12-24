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
    TOP500_LIST ||--|{ SITE_HISTORY : "describes sites in"
    SITE ||--|{ SITE_HISTORY : "is described in"
    SITE_HISTORY ||--|{ LIST_ENTRY : hosts
    TOP500_LIST ||--|{ LIST_ENTRY : includes
    SUPERCOMPUTER ||--|{ LIST_ENTRY : "appears in"
    MANUFACTURER ||--|{ LIST_ENTRY : builds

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
        int country_id FK
    }
    SITE_HISTORY {
        int list_id PK, FK
        int site_id PK, FK
        varchar name
        varchar segment
    }
    MANUFACTURER {
        int manufacturer_id PK
        varchar name UK
    }
    SUPERCOMPUTER {
        int system_id PK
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
        varchar computer
        int manufacturer_id FK
        smallint year_appear
        decimal rmax
        decimal rpeak
        int total_cores
        int site_id FK
    }
```

## Normalization

| Table | Candidate keys | Non-prime attributes |
| --- | --- | --- |
| `region` | region_id; name | none |
| `continent` | continent_id; name | none |
| `manufacturer` | manufacturer_id; name | none |
| `country` | country_id; name | region_id, continent_id |
| `site` | site_id | country_id |
| `supercomputer` | system_id | none |
| `top500_list` | list_id; (year, month) | none |
| `site_history` | (list_id, site_id) | name, segment |
| `list_entry` | (list_id, system_id); (list_id, list_rank) | computer, manufacturer_id, year_appear, rmax, rpeak, total_cores, site_id |

- **1NF (First Normal Form):** Each cell contains a single atomic value, there are no repeating groups, and every table has a primary key.

- **2NF (Second Normal Form):** Every table satisfies 1NF, and every non-prime attribute is fully functionally dependent on every candidate key, rather than on only part of a composite candidate key. In `list_entry`, the non-prime attributes depend on the combination of list and system, or equivalently, list and rank. These attributes may change across lists for the same system and differ among systems within the same list. In `site_history`, the site name and segment depend on the combination of list and site because they may change between lists. Year and month depend only on `list_id`, so they are stored separately in `top500_list`. This eliminates partial dependencies.

- **3NF (Third Normal Form):** Every table satisfies 2NF. For every non-trivial functional dependency X -> A, X is a superkey or A is a prime attribute. The site name and segment are determined by (list_id, site_id), so they are stored in `site_history` rather than `list_entry`. The country of a site is represented by `country_id` in `site`, while the region and continent are represented by foreign keys in `country`. Manufacturer names are stored separately in `manufacturer`. Neither region nor continent determines the other: Europe and Northern America covers two continents, while Asia covers several regions. These design decisions eliminate transitive dependencies and reduce data redundancy.

- **No many-to-many relationships:** The many-to-many relationship between lists and supercomputers is resolved through `list_entry`, while the many-to-many relationship between lists and sites is resolved through `site_history`. Both associative tables use composite primary keys and foreign keys. All relationships in the physical database model are implemented as one-to-many relationships.

## Design decisions

- **Why Rpeak is stored in `list_entry`:** The same supercomputer can have different Rpeak values across different lists (113 systems have such variations). Rpeak depends on both the list and the system. Storing it in `supercomputer` would not preserve its historical values.

- **Why computer descriptions, manufacturers and first years are stored in `list_entry`:** These published attributes may vary between lists. In the source data, 146 systems have more than one manufacturer name, 72 have more than one computer description, and 13 have more than one reported first year. Storing these attributes per list preserves their published historical values.

- **Why `supercomputer` contains only a primary key:** The `system_id` uniquely identifies a supercomputer. Other published attributes, including its description, manufacturer, first year, performance, number of cores and site, may vary between lists. Therefore, these attributes are stored in `list_entry` rather than `supercomputer`.

- **Why `site_history` is necessary:** In the source data, 15 sites have different names across lists. Within each list, a site has one name and one segment. These attributes depend on the combination of `list_id` and `site_id`. Storing them in `site_history` preserves historical information and avoids repeating the same information for every supercomputer at the site.

- **Why `country` is separate from `site`:** Each site belongs to a country, while region and continent are attributes determined by the country. Storing these relationships separately reduces data redundancy and eliminates transitive dependencies.

- **Why the extra features were implemented:**
  - **Feature 6, Compare countries:** Allows users to compare the number of supercomputers and total Rpeak of two countries across different TOP500 lists.
  - **Feature 7, Rank history:** Allows users to track the ranking and performance of an individual supercomputer over time.
  - **Feature 8, Manufacturer share:** Shows each manufacturer's share of the total number of systems and total Rmax within a selected list.
  - **Feature 9, New and removed supercomputers:** Identifies systems that entered, returned to or left the TOP500 between two consecutive lists.
  - **Feature 10, Keyword search:** Enables users to find supercomputers using keywords that match their most recent computer description, manufacturer, site or country.

## Assumptions about the data

- List IDs run in reverse chronological order (60 represents June 2018, and 43 represents November 2026). Therefore, lists are ordered by year and month rather than by list ID.

- The column headers in `data.tsv` indicate TFlop/s, but the numerical values correspond to GFlop/s. This was identified by comparing the supplied data with the official TOP500 website. For the system ranked first in June 2018 (SystemID 179397), the [official TOP500 list](https://top500.org/lists/top500/2018/06/) reports an Rpeak of 187,659.27 TFlop/s, while `data.tsv` contains the value `187659268.0`. The numerical value in the file is approximately 1,000 times the value reported in TFlop/s, indicating that the supplied values are in GFlop/s. The database preserves the original numerical values, and the application divides Rmax and Rpeak by 1,000,000 to display them in PFlop/s. This can be verified using Feature 5 (Search by rank) by selecting the June 2018 list and setting both the minimum and maximum ranks to 1. The displayed Rpeak is 187.66 PFlop/s.

- "Korea, South" and "South Korea" are treated as the same country. Similarly, "Czech Republic" and "Czechia" are treated as the same country.

- The suffix "(UN SDG)" is removed from region names. In the source data, only the rows for Taiwan lack this suffix, so keeping it would split one region into two.

- Based on the supplied data, each site belongs to one country, and each country belongs to one region and one continent.

- Computer descriptions, manufacturer names, reported first years and site names are stored according to their published values in each list. Only leading and trailing spaces are removed, which occur in some computer descriptions and site names. Feature 3 uses the most recent record at the selected site. Features 7 and 10 use the most recent available record for summary information, while historical records are preserved.

- Lists before 2020 represent segments using numerical codes. The corresponding segment names were inferred by comparing systems appearing before and after the change.

- For the ordered average Rpeak results in Feature 1, lists are displayed from newest to oldest, and continents within each list are ordered by average Rpeak in descending order.

- Manufacturer names are not merged. Therefore, `HPE` and `Cray/HPE` are counted separately, as are `DELL EMC` and `Dell EMC`.

- In Feature 9, new and returning systems are identified based on their appearance history within the supplied dataset. A system leaving the TOP500 does not necessarily mean that it has stopped operating.

- All statistics refer to supercomputers appearing in the supplied TOP500 lists, rather than all supercomputers worldwide.

## Create the tables

The same statements are in `db/01_schema.sql`.

```sql
-- Use UTF-8 so that names with accents are stored correctly
SET NAMES utf8mb4;

-- Compare text exactly, so that 'DELL EMC' and 'Dell EMC' stay two different names
ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;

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

-- Sites: site_id is the SiteID given in the source data. Each site belongs to a single country throughout the supplied dataset.
CREATE TABLE site (
  site_id INT PRIMARY KEY,
  country_id INT NOT NULL,
  FOREIGN KEY (country_id) REFERENCES country(country_id)
);

-- Manufacturers (IBM, Fujitsu, ...)
CREATE TABLE manufacturer (
  manufacturer_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL UNIQUE
);

-- Supercomputers: system_id is the SystemID given in the data. The published facts about
-- a system can change between lists, so they are in list_entry.
CREATE TABLE supercomputer (
  system_id INT PRIMARY KEY
);

-- TOP500 editions: one row per published list
CREATE TABLE top500_list (
  list_id INT PRIMARY KEY,
  year SMALLINT NOT NULL,
  month TINYINT NOT NULL,
  UNIQUE (year, month)
);

-- Name and segment of a site as published in one list (some sites were renamed).
-- They depend on the list and the site, not on the supercomputer.
CREATE TABLE site_history (
  list_id INT NOT NULL,
  site_id INT NOT NULL,
  name VARCHAR(300) NOT NULL,
  segment VARCHAR(50) NOT NULL,
  PRIMARY KEY (list_id, site_id),
  FOREIGN KEY (list_id) REFERENCES top500_list(list_id),
  FOREIGN KEY (site_id) REFERENCES site(site_id)
);

-- Associative table: resolves the many-to-many between lists and supercomputers.
-- Every non-prime attribute is fully functionally dependent on each composite candidate key.
CREATE TABLE list_entry (
  list_id INT NOT NULL,
  system_id INT NOT NULL,
  list_rank SMALLINT NOT NULL,      -- RANK is a reserved word in MySQL 8
  computer VARCHAR(500) NOT NULL,
  manufacturer_id INT NOT NULL,
  year_appear SMALLINT NOT NULL,
  rmax DECIMAL(20,3) NOT NULL,
  rpeak DECIMAL(20,3) NOT NULL,
  total_cores INT NOT NULL,
  site_id INT NOT NULL,
  PRIMARY KEY (list_id, system_id),
  UNIQUE (list_id, list_rank),
  FOREIGN KEY (list_id) REFERENCES top500_list(list_id),
  FOREIGN KEY (system_id) REFERENCES supercomputer(system_id),
  FOREIGN KEY (manufacturer_id) REFERENCES manufacturer(manufacturer_id),
  FOREIGN KEY (list_id, site_id) REFERENCES site_history(list_id, site_id)
);
```

## ETL

The same statements are in `db/02_etl.sql`. The MySQL Docker container executes both SQL files automatically when initializing an empty database data directory.

```sql
-- Use UTF-8 so that names with accents are read correctly
SET NAMES utf8mb4;

-- EXTRACT 1: create a staging table to store source fields as text before further transformations (not part of the normalized ER model)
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

-- TRANSFORM 1: standardize alternative names for South Korea across lists
UPDATE staging SET country = 'South Korea' WHERE country = 'Korea, South';
-- TRANSFORM 1b: use one name for Czechia, which older lists call Czech Republic
UPDATE staging SET country = 'Czechia' WHERE country = 'Czech Republic';

-- TRANSFORM 2: remove the suffix '(UN SDG)', which is missing only in the rows for Taiwan
UPDATE staging SET region = REPLACE(region, ' (UN SDG)', '');

-- TRANSFORM 3: lists before 2020 store the segment as a code; replace it with the name.
-- The segment names were inferred by comparing systems appearing before and after the change.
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

-- LOAD site: one row per SiteID; the country name is replaced by its key
INSERT INTO site (site_id, country_id)
SELECT DISTINCT CAST(s.site_id AS UNSIGNED), c.country_id
FROM staging s
JOIN country c ON c.name = s.country;

-- LOAD site_history: one row per site per list, with the name and segment of that list
INSERT INTO site_history (list_id, site_id, name, segment)
SELECT DISTINCT CAST(list_no AS UNSIGNED), CAST(site_id AS UNSIGNED), site, segment
FROM staging;

-- LOAD supercomputer: one row per SystemID
INSERT INTO supercomputer (system_id)
SELECT DISTINCT CAST(system_id AS UNSIGNED) FROM staging;

-- LOAD list_entry: one row per system per list, preserving its published historical attributes; text converted to
-- numbers and the manufacturer name replaced by its key
INSERT INTO list_entry (list_id, system_id, list_rank, computer, manufacturer_id,
                        year_appear, rmax, rpeak, total_cores, site_id)
SELECT CAST(s.list_no AS UNSIGNED), CAST(s.system_id AS UNSIGNED), CAST(s.list_rank AS UNSIGNED),
       s.computer, m.manufacturer_id, CAST(s.year_appear AS UNSIGNED),
       CAST(s.rmax AS DECIMAL(20,3)), CAST(s.rpeak AS DECIMAL(20,3)),
       CAST(s.total_cores AS UNSIGNED), CAST(s.site_id AS UNSIGNED)
FROM staging s
JOIN manufacturer m ON m.name = s.manufacturer;
```
