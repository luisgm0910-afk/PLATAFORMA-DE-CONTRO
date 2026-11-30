-- BD NEXUS SKU + CONSOLIDADO OPERATIVO
CREATE DATABASE IF NOT EXISTS nexus_sku CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE nexus_sku;
CREATE TABLE IF NOT EXISTS sku_reports (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 store VARCHAR(80) NOT NULL,
 report_date DATE NOT NULL,
 values_json JSON NOT NULL,
 units_json JSON NOT NULL DEFAULT ('{}'),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_store_date(store,report_date), INDEX idx_report_date(report_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS store_reports (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 store VARCHAR(80) NOT NULL,
 report_date DATE NOT NULL,
 data_json JSON NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_ops_store_date(store,report_date), INDEX idx_ops_date(report_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
