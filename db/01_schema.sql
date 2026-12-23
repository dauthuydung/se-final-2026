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
