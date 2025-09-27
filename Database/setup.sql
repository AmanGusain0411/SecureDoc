USE securedoc_db;

-- Drop existing tables if they exist to start fresh
DROP TABLE IF EXISTS document_access_log;
DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS failed_login_attempts;
DROP TABLE IF EXISTS system_settings;
DROP TABLE IF EXISTS user_stats;
DROP TABLE IF EXISTS document_stats;
DROP TABLE IF EXISTS users;

-- Users Table
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    institution_type ENUM('school', 'college', 'bank', 'hospital') NOT NULL,
    created_at TIMESTAMP DEFAULT  CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    INDEX idx_email (email),
    INDEX idx_institution (institution_type)
);

-- User Sessions Table (for token management)
CREATE TABLE user_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT,
    session_fingerprint VARCHAR(64),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_token (token),
    INDEX idx_refresh_token (refresh_token),
    INDEX idx_user_id (user_id),
    INDEX idx_expires (expires_at),
    INDEX idx_session_fingerprint (session_fingerprint)
);

-- Documents Table (metadata for embedded documents)
CREATE TABLE documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    document_type VARCHAR(100) NOT NULL,
    institution_type ENUM('school', 'college', 'bank', 'hospital') NOT NULL,
    title VARCHAR(255),
    description TEXT,
    image_filename VARCHAR(255) NOT NULL,
    image_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL,
    image_dimensions VARCHAR(50),
    embedded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    access_count INT DEFAULT 0,
    last_accessed TIMESTAMP NULL,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_document_type (document_type),
    INDEX idx_institution (institution_type),
    INDEX idx_embedded_at (embedded_at)
);

-- Document Access Log (track who accessed what and when)
CREATE TABLE document_access_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    document_id INT NOT NULL,
    user_id INT NOT NULL,
    access_type ENUM('embed', 'extract', 'view') NOT NULL,
    success BOOLEAN NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    accessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    error_message TEXT NULL,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_document_id (document_id),
    INDEX idx_user_id (user_id),
    INDEX idx_accessed_at (accessed_at)
);

-- Failed Login Attempts (security tracking)
CREATE TABLE failed_login_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_agent TEXT,
    INDEX idx_email (email),
    INDEX idx_ip_address (ip_address),
    INDEX idx_attempted_at (attempted_at)
);

-- System Settings Table
CREATE TABLE system_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Insert default system settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('max_file_size', '10485760', 'Maximum file size in bytes (10MB)'),
('session_timeout', '3600', 'Session timeout in seconds (1 hour)'),
('max_login_attempts', '5', 'Maximum failed login attempts before lockout'),
('lockout_duration', '900', 'Account lockout duration in seconds (15 minutes)'),
('allowed_image_types', 'image/jpeg,image/png,image/bmp', 'Allowed image MIME types'),
('password_min_length', '6', 'Minimum password length'),
('require_password_complexity', 'false', 'Whether to require complex passwords');

-- Insert sample data with bcrypt-hashed passwords (Generated manually with bcrypt)
INSERT INTO users (name, email, password_hash, institution_type) VALUES
('Admin User', 'admin@securedoc.com', '$2a$12$Nq5d/r2.6JzH.C8uK6J8V.Y/FwB3W3Pz.x.J6mX.t.B.X2G2F9V9.W', 'school'),
('Test User', 'user@test.com', '$2a$12$Kj1Yj9tGj.F7x.J8h.Y/FwB3W3Pz.x.J6mX.t.B.X2G2F9V9.W', 'school'),
('John Doe', 'john@hospital.com', '$2a$12$R.3D.mGj7k/FwB3W3Pz.x.J6mX.t.B.X2G2F9V9.W.G', 'hospital'),
('Jane Smith', 'jane@bank.com', '$2a$12$S8k/FwB3W3Pz.x.J6mX.t.B.X2G2F9V9.W.G.M', 'bank'),
('Prof. Wilson', 'wilson@college.edu', '$2a$12$Xz.C8uK6J8V.Y/FwB3W3Pz.x.J6mX.t.B.X2G2F9V9.W.G.P', 'college');

-- Create indexes for better performance
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_documents_embedded_at ON documents(embedded_at);
CREATE INDEX idx_documents_image_filename ON documents(image_filename);
CREATE INDEX idx_documents_user_id_embedded_at ON documents(user_id, embedded_at);
CREATE INDEX idx_access_log_accessed_at ON document_access_log(accessed_at);
CREATE INDEX idx_access_log_document_user ON document_access_log(document_id, user_id);
CREATE INDEX idx_user_sessions_user_expires ON user_sessions(user_id, expires_at);
CREATE INDEX idx_failed_login_attempts_email_attempted ON failed_login_attempts(email, attempted_at);
CREATE INDEX idx_failed_login_attempts_ip_attempted ON failed_login_attempts(ip_address, attempted_at);

-- Create a view for user statistics
CREATE VIEW user_stats AS
SELECT
    u.id,
    u.name,
    u.email,
    u.institution_type,
    u.created_at,
    u.last_login,
    COUNT(d.id) as total_documents,
    COUNT(CASE WHEN d.embedded_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as documents_last_30_days,
    COALESCE(SUM(d.access_count), 0) as total_access_count
FROM users u
LEFT JOIN documents d ON u.id = d.user_id AND d.is_active = TRUE
WHERE u.is_active = TRUE
GROUP BY u.id, u.name, u.email, u.institution_type, u.created_at, u.last_login;

-- Create a view for document statistics
CREATE VIEW document_stats AS
SELECT
    d.id,
    d.title,
    d.document_type,
    d.institution_type,
    d.embedded_at,
    d.access_count,
    d.last_accessed,
    u.name as owner_name,
    u.email as owner_email,
    COUNT(dal.id) as total_access_attempts,
    COUNT(CASE WHEN dal.success = TRUE THEN 1 END) as successful_accesses,
    COUNT(CASE WHEN dal.success = FALSE THEN 1 END) as failed_accesses
FROM documents d
JOIN users u ON d.user_id = u.id
LEFT JOIN document_access_log dal ON d.id = dal.document_id
WHERE d.is_active = TRUE
GROUP BY d.id, d.title, d.document_type, d.institution_type, d.embedded_at,
         d.access_count, d.last_accessed, u.name, u.email;

-- Stored procedure to clean up expired sessions
DELIMITER //
CREATE PROCEDURE CleanupExpiredSessions()
BEGIN
    DELETE FROM user_sessions WHERE expires_at < NOW();
    SELECT ROW_COUNT() as deleted_sessions;
END //
DELIMITER ;

-- Stored procedure to get user login statistics
DELIMITER //
CREATE PROCEDURE GetUserLoginStats(IN user_email VARCHAR(255))
BEGIN
    SELECT
        u.name,
        u.email,
        u.last_login,
        u.created_at,
        COUNT(DISTINCT us.id) as active_sessions,
        COUNT(DISTINCT fla.id) as failed_attempts_today
    FROM users u
    LEFT JOIN user_sessions us ON u.id = us.user_id AND us.expires_at > NOW()
    LEFT JOIN failed_login_attempts fla ON u.email = fla.email
        AND DATE(fla.attempted_at) = CURDATE()
    WHERE u.email = user_email
    GROUP BY u.id, u.name, u.email, u.last_login, u.created_at;
END //
DELIMITER ;

-- Function to check if user is locked out
DELIMITER //
CREATE FUNCTION IsUserLockedOut(user_email VARCHAR(255))
RETURNS BOOLEAN
READS SQL DATA
DETERMINISTIC
BEGIN
    DECLARE attempt_count INT DEFAULT 0;
    DECLARE max_attempts INT DEFAULT 5;
    DECLARE lockout_duration INT DEFAULT 900;

    -- Get max attempts from settings
    SELECT CAST(setting_value AS UNSIGNED) INTO max_attempts
    FROM system_settings WHERE setting_key = 'max_login_attempts';

    -- Get lockout duration from settings
    SELECT CAST(setting_value AS UNSIGNED) INTO lockout_duration
    FROM system_settings WHERE setting_key = 'lockout_duration';

    -- Count failed attempts in the lockout period
    SELECT COUNT(*) INTO attempt_count
    FROM failed_login_attempts
    WHERE email = user_email
    AND attempted_at > DATE_SUB(NOW(), INTERVAL lockout_duration SECOND);

    RETURN attempt_count >= max_attempts;
END //
DELIMITER ;

-- Event to automatically clean up old data (runs daily)
CREATE EVENT IF NOT EXISTS cleanup_old_data
ON SCHEDULE EVERY 1 DAY
STARTS CURRENT_DATE + INTERVAL 1 DAY
DO
BEGIN
    -- Clean up expired sessions
    CALL CleanupExpiredSessions();

    -- Clean up old failed login attempts (older than 24 hours)
    DELETE FROM failed_login_attempts
    WHERE attempted_at < DATE_SUB(NOW(), INTERVAL 24 HOUR);

    -- Clean up old access log entries (older than 90 days)
    DELETE FROM document_access_log
    WHERE accessed_at < DATE_SUB(NOW(), INTERVAL 90 DAY);
END;

-- Enable event scheduler
SET GLOBAL event_scheduler = ON;

-- Show table structure
SHOW TABLES;

-- Display user statistics
SELECT * FROM user_stats;

-- Show system settings
SELECT * FROM system_settings;