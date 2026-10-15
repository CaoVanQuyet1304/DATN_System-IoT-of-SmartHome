-- Run before deploying the application changes. Back up the database first.
START TRANSACTION;

UPDATE users
SET role = 'operator'
WHERE role = 'user';

-- Downgrade legacy configuration grants; operators may only view/control devices.
DELETE config_permission
FROM user_device_permissions AS config_permission
JOIN user_device_permissions AS control_permission
  ON control_permission.user_id = config_permission.user_id
  AND control_permission.device_id = config_permission.device_id
  AND control_permission.permission = 'control'
WHERE config_permission.permission = 'config';

UPDATE user_device_permissions
SET permission = 'control'
WHERE permission = 'config';

COMMIT;

ALTER TABLE users
  MODIFY role ENUM('admin', 'operator') NOT NULL DEFAULT 'operator';

ALTER TABLE user_device_permissions
  MODIFY permission ENUM('view', 'control') NOT NULL DEFAULT 'view'
  COMMENT 'view: xem, control: điều khiển';
