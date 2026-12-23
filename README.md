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
6. Extra: the 20 most efficient systems (Rmax / Rpeak) in a list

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

## Assumptions about the data

- List numbers run backwards (60 is June 2018, 43 is November 2026), so lists are ordered by year and month.
- The header says TFlop/s, but the values are GFlop/s (the first system of June 2018 has Rpeak 187,659,268, which is 187.66 PFlop/s). The application divides by 1,000,000 and shows PFlop/s.
- "Korea, South" and "South Korea" are one country, and so are "Czech Republic" and "Czechia".
- Some systems and sites have a different description, manufacturer, segment, first year or name in different lists. The most recent value is kept.
- Lists before 2020 give the segment as a number. The names were found from systems that appear before and after the change.
