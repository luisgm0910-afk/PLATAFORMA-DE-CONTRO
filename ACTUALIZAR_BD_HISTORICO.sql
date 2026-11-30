-- ACTUALIZACION desde la version anterior de NEXUS SKU.
-- Ejecutar UNA SOLA VEZ en phpMyAdmin > nexus_sku > SQL.
USE nexus_sku;
-- La tabla anterior solo permitia un registro por tienda.
-- Se elimina esa restriccion para conservar multiples semanas/reportes.
ALTER TABLE sku_reports DROP INDEX store;
ALTER TABLE sku_reports ADD COLUMN report_date DATE NULL AFTER store;
UPDATE sku_reports SET report_date = DATE(created_at) WHERE report_date IS NULL;
ALTER TABLE sku_reports MODIFY report_date DATE NOT NULL;
ALTER TABLE sku_reports ADD INDEX idx_store_date(store,report_date);
ALTER TABLE sku_reports ADD INDEX idx_report_date(report_date);
