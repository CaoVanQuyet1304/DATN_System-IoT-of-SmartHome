ALTER TABLE notification_settings
  MODIFY COLUMN quiet_days VARCHAR(100) DEFAULT 'mon,tue,wed,thu,fri';
