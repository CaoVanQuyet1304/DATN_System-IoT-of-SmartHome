-- ============================================
-- SCRIPT XÓA TẤT CẢ DỮ LIỆU - ĐỂ SEED LẠI
-- ============================================
-- Lưu ý: Chạy theo thứ tự để tránh lỗi khóa ngoại (FK)
-- Bảng con xóa trước, bảng cha xóa sau

USE system_monitoring;

-- Tắt kiểm tra khóa ngoại tạm thời
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================
-- 1. XÓA DỮ LIỆU BẢNG CON (Có FK đến bảng khác)
-- ============================================

-- 1.1 Bảng email_jobs (FK đến alerts, devices)
TRUNCATE TABLE email_jobs;

-- 1.2 Bảng audit_logs (FK đến users)
TRUNCATE TABLE audit_logs;

-- 1.3 Bảng user_device_permissions (FK đến users, devices)
TRUNCATE TABLE user_device_permissions;

-- 1.4 Bảng device_group_members (FK đến devices, device_groups)
TRUNCATE TABLE device_group_members;

-- 1.5 Bảng sensor_data (FK đến devices)
TRUNCATE TABLE sensor_data;

-- 1.6 Bảng settings (FK đến devices - nullable)
TRUNCATE TABLE settings;

-- 1.7 Bảng rules (FK đến devices)
TRUNCATE TABLE rules;

-- 1.8 Bảng schedules (FK đến devices)
TRUNCATE TABLE schedules;

-- 1.9 Bảng alerts (FK đến devices, users)
TRUNCATE TABLE alerts;

-- ============================================
-- 2. XÓA DỮ LIỆU BẢNG CHA (Không có FK hoặc được tham chiếu)
-- ============================================

-- 2.1 Bảng notification_settings (FK đến users)
TRUNCATE TABLE notification_settings;

-- 2.2 Bảng command_templates (Không có FK)
TRUNCATE TABLE command_templates;

-- 2.3 Bảng device_groups (Không có FK)
TRUNCATE TABLE device_groups;

-- 2.4 Bảng devices (Được tham chiếu bởi nhiều bảng)
TRUNCATE TABLE devices;

-- 2.5 Bảng users (Được tham chiếu bởi nhiều bảng)
TRUNCATE TABLE users;

-- Bật lại kiểm tra khóa ngoại
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================
-- HOÀN TẤT
-- ============================================
SELECT '✅ Đã xóa tất cả dữ liệu, sẵn sàng seed lại!' AS message;
