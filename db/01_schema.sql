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
