-- ============================================
-- Database: system_monitoring
-- Hệ thống Giám sát IoT Device Monitoring
-- ============================================

CREATE DATABASE IF NOT EXISTS system_monitoring
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE system_monitoring;

-- ============================================
-- 1. Bảng Users - Quản lý người dùng
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) DEFAULT NULL,
  phone VARCHAR(20) DEFAULT NULL,
  department VARCHAR(100) DEFAULT NULL,
  avatar VARCHAR(255) DEFAULT NULL,
  role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_activity DATETIME DEFAULT NULL,
  last_login_at DATETIME DEFAULT NULL,
  last_login_ip VARCHAR(50) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role (role),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 2. Bảng Devices - Quản lý thiết bị IoT
-- ============================================
CREATE TABLE IF NOT EXISTS devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  location VARCHAR(150) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  is_online TINYINT(1) NOT NULL DEFAULT 0,
  last_status VARCHAR(20) NOT NULL DEFAULT 'offline',
  last_seen_at DATETIME DEFAULT NULL,
  battery_level INT DEFAULT NULL COMMENT 'Pin % (0-100)',
  power_status VARCHAR(20) DEFAULT NULL COMMENT 'AC, Battery, Solar, POE',
  firmware_version VARCHAR(50) DEFAULT NULL,
  ip_address VARCHAR(50) DEFAULT NULL,
  mac_address VARCHAR(20) DEFAULT NULL,
  device_type ENUM('sensor_node', 'actuator', 'hybrid', 'sensor', 'gateway', 'camera', 'utility') NOT NULL DEFAULT 'sensor_node',
  components JSON DEFAULT NULL COMMENT 'Danh sách các thành phần phần cứng: actuators, sensors, pwmChannels',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  auth_token VARCHAR(64) DEFAULT NULL COMMENT 'Token bắt buộc để xác thực thiết bị gửi MQTT (NULL = bản tin MQTT bị từ chối)',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_device_code (device_code),
  INDEX idx_is_online (is_online),
  INDEX idx_device_type (device_type),
  INDEX idx_last_seen_at (last_seen_at),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 3. Bảng SensorData - Lưu trữ dữ liệu cảm biến
-- ============================================
CREATE TABLE IF NOT EXISTS sensor_data (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  data_type VARCHAR(50) NOT NULL COMMENT 'temperature, humidity, smoke, gas, light, pressure, etc.',
  data_value DECIMAL(10,2) NOT NULL,
  unit VARCHAR(20) DEFAULT NULL COMMENT '°C, %, ppm, hPa, lux, etc.',
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sensor_data_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  INDEX idx_sensor_device_time (device_id, received_at),
  INDEX idx_device_data_type (device_id, data_type),
  INDEX idx_data_type (data_type),
  INDEX idx_received_at (received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 4. Bảng DeviceCommands - Lệnh điều khiển thiết bị
-- ============================================
CREATE TABLE IF NOT EXISTS device_commands (
  id INT AUTO_INCREMENT PRIMARY KEY,
  command_id VARCHAR(64) NOT NULL UNIQUE,
  device_id INT NOT NULL,
  action VARCHAR(100) NOT NULL,
  payload JSON,
  status ENUM('pending', 'sent', 'acked', 'failed', 'timeout') NOT NULL DEFAULT 'pending',
  ack_topic VARCHAR(255) DEFAULT NULL,
  response_payload JSON DEFAULT NULL,
  error_message VARCHAR(255) DEFAULT NULL,
  expires_at DATETIME DEFAULT NULL,
  sent_at DATETIME DEFAULT NULL,
  acked_at DATETIME DEFAULT NULL,
  failed_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_device_commands_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  INDEX idx_device_id (device_id),
  INDEX idx_command_id (command_id),
  INDEX idx_status (status),
  INDEX idx_created_at (created_at),
  INDEX idx_status_expires (status, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 5. Bảng Rules - Luật tự động hóa
-- ============================================
CREATE TABLE IF NOT EXISTS rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT DEFAULT NULL,
  trigger_device_id INT NOT NULL,
  trigger_data_type VARCHAR(50) NOT NULL,
  condition_op ENUM('>', '<', '==', '>=', '<=') NOT NULL,
  threshold DECIMAL(10,2) NOT NULL,
  action_device_id INT NOT NULL,
  action_payload JSON NOT NULL COMMENT '{"action": "turn_on", "value": 100}',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  is_one_time TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Chỉ chạy một lần',
  execution_count INT DEFAULT 0 COMMENT 'Số lần đã thực thi',
  last_executed_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rule_trigger
    FOREIGN KEY (trigger_device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_rule_action
    FOREIGN KEY (action_device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  INDEX idx_is_active (is_active),
  INDEX idx_trigger_device (trigger_device_id),
  INDEX idx_last_executed (last_executed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 6. Bảng Schedules - Lịch trình định kỳ
-- ============================================
CREATE TABLE IF NOT EXISTS schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT DEFAULT NULL,
  cron_expression VARCHAR(50) NOT NULL COMMENT '0 22 * * * = 22:00 hàng ngày',
  action_device_id INT NOT NULL,
  action_payload JSON NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_schedule_action
    FOREIGN KEY (action_device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  INDEX idx_is_active (is_active),
  INDEX idx_action_device (action_device_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 7. Bảng Alerts - Cảnh báo sự cố
-- ============================================
CREATE TABLE IF NOT EXISTS alerts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  alert_type VARCHAR(50) NOT NULL DEFAULT 'fire' COMMENT 'fire, smoke, gas, temperature, humidity, etc.',
  severity ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'warning',
  message VARCHAR(255) NOT NULL,
  data_snapshot JSON DEFAULT NULL COMMENT 'Snapshot dữ liệu tại thời điểm cảnh báo',
  telegram_sent TINYINT(1) NOT NULL DEFAULT 0,
  email_sent TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('new', 'acknowledged', 'resolved') NOT NULL DEFAULT 'new',
  acknowledged_at DATETIME DEFAULT NULL,
  acknowledged_by INT DEFAULT NULL,
  acknowledged_note TEXT DEFAULT NULL,
  triggered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME DEFAULT NULL,
  resolved_by INT DEFAULT NULL,
  resolved_note TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alerts_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  INDEX idx_device_id (device_id),
  INDEX idx_severity (severity),
  INDEX idx_status (status),
  INDEX idx_triggered_at (triggered_at),
  INDEX idx_status_created (status, created_at),
  INDEX idx_device_triggered (device_id, triggered_at),
  INDEX idx_severity_status (severity, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 8. Bảng Settings - Cài đặt hệ thống
-- ============================================
CREATE TABLE IF NOT EXISTS settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_id INT DEFAULT NULL,
  setting_key VARCHAR(100) NOT NULL,
  setting_value TEXT NOT NULL,
  setting_type ENUM('string', 'number', 'boolean', 'json') NOT NULL DEFAULT 'string',
  description TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_settings_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_settings_device_key (device_id, setting_key),
  INDEX idx_device_id (device_id),
  INDEX idx_setting_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 9. Bảng EmailJobs - Hàng đợi gửi email
-- ============================================
CREATE TABLE IF NOT EXISTS email_jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  alert_id BIGINT NOT NULL,
  device_id INT NOT NULL,
  to_email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body LONGTEXT NOT NULL,
  status ENUM('pending', 'processing', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  retry_count INT NOT NULL DEFAULT 0,
  max_retries INT NOT NULL DEFAULT 5,
  next_attempt_at DATETIME DEFAULT NULL,
  last_error TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_email_jobs_alert
    FOREIGN KEY (alert_id) REFERENCES alerts(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_email_jobs_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  INDEX idx_status (status),
  INDEX idx_next_attempt_at (next_attempt_at),
  INDEX idx_alert_id (alert_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 10. Bảng AuditLogs - Ghi log thao tác
-- ============================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT DEFAULT NULL,
  action VARCHAR(100) NOT NULL COMMENT 'alert_acknowledged, alert_resolved, device_controlled, permission_changed',
  resource_type VARCHAR(50) NOT NULL COMMENT 'alert, device, user, rule, schedule',
  resource_id VARCHAR(50) NOT NULL,
  details JSON DEFAULT NULL,
  ip_address VARCHAR(50) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_logs_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  INDEX idx_user_id (user_id),
  INDEX idx_action (action),
  INDEX idx_created_at (created_at),
  INDEX idx_resource (resource_type, resource_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 11. Bảng UserDevicePermissions - Phân quyền
-- ============================================
CREATE TABLE IF NOT EXISTS user_device_permissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  device_id INT NOT NULL,
  permission ENUM('view', 'control') NOT NULL DEFAULT 'view'
    COMMENT 'view: xem, control: điều khiển',
  granted_by INT DEFAULT NULL,
  granted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_perm_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_perm_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_perm_granted_by
    FOREIGN KEY (granted_by) REFERENCES users(id)
    ON DELETE SET NULL,
  UNIQUE KEY uq_user_device_perm (user_id, device_id, permission),
  INDEX idx_user_id (user_id),
  INDEX idx_device_id (device_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 12. Bảng DeviceGroups - Quản lý nhóm thiết bị
-- ============================================
CREATE TABLE IF NOT EXISTS device_groups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT DEFAULT NULL,
  parent_id INT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  color VARCHAR(7) DEFAULT '#005B71' COMMENT 'Màu đại diện',
  icon VARCHAR(50) NOT NULL DEFAULT 'bi-house',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_device_group_parent FOREIGN KEY (parent_id) REFERENCES device_groups(id) ON DELETE SET NULL,
  INDEX idx_name (name),
  INDEX idx_parent_id (parent_id),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 13. Bảng liên kết Device - Group
-- ============================================
CREATE TABLE IF NOT EXISTS device_group_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  group_id INT NOT NULL,
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dgm_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_dgm_group
    FOREIGN KEY (group_id) REFERENCES device_groups(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_device_group (device_id, group_id),
  INDEX idx_device_id (device_id),
  INDEX idx_group_id (group_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 13b. Bảng RevokedDevices - Thiết bị đã bị xóa khỏi hệ thống
-- Dùng để chặn cơ chế zero-touch enrollment tự thêm lại thiết bị đã bị xóa.
-- ============================================
CREATE TABLE IF NOT EXISTS revoked_devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_code VARCHAR(50) NOT NULL,
  device_name VARCHAR(100) DEFAULT NULL,
  revoked_by INT DEFAULT NULL COMMENT 'ID người dùng đã xóa thiết bị',
  reason VARCHAR(255) DEFAULT NULL,
  revoked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_revoked_device_code (device_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 14. Bảng CommandTemplates - Mẫu lệnh điều khiển
-- ============================================
CREATE TABLE IF NOT EXISTS command_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT DEFAULT NULL,
  action VARCHAR(100) NOT NULL,
  payload JSON NOT NULL,
  device_type VARCHAR(50) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_device_type (device_type),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 15. Bảng NotificationSettings - Cài đặt thông báo chi tiết
-- ============================================
CREATE TABLE IF NOT EXISTS notification_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  alert_new TINYINT(1) NOT NULL DEFAULT 1,
  alert_device_offline TINYINT(1) NOT NULL DEFAULT 1,
  alert_device_online TINYINT(1) NOT NULL DEFAULT 0,
  email_enabled TINYINT(1) NOT NULL DEFAULT 0,
  email_address VARCHAR(255) DEFAULT NULL,
  email_frequency ENUM('immediate', 'hourly', 'daily') DEFAULT 'immediate',
  telegram_enabled TINYINT(1) NOT NULL DEFAULT 0,
  telegram_token VARCHAR(255) DEFAULT NULL,
  telegram_chat_id VARCHAR(100) DEFAULT NULL,
  quiet_hours_enabled TINYINT(1) NOT NULL DEFAULT 0,
  quiet_hours_start TIME DEFAULT '22:00:00',
  quiet_hours_end TIME DEFAULT '07:00:00',
  quiet_days VARCHAR(100) DEFAULT 'mon,tue,wed,thu,fri',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_settings_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_user_id (user_id),
  INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 16. Bảng AlertThresholds - Ngưỡng cảnh báo theo thiết bị
-- ============================================
CREATE TABLE IF NOT EXISTS alert_thresholds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  data_type VARCHAR(50) NOT NULL COMMENT 'temperature, humidity, smoke, gas, etc.',
  condition_op VARCHAR(10) NOT NULL COMMENT '>, <, ==, >=, <=',
  threshold_value DECIMAL(12,4) NOT NULL COMMENT 'Giá trị ngưỡng',
  severity VARCHAR(20) NOT NULL DEFAULT 'warning' COMMENT 'info, warning, critical',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_alert_thresholds_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_alert_thresholds_device (device_id),
  INDEX idx_alert_thresholds_data_type (data_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 17. Bảng ControlMethods - Phương thức điều khiển thiết bị
-- ============================================
CREATE TABLE IF NOT EXISTS control_methods (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  control_type VARCHAR(50) NOT NULL COMMENT 'Loại điều khiển: relay, pwm, servo, etc.',
  actuator_count INT NOT NULL DEFAULT 0 COMMENT 'Số lượng cơ cấu chấp hành',
  pwm_channel_count INT NOT NULL DEFAULT 0 COMMENT 'Số kênh PWM',
  configuration JSON DEFAULT NULL COMMENT 'Cấu hình chi tiết các kênh điều khiển',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_control_methods_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_control_methods_device (device_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TRIGGERS (MySQL Compatible)
-- ============================================

DELIMITER //

-- Xóa trigger cũ nếu tồn tại (tránh lỗi khi chạy lại script)
DROP TRIGGER IF EXISTS trg_update_device_on_sensor_data//

-- Trigger: Cập nhật trạng thái thiết bị khi có dữ liệu cảm biến mới
CREATE TRIGGER trg_update_device_on_sensor_data
AFTER INSERT ON sensor_data
FOR EACH ROW
BEGIN
  UPDATE devices
  SET last_seen_at = NEW.received_at,
      is_online = 1,
      last_status = 'online'
  WHERE id = NEW.device_id;
END//

DELIMITER ;

-- ============================================
-- SEED DỮ LIỆU: Mẫu lệnh điều khiển (command_templates)
-- ============================================
-- Thư viện mẫu lệnh dùng lại cho Rules/Schedules (chọn mẫu -> tự điền action + payload).
-- Chỉ chèn khi bảng đang trống để tránh nhân bản khi chạy lại schema.sql.
INSERT INTO command_templates (name, description, action, payload, device_type, is_active)
SELECT t.name, t.description, t.action, t.payload, t.device_type, t.is_active
FROM (
  SELECT 'Bật đèn' AS name, 'Bật kênh đầu ra của đèn' AS description, 'setOutput' AS action, '{"channel":1,"state":"ON"}' AS payload, 'light' AS device_type, 1 AS is_active
  UNION ALL SELECT 'Tắt đèn', 'Tắt kênh đầu ra của đèn', 'setOutput', '{"channel":1,"state":"OFF"}', 'light', 1
  UNION ALL SELECT 'Đèn sáng 50%', 'Điều chỉnh độ sáng đèn ở mức 50%', 'setPWM', '{"channel":1,"value":50}', 'light', 1
  UNION ALL SELECT 'Đèn màu trắng', 'Đổi màu đèn sang trắng', 'setColor', '{"color":"#ffffff"}', 'light', 1
  UNION ALL SELECT 'Đèn chế độ tự động', 'Chuyển đèn sang chế độ tự động', 'setMode', '{"mode":"auto"}', 'light', 1
  UNION ALL SELECT 'Bật quạt', 'Bật kênh đầu ra của quạt', 'setOutput', '{"channel":1,"state":"ON"}', 'fan', 1
  UNION ALL SELECT 'Tắt quạt', 'Tắt kênh đầu ra của quạt', 'setOutput', '{"channel":1,"state":"OFF"}', 'fan', 1
  UNION ALL SELECT 'Quạt tốc độ 70%', 'Đặt tốc độ quạt ở mức 70%', 'setPWM', '{"channel":1,"value":70}', 'fan', 1
  UNION ALL SELECT 'Quạt bật xoay', 'Bật chế độ xoay của quạt', 'setOscillate', '{"enabled":true}', 'fan', 1
  UNION ALL SELECT 'Quạt hẹn giờ 30 phút', 'Hẹn giờ tắt quạt sau 30 phút', 'setTimer', '{"minutes":30}', 'fan', 1
  UNION ALL SELECT 'Bật ổ cắm', 'Bật kênh đầu ra của ổ cắm', 'setOutput', '{"channel":1,"state":"ON"}', 'socket', 1
  UNION ALL SELECT 'Tắt ổ cắm', 'Tắt kênh đầu ra của ổ cắm', 'setOutput', '{"channel":1,"state":"OFF"}', 'socket', 1
  UNION ALL SELECT 'Bật máy bơm', 'Bật kênh đầu ra của máy bơm', 'setOutput', '{"channel":1,"state":"ON"}', 'pump', 1
  UNION ALL SELECT 'Máy bơm tốc độ 50%', 'Đặt tốc độ máy bơm ở mức 50%', 'setPWM', '{"channel":1,"value":50}', 'pump', 1
  UNION ALL SELECT 'Mở rèm', 'Mở rèm hoàn toàn', 'open', '{}', 'blind', 1
  UNION ALL SELECT 'Đóng rèm', 'Đóng rèm hoàn toàn', 'close', '{}', 'blind', 1
  UNION ALL SELECT 'Rèm mở 50%', 'Đặt vị trí rèm ở mức 50%', 'setPosition', '{"position":50}', 'blind', 1
  UNION ALL SELECT 'Mở cổng', 'Mở cổng', 'open', '{}', 'gate', 1
  UNION ALL SELECT 'Đóng cổng', 'Đóng cổng', 'close', '{}', 'gate', 1
  UNION ALL SELECT 'Khóa cửa', 'Khóa cửa', 'lock', '{}', 'lock', 1
  UNION ALL SELECT 'Mở khóa cửa', 'Mở khóa cửa', 'unlock', '{}', 'lock', 1
  UNION ALL SELECT 'Đặt nhiệt độ 26 độ C', 'Đặt nhiệt độ mục tiêu 26°C', 'setTemperature', '{"temperature":26}', 'thermostat', 1
  UNION ALL SELECT 'Đặt độ ẩm 60%', 'Đặt độ ẩm mục tiêu 60%', 'setHumidity', '{"humidity":60}', 'dehumidifier', 1
  UNION ALL SELECT 'Kiểm tra còi', 'Phát thử còi/loa để kiểm tra', 'test', '{}', 'sound', 1
  UNION ALL SELECT 'Gửi lệnh hồng ngoại', 'Gửi mã lệnh hồng ngoại tùy chỉnh', 'sendIR', '{"command":""}', 'ir', 1
) AS t
WHERE NOT EXISTS (SELECT 1 FROM (SELECT 1 FROM command_templates LIMIT 1) AS existing);

-- ============================================
-- GHI CHÚ SỬ DỤNG
-- ============================================
--
-- 1. Tạo database và tables:
--    mysql -u root -p < database/schema.sql
--
-- 2. Tạo tài khoản admin (không có seed tự động):
--    - Đăng ký tài khoản qua giao diện/API POST /api/auth/register
--    - Rồi nâng quyền:  UPDATE users SET role='admin' WHERE email='...';
--
-- 3. Nếu database đã tồn tại (nâng cấp, không tạo lại), chạy migration:
--    ALTER TABLE devices ADD COLUMN auth_token VARCHAR(64) DEFAULT NULL
--      COMMENT 'Token bắt buộc để xác thực thiết bị gửi MQTT';
--    CREATE INDEX idx_status_expires ON device_commands (status, expires_at);
--    CREATE TABLE IF NOT EXISTS revoked_devices (
--      id INT AUTO_INCREMENT PRIMARY KEY,
--      device_code VARCHAR(50) NOT NULL,
--      device_name VARCHAR(100) DEFAULT NULL,
--      revoked_by INT DEFAULT NULL,
--      reason VARCHAR(255) DEFAULT NULL,
--      revoked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--      UNIQUE KEY uq_revoked_device_code (device_code)
--    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
--    (Lưu ý: sequelize.sync() khi khởi động server cũng tự tạo bảng revoked_devices nếu chưa có.)
--
-- 4. Kiểm tra tables đã tạo:
--    USE system_monitoring;
--    SHOW TABLES;
--
-- ============================================
