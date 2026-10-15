-- Add hierarchy metadata and preserve existing device_groups data
SET @schema_name = DATABASE();

SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'device_groups' AND column_name = 'parent_id'),
  'SELECT 1',
  'ALTER TABLE device_groups ADD COLUMN parent_id INT NULL AFTER description'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'device_groups' AND column_name = 'icon'),
  'SELECT 1',
  "ALTER TABLE device_groups ADD COLUMN icon VARCHAR(50) NOT NULL DEFAULT 'bi-house' AFTER color"
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'device_groups' AND column_name = 'sort_order'),
  'SELECT 1',
  'ALTER TABLE device_groups ADD COLUMN sort_order INT NOT NULL DEFAULT 0 AFTER parent_id'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'device_groups' AND column_name = 'is_active'),
  'SELECT 1',
  'ALTER TABLE device_groups ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER sort_order'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'device_groups' AND index_name = 'idx_device_groups_parent_id'),
  'SELECT 1',
  'ALTER TABLE device_groups ADD INDEX idx_device_groups_parent_id (parent_id)'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'device_groups' AND index_name = 'idx_device_groups_is_active'),
  'SELECT 1',
  'ALTER TABLE device_groups ADD INDEX idx_device_groups_is_active (is_active)'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(
  EXISTS (SELECT 1 FROM information_schema.referential_constraints WHERE constraint_schema = @schema_name AND table_name = 'device_groups' AND constraint_name = 'fk_device_group_parent'),
  'SELECT 1',
  'ALTER TABLE device_groups ADD CONSTRAINT fk_device_group_parent FOREIGN KEY (parent_id) REFERENCES device_groups(id) ON DELETE SET NULL'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Default hierarchy for a typical smart home
INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Nhà', 'Nhóm gốc của toàn bộ thiết bị trong ngôi nhà', NULL, 1, '#005B71', 'bi-house'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Nhà');

SET @home_id = (SELECT id FROM device_groups WHERE name = 'Nhà' LIMIT 1);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Tầng 1', 'Các khu vực và thiết bị thuộc tầng 1', @home_id, 1, '#2E8B57', 'bi-layers'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Tầng 1' AND parent_id = @home_id);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Tầng 2', 'Các khu vực và thiết bị thuộc tầng 2', @home_id, 2, '#2E8B57', 'bi-layers'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Tầng 2' AND parent_id = @home_id);

SET @floor1_id = (SELECT id FROM device_groups WHERE name = 'Tầng 1' AND parent_id = @home_id LIMIT 1);
SET @floor2_id = (SELECT id FROM device_groups WHERE name = 'Tầng 2' AND parent_id = @home_id LIMIT 1);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Phòng khách', 'Thiết bị tại phòng sinh hoạt chung', @floor1_id, 1, '#D97706', 'bi-tv'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Phòng khách' AND parent_id = @floor1_id);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Nhà bếp', 'Thiết bị tại khu vực nấu ăn', @floor1_id, 2, '#DC2626', 'bi-fire'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Nhà bếp' AND parent_id = @floor1_id);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Nhà ăn', 'Thiết bị tại khu vực ăn uống', @floor1_id, 3, '#EA580C', 'bi-cup-hot'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Nhà ăn' AND parent_id = @floor1_id);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Kho', 'Thiết bị giám sát khu vực lưu trữ', @floor1_id, 4, '#64748B', 'bi-box-seam'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Kho' AND parent_id = @floor1_id);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Hành lang', 'Thiết bị tại lối đi và cầu thang', @floor1_id, 5, '#0891B2', 'bi-signpost-split'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Hành lang' AND parent_id = @floor1_id);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Vườn', 'Thiết bị ngoài trời, tưới tiêu và cổng', @home_id, 3, '#15803D', 'bi-tree'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Vườn' AND parent_id = @home_id);

INSERT INTO device_groups (name, description, parent_id, sort_order, color, icon)
SELECT 'Phòng ngủ', 'Thiết bị tại phòng ngủ', @floor2_id, 1, '#7C3AED', 'bi-moon-stars'
WHERE NOT EXISTS (SELECT 1 FROM device_groups WHERE name = 'Phòng ngủ' AND parent_id = @floor2_id);
