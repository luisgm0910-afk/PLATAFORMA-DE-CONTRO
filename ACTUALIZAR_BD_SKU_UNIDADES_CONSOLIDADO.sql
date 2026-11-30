-- ACTUALIZACIÓN COMPATIBLE DE BD: ejecutar UNA SOLA VEZ en phpMyAdmin > SQL.
-- No elimina los reportes históricos. Agrega las columnas que falten y permite múltiples reportes por tienda.
USE nexus_sku;

SET @db := DATABASE();

-- Agregar report_date solo si no existe.
SET @has_report_date := (
 SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
 WHERE TABLE_SCHEMA=@db AND TABLE_NAME='sku_reports' AND COLUMN_NAME='report_date'
);
SET @sql := IF(@has_report_date=0,
 'ALTER TABLE sku_reports ADD COLUMN report_date DATE NULL AFTER store',
 'SELECT ''report_date ya existe'' AS mensaje');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Recuperar fecha de created_at en registros anteriores.
SET @has_created_at := (
 SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
 WHERE TABLE_SCHEMA=@db AND TABLE_NAME='sku_reports' AND COLUMN_NAME='created_at'
);
SET @sql := IF(@has_created_at>0,
 'UPDATE sku_reports SET report_date=DATE(created_at) WHERE report_date IS NULL',
 'UPDATE sku_reports SET report_date=CURDATE() WHERE report_date IS NULL');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

ALTER TABLE sku_reports MODIFY report_date DATE NOT NULL;

-- Agregar units_json si no existe; los reportes antiguos quedan con unidades en cero.
SET @has_units := (
 SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
 WHERE TABLE_SCHEMA=@db AND TABLE_NAME='sku_reports' AND COLUMN_NAME='units_json'
);
SET @sql := IF(@has_units=0,
 'ALTER TABLE sku_reports ADD COLUMN units_json JSON NULL AFTER values_json',
 'SELECT ''units_json ya existe'' AS mensaje');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE sku_reports SET units_json='{}' WHERE units_json IS NULL;
ALTER TABLE sku_reports MODIFY units_json JSON NOT NULL;

-- Quitar UNIQUE(store), si existe, porque ahora cada tienda debe poder guardar muchos reportes.
SET @unique_store_idx := (
 SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
 WHERE TABLE_SCHEMA=@db AND TABLE_NAME='sku_reports'
   AND NON_UNIQUE=0 AND COLUMN_NAME='store' AND INDEX_NAME<>'PRIMARY'
 GROUP BY INDEX_NAME
 HAVING COUNT(*)=1
 LIMIT 1
);
SET @sql := IF(@unique_store_idx IS NOT NULL,
 CONCAT('ALTER TABLE sku_reports DROP INDEX `', REPLACE(@unique_store_idx,'`','``'), '`'),
 'SELECT ''No hay índice UNIQUE(store) que retirar'' AS mensaje');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Índices de consulta.
SET @has_idx := (
 SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
 WHERE TABLE_SCHEMA=@db AND TABLE_NAME='sku_reports' AND INDEX_NAME='idx_store_date'
);
SET @sql := IF(@has_idx=0,
 'CREATE INDEX idx_store_date ON sku_reports(store,report_date)',
 'SELECT ''idx_store_date ya existe'' AS mensaje');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_idx2 := (
 SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
 WHERE TABLE_SCHEMA=@db AND TABLE_NAME='sku_reports' AND INDEX_NAME='idx_report_date'
);
SET @sql := IF(@has_idx2=0,
 'CREATE INDEX idx_report_date ON sku_reports(report_date)',
 'SELECT ''idx_report_date ya existe'' AS mensaje');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Crear tabla del módulo operativo, si todavía no existe.
CREATE TABLE IF NOT EXISTS store_reports (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 store VARCHAR(80) NOT NULL,
 report_date DATE NOT NULL,
 data_json JSON NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_ops_store_date(store,report_date),
 INDEX idx_ops_date(report_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SELECT 'Actualización completada. Tus reportes anteriores fueron conservados.' AS resultado;
