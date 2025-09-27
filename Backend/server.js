// server.js - Enhanced SecureDoc API Server with improved security and error handling
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Import custom modules
const SteganographyEngine = require('./utils/steganography');
const TokenManager = require('./utils/tokenManager');
const {
  ApiResponse,
  errorHandler,
  notFoundHandler,
  asyncHandler,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  SteganographyError,
  handleDatabaseError
} = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

// Validate environment variables
const requiredEnvVars = {
  JWT_SECRET: process.env.JWT_SECRET || 'your-dev-secret-key-change-in-production',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'your-dev-refresh-secret-key-change-in-production',
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD || '',
  DB_NAME: process.env.DB_NAME || 'securedoc_db'
};

if (process.env.NODE_ENV === 'production') {
  const missingVars = Object.entries(requiredEnvVars)
    .filter(([key, value]) => value.includes('your-dev') || value.includes('change-in-production'))
    .map(([key]) => key);
  
  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:', missingVars.join(', '));
    process.exit(1);
  }
}

// Initialize modules
const steganography = new SteganographyEngine();
const tokenManager = new TokenManager(requiredEnvVars.JWT_SECRET, requiredEnvVars.JWT_REFRESH_SECRET);

// Middleware
app.use(helmet({
  contentSecurityPolicy: false // Allow for development
}));

app.use(cors({
  origin: (origin, callback) => {
    // Allow common dev origins and requests without Origin (file://, curl, Postman)
    const allowed = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:8080',
      'http://localhost:5173',
      'http://127.0.0.1:5173'
    ];
    if (!origin || allowed.includes(origin)) {
      return callback(null, true);
    }
    // In development, be permissive to ease testing
    if (process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting - more lenient for development
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // increased limit for development
  message: { success: false, message: 'Too many requests from this IP' },
  skip: (req) => {
    return req.path === '/api/health' || req.path === '/api/debug/users';
  }
});
app.use('/api/', limiter);

// File upload configuration
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// Database connection with connection pooling
const dbConfig = {
  host: requiredEnvVars.DB_HOST,
  user: requiredEnvVars.DB_USER,
  password: requiredEnvVars.DB_PASSWORD,
  database: requiredEnvVars.DB_NAME,
  port: parseInt(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 0,
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true,
  charset: 'utf8mb4'
};

let pool;

async function initDatabase() {
  try {
    pool = mysql.createPool(dbConfig);

    // Test the connection
    const connection = await pool.getConnection();
    console.log('✅ Connected to MySQL database');
    console.log(`📊 Database: ${dbConfig.database}`);
    console.log(`🔗 Host: ${dbConfig.host}:${dbConfig.port}`);

    // Test if tables exist
    const [tables] = await connection.execute("SHOW TABLES LIKE 'users'");
    if (tables.length === 0) {
      console.log('⚠️  Warning: Users table not found. Please run the SQL setup script.');
    } else {
      console.log('✅ Users table found');
      
      // Check table structure
      const [columns] = await connection.execute("DESCRIBE users");
      console.log('📋 Users table columns:', columns.map(col => col.Field).join(', '));
    }

    connection.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('💡 Running in demo mode without database');
    console.error('📝 To use full features, set up MySQL and create .env file');
    console.log('🔧 Demo users available:');
    console.log('   - admin@securedoc.com (password: any 6+ chars)');
    console.log('   - user@test.com (password: any 6+ chars)');
    console.log('   - john@hospital.com (password: any 6+ chars)');
    console.log('   - jane@bank.com (password: any 6+ chars)');
    console.log('   - wilson@college.edu (password: any 6+ chars)');
    
    // Set pool to null to indicate demo mode
    pool = null;
  }
}

// Enhanced authentication middleware with token refresh support
const authenticateToken = asyncHandler(async (req, res, next) => {
  const token = tokenManager.extractTokenFromHeader(req.headers['authorization']);

  if (!token) {
    throw new AuthenticationError('Access token required');
  }

  try {
    const decoded = tokenManager.verifyAccessToken(token);
    
    // In demo mode (no database), skip session validation
    if (!pool) {
      console.log('🔧 Demo mode authentication');
      req.user = decoded;
      next();
      return;
    }
    
    // Check if session is still valid
    const [sessions] = await pool.execute(
      'SELECT * FROM user_sessions WHERE token = ? AND expires_at > NOW()',
      [token]
    );

    if (sessions.length === 0) {
      throw new AuthenticationError('Session expired or invalid');
    }

    // Add session fingerprint for additional security
    const fingerprint = tokenManager.createSessionFingerprint(req);
    const storedFingerprint = sessions[0].session_fingerprint;
    
    if (storedFingerprint && storedFingerprint !== fingerprint) {
      throw new AuthenticationError('Session fingerprint mismatch');
    }

    req.user = decoded;
    req.session = sessions[0];
    next();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }
    throw new AuthenticationError('Invalid token');
  }
});

// =================== AUTH ROUTES ===================

// Register new user
app.post('/api/auth/register', asyncHandler(async (req, res) => {
  let connection;
  
  try {
    connection = await pool.getConnection();
    const { name, email, password, institution_type } = req.body;

    console.log('📝 Registration attempt:', { 
      name, 
      email, 
      institution_type,
      passwordLength: password ? password.length : 'undefined'
    });

    // Validation
    if (!name || !email || !password || !institution_type) {
      throw new ValidationError('All fields are required');
    }

    // Trim whitespace
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (password.length < 6) {
      throw new ValidationError('Password must be at least 6 characters long');
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      throw new ValidationError('Please enter a valid email address');
    }

    // Validate institution type
    const validInstitutions = ['school', 'college', 'bank', 'hospital'];
    if (!validInstitutions.includes(institution_type)) {
      throw new ValidationError('Invalid institution type');
    }

    // Check if user already exists
    const [existingUsers] = await connection.execute(
      'SELECT id FROM users WHERE email = ?',
      [trimmedEmail]
    );

    if (existingUsers.length > 0) {
      throw new ConflictError('User with this email already exists');
    }

    // Hash the password with salt rounds = 12
    console.log('🔒 Hashing password...');
    const passwordHash = await bcrypt.hash(password, 12);
    console.log('🔑 Password hashed successfully, hash length:', passwordHash.length);

    // Insert new user
    const [result] = await connection.execute(
      'INSERT INTO users (name, email, password_hash, institution_type, is_active, created_at) VALUES (?, ?, ?, ?, TRUE, NOW())',
      [trimmedName, trimmedEmail, passwordHash, institution_type]
    );

    console.log('✅ User created with ID:', result.insertId);

    const response = ApiResponse.created('User registered successfully', {
      userId: result.insertId,
      email: trimmedEmail
    });
    
    res.status(201).json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  } finally {
    if (connection) connection.release();
  }
}));

// Login user
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  let connection;
  
  try {
    const { email, password } = req.body;

    console.log('🔑 Login attempt for:', email);

    if (!email || !password) {
      throw new ValidationError('Email and password are required');
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Check if we're in demo mode (no database connection)
    if (!pool) {
      console.log('🔧 Demo mode login attempt');
      return handleDemoLogin(trimmedEmail, password, res);
    }

    connection = await pool.getConnection();

    // Get user with detailed logging
    const [users] = await connection.execute(
      'SELECT id, name, email, password_hash, institution_type, is_active FROM users WHERE email = ?',
      [trimmedEmail]
    );

    console.log('👤 Database query result:', users.length, 'users found');

    if (users.length === 0) {
      console.log('❌ User not found for email:', trimmedEmail);
      
      // Log failed attempt
      try {
        await connection.execute(
          'INSERT INTO failed_login_attempts (email, ip_address, user_agent) VALUES (?, ?, ?)',
          [trimmedEmail, req.ip, req.get('User-Agent') || 'Unknown']
        );
      } catch (logError) {
        console.log('⚠️  Failed to log failed attempt:', logError.message);
      }

      throw new AuthenticationError('Invalid email or password');
    }

    const user = users[0];
    console.log('🔍 User found:', user.name, 'Active:', user.is_active);

    if (!user.is_active) {
      console.log('❌ User account is inactive');
      throw new AuthenticationError('Account is disabled');
    }

    // Verify password
    console.log('🔐 Comparing password...');
    let passwordValid = false;
    
    try {
      passwordValid = await bcrypt.compare(password, user.password_hash);
      console.log('🔐 Password comparison result:', passwordValid);
    } catch (compareError) {
      console.error('💥 bcrypt.compare error:', compareError);
      throw new Error('Authentication error');
    }

    if (!passwordValid) {
      console.log('❌ Password verification failed');
      
      // Log failed attempt
      try {
        await connection.execute(
          'INSERT INTO failed_login_attempts (email, ip_address, user_agent) VALUES (?, ?, ?)',
          [trimmedEmail, req.ip, req.get('User-Agent') || 'Unknown']
        );
      } catch (logError) {
        console.log('⚠️  Failed to log failed attempt:', logError.message);
      }

      throw new AuthenticationError('Invalid email or password');
    }

    // Update last login
    try {
      await connection.execute(
        'UPDATE users SET last_login = NOW() WHERE id = ?',
        [user.id]
      );
    } catch (updateError) {
      console.log('⚠️  Failed to update last login:', updateError.message);
    }

    // Create token payload
    const tokenPayload = {
      userId: user.id,
      email: user.email,
      institutionType: user.institution_type
    };

    // Generate token pair
    const tokens = tokenManager.generateTokenPair(tokenPayload);
    const sessionFingerprint = tokenManager.createSessionFingerprint(req);

    // Store session
    try {
      await connection.execute(
        'INSERT INTO user_sessions (user_id, token, refresh_token, expires_at, ip_address, user_agent, session_fingerprint, created_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE), ?, ?, ?, NOW())',
        [user.id, tokens.accessToken, tokens.refreshToken, req.ip, req.get('User-Agent') || 'Unknown', sessionFingerprint]
      );
    } catch (sessionError) {
      console.log('⚠️  Session storage failed (non-critical):', sessionError.message);
    }

    console.log('✅ Login successful for:', user.name);

    const response = ApiResponse.success('Login successful', {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        institution: user.institution_type
      }
    });
    
    res.json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  } finally {
    if (connection) connection.release();
  }
}));

// Demo authentication handler
function handleDemoLogin(email, password, res) {
  const demoUsers = {
    'admin@securedoc.com': { id: 1, name: 'Admin User', institution: 'school' },
    'user@test.com': { id: 2, name: 'Test User', institution: 'school' },
    'john@hospital.com': { id: 3, name: 'John Doe', institution: 'hospital' },
    'jane@bank.com': { id: 4, name: 'Jane Smith', institution: 'bank' },
    'wilson@college.edu': { id: 5, name: 'Prof. Wilson', institution: 'college' }
  };

  if (demoUsers[email] && password.length >= 6) {
    console.log('✅ Demo login successful for:', email);
    
    const user = demoUsers[email];
    const tokenPayload = {
      userId: user.id,
      email: email,
      institutionType: user.institution
    };

    const tokens = tokenManager.generateTokenPair(tokenPayload);

    const response = ApiResponse.success('Login successful (Demo Mode)', {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: email,
        institution: user.institution
      }
    });
    
    return res.json(response);
  }

  throw new AuthenticationError('Invalid email or password');
}

// Refresh token
app.post('/api/auth/refresh', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new ValidationError('Refresh token is required');
  }

  try {
    const decoded = tokenManager.verifyRefreshToken(refreshToken);
    
    // Check if refresh token exists in database
    const [sessions] = await pool.execute(
      'SELECT * FROM user_sessions WHERE refresh_token = ? AND expires_at > NOW()',
      [refreshToken]
    );

    if (sessions.length === 0) {
      throw new AuthenticationError('Invalid or expired refresh token');
    }

    // Get user information
    const [users] = await pool.execute(
      'SELECT id, name, email, institution_type, is_active FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (users.length === 0 || !users[0].is_active) {
      throw new AuthenticationError('User not found or inactive');
    }

    const user = users[0];
    const tokenPayload = {
      userId: user.id,
      email: user.email,
      institutionType: user.institution_type
    };

    // Generate new token pair
    const tokens = tokenManager.generateTokenPair(tokenPayload);
    const sessionFingerprint = tokenManager.createSessionFingerprint(req);

    // Update session with new tokens
    await pool.execute(
      'UPDATE user_sessions SET token = ?, refresh_token = ?, expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE), session_fingerprint = ? WHERE refresh_token = ?',
      [tokens.accessToken, tokens.refreshToken, sessionFingerprint, refreshToken]
    );

    const response = ApiResponse.success('Token refreshed successfully', {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        institution: user.institution_type
      }
    });
    
    res.json(response);
  } catch (error) {
    throw new AuthenticationError('Token refresh failed');
  }
}));

// Logout user
app.post('/api/auth/logout', authenticateToken, asyncHandler(async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = tokenManager.extractTokenFromHeader(authHeader);

  if (token) {
    try {
      // Remove session from database
      await pool.execute('DELETE FROM user_sessions WHERE token = ?', [token]);
      
      // Add token to blacklist (if you implement token blacklisting)
      // const blacklistKey = tokenManager.getBlacklistKey(token);
      // await redis.setex(blacklistKey, 900, 'blacklisted'); // 15 minutes
    } catch (error) {
      console.log('⚠️  Session cleanup failed:', error.message);
    }
  }

  const response = ApiResponse.success('Logged out successfully');
  res.json(response);
}));

// =================== DOCUMENT ROUTES ===================

// Embed document in image
app.post('/api/documents/embed', authenticateToken, upload.single('coverImage'), asyncHandler(async (req, res) => {
  let connection;
  
  try {
    const { documentData, password, documentType, institutionType } = req.body;
    const coverImage = req.file;

    if (!coverImage || !documentData || !password || !documentType) {
      throw new ValidationError('Missing required fields: coverImage, documentData, password, documentType');
    }

    // Validate image
    const imageValidation = await steganography.validateImage(coverImage.buffer);
    if (!imageValidation.valid) {
      throw new SteganographyError(imageValidation.error);
    }

    // Generate filename
    const filename = `embedded_${req.user.userId}_${Date.now()}.png`;
    const imagePath = `/uploads/${filename}`;

    // Prepare document data for embedding
    const documentPayload = {
      documentType,
      institutionType: institutionType || req.user.institutionType,
      data: documentData
    };

    // Embed document using steganography
    const embeddedImageBuffer = await steganography.embedDocument(
      coverImage.buffer,
      documentPayload,
      password
    );

    let documentId = null;

    // Save document metadata if database is available
    if (pool) {
      try {
        connection = await pool.getConnection();
        const [result] = await connection.execute(
          `INSERT INTO documents (user_id, document_type, institution_type, title, 
           image_filename, image_path, file_size, image_dimensions, embedded_at, is_active) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), TRUE)`,
          [
            req.user.userId,
            documentType,
            institutionType || req.user.institutionType,
            `${documentType}_${Date.now()}`,
            filename,
            imagePath,
            embeddedImageBuffer.length,
            `${imageValidation.metadata.width}x${imageValidation.metadata.height}`
          ]
        );
        documentId = result.insertId;

        // Log the embedding action
        try {
          await connection.execute(
            'INSERT INTO document_access_log (document_id, user_id, access_type, success, ip_address, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
            [result.insertId, req.user.userId, 'embed', true, req.ip, req.get('User-Agent')]
          );
        } catch (logError) {
          console.log('⚠️  Failed to log document access:', logError.message);
        }
      } catch (dbError) {
        console.log('⚠️  Database operation failed (demo mode):', dbError.message);
      } finally {
        if (connection) connection.release();
      }
    } else {
      console.log('🔧 Demo mode: Document embedding without database storage');
    }

    // Convert embedded image to base64 for response
    const imageUrl = `data:image/png;base64,${embeddedImageBuffer.toString('base64')}`;

    const response = ApiResponse.success('Document embedded successfully', {
      documentId: documentId || 'demo',
      filename,
      imageUrl,
      metadata: {
        originalSize: coverImage.size,
        embeddedSize: embeddedImageBuffer.length,
        dimensions: imageValidation.metadata.width + 'x' + imageValidation.metadata.height
      }
    });
    
    res.json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  }
}));

// Extract document from image
app.post('/api/documents/extract', authenticateToken, upload.single('encodedImage'), asyncHandler(async (req, res) => {
  let connection;
  
  try {
    const { password } = req.body;
    const encodedImage = req.file;

    if (!encodedImage || !password) {
      throw new ValidationError('Image file and password are required');
    }

    // Validate image
    const imageValidation = await steganography.validateImage(encodedImage.buffer);
    if (!imageValidation.valid) {
      throw new SteganographyError(imageValidation.error);
    }

    // Extract document using steganography
    const extractedData = await steganography.extractDocument(
      encodedImage.buffer,
      password
    );

    // Log the extraction action if database is available
    if (pool) {
      try {
        connection = await pool.getConnection();
        await connection.execute(
          'INSERT INTO document_access_log (document_id, user_id, access_type, success, ip_address, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
          [null, req.user.userId, 'extract', true, req.ip, req.get('User-Agent')]
        );
      } catch (logError) {
        console.log('⚠️  Failed to log extraction access:', logError.message);
      } finally {
        if (connection) connection.release();
      }
    } else {
      console.log('🔧 Demo mode: Document extraction without database logging');
    }

    const response = ApiResponse.success('Document extracted successfully', {
      documentType: extractedData.documentType,
      institutionType: extractedData.institutionType,
      timestamp: extractedData.timestamp,
      version: extractedData.version,
      content: extractedData.content,
      metadata: {
        imageSize: encodedImage.size,
        dimensions: imageValidation.metadata.width + 'x' + imageValidation.metadata.height,
        checksum: extractedData.checksum
      }
    });
    
    res.json(response);

  } catch (error) {
    // Log failed extraction attempt if database is available
    if (pool) {
      try {
        connection = await pool.getConnection();
        await connection.execute(
          'INSERT INTO document_access_log (document_id, user_id, access_type, success, ip_address, user_agent, error_message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())',
          [null, req.user.userId, 'extract', false, req.ip, req.get('User-Agent'), error.message]
        );
      } catch (logError) {
        console.log('⚠️  Failed to log failed extraction:', logError.message);
      } finally {
        if (connection) connection.release();
      }
    }
    
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  }
}));

// Log document access (frontend references this)
app.post('/api/documents/log-access', authenticateToken, asyncHandler(async (req, res) => {
  let connection;
  try {
    const { documentId, accessType, success, errorMessage, timestamp } = req.body || {};
    connection = await pool.getConnection();

    if (!accessType || typeof success === 'undefined') {
      throw new ValidationError('accessType and success are required');
    }

    try {
      await connection.execute(
        'INSERT INTO document_access_log (document_id, user_id, access_type, success, ip_address, user_agent, accessed_at, error_message) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [documentId || null, req.user.userId, accessType, !!success, req.ip, req.get('User-Agent') || 'Unknown', timestamp ? new Date(timestamp) : new Date(), errorMessage || null]
      );
    } catch (e) {
      // If table missing, do not fail the request in dev
      if (process.env.NODE_ENV !== 'production') {
        console.log('⚠️  Failed to persist access log (dev allowed):', e.message);
      } else {
        throw e;
      }
    }

    const response = ApiResponse.success('Access logged successfully');
    res.json(response);
  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  } finally {
    if (connection) connection.release();
  }
}));

// Get user's document history
app.get('/api/documents/history', authenticateToken, asyncHandler(async (req, res) => {
  let connection;
  
  try {
    connection = await pool.getConnection();
    
    const [documents] = await connection.execute(
      `SELECT d.*, 
       (SELECT COUNT(*) FROM document_access_log dal WHERE dal.document_id = d.id) as access_count
       FROM documents d 
       WHERE d.user_id = ? AND d.is_active = TRUE 
       ORDER BY d.embedded_at DESC 
       LIMIT 50`,
      [req.user.userId]
    );

    const response = ApiResponse.success('Document history retrieved successfully', {
      documents,
      count: documents.length
    });
    
    res.json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  } finally {
    if (connection) connection.release();
  }
}));

// =================== USER ROUTES ===================

// Get user statistics
app.get('/api/users/stats', authenticateToken, asyncHandler(async (req, res) => {
  let connection;
  
  try {
    connection = await pool.getConnection();
    
    const [stats] = await connection.execute(
      `SELECT 
        u.id, u.name, u.email, u.institution_type, u.created_at, u.last_login,
        (SELECT COUNT(*) FROM documents d WHERE d.user_id = u.id AND d.is_active = TRUE) as total_documents,
        (SELECT COUNT(*) FROM documents d WHERE d.user_id = u.id AND d.is_active = TRUE AND d.embedded_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) as documents_last_30_days
      FROM users u
      WHERE u.id = ? AND u.is_active = TRUE`,
      [req.user.userId]
    );

    if (stats.length === 0) {
      throw new NotFoundError('User statistics not found');
    }

    const response = ApiResponse.success('User statistics retrieved successfully', {
      stats: stats[0]
    });
    
    res.json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  } finally {
    if (connection) connection.release();
  }
}));

// =================== SYSTEM ROUTES ===================

// Health check
app.get('/api/health', asyncHandler(async (req, res) => {
  try {
    const [dbResult] = await pool.execute('SELECT 1 as connected');
    
    let userCount = 0;
    let documentCount = 0;
    let activeSessions = 0;
    
    try {
      const [count] = await pool.execute('SELECT COUNT(*) as count FROM users');
      userCount = count[0].count;
      
      const [docCount] = await pool.execute('SELECT COUNT(*) as count FROM documents WHERE is_active = TRUE');
      documentCount = docCount[0].count;
      
      const [sessionCount] = await pool.execute('SELECT COUNT(*) as count FROM user_sessions WHERE expires_at > NOW()');
      activeSessions = sessionCount[0].count;
    } catch (countError) {
      console.log('⚠️  Could not count records:', countError.message);
    }

    const response = ApiResponse.success('SecureDoc API is running', {
      status: 'healthy',
      database: dbResult[0].connected === 1 ? 'Connected' : 'Disconnected',
      statistics: {
        totalUsers: userCount,
        totalDocuments: documentCount,
        activeSessions: activeSessions
      },
      version: '2.0.0',
      uptime: process.uptime()
    });
    
    res.json(response);
  } catch (error) {
    throw new Error('Health check failed: ' + error.message);
  }
}));

// Get system settings
app.get('/api/settings', asyncHandler(async (req, res) => {
  try {
    let settings = {
      max_file_size: '10MB',
      allowed_image_types: 'jpg,jpeg,png,gif,bmp',
      password_min_length: '6',
      session_timeout: '15 minutes',
      max_login_attempts: '5',
      lockout_duration: '15 minutes'
    };

    try {
      const [dbSettings] = await pool.execute(
        'SELECT setting_key, setting_value FROM system_settings WHERE setting_key IN (?, ?, ?, ?, ?, ?)',
        ['max_file_size', 'allowed_image_types', 'password_min_length', 'session_timeout', 'max_login_attempts', 'lockout_duration']
      );

      dbSettings.forEach(setting => {
        settings[setting.setting_key] = setting.setting_value;
      });
    } catch (settingsError) {
      console.log('⚠️  Using default settings (table may not exist)');
    }

    const response = ApiResponse.success('System settings retrieved successfully', {
      settings
    });
    
    res.json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  }
}));

// Debug routes (development only)
app.get('/api/debug/users', asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    throw new NotFoundError('Debug endpoint not available in production');
  }

  try {
    const [users] = await pool.execute(
      'SELECT id, name, email, institution_type, created_at, last_login, is_active FROM users ORDER BY created_at DESC LIMIT 20'
    );

    const response = ApiResponse.success('Debug users retrieved successfully', {
      users,
      count: users.length
    });
    
    res.json(response);
  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  }
}));

// Debug user by email
app.get('/api/debug/user/:email', asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    throw new NotFoundError('Debug endpoint not available in production');
  }

  try {
    const { email } = req.params;
    
    const [users] = await pool.execute(
      'SELECT id, name, email, password_hash, institution_type, created_at, is_active FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    );

    if (users.length === 0) {
      throw new NotFoundError('User not found');
    }

    const user = users[0];
    
    const response = ApiResponse.success('Debug user retrieved successfully', {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        institution_type: user.institution_type,
        created_at: user.created_at,
        is_active: user.is_active,
        password_hash_length: user.password_hash ? user.password_hash.length : null,
        password_hash_preview: user.password_hash ? user.password_hash.substring(0, 15) + '...' : null,
        is_bcrypt_hash: user.password_hash ? user.password_hash.startsWith('$2') : false
      }
    });
    
    res.json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  }
}));

// Test password route
app.post('/api/debug/test-password', asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    throw new NotFoundError('Debug endpoint not available in production');
  }

  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      throw new ValidationError('Email and password are required');
    }
    
    const [users] = await pool.execute(
      'SELECT password_hash FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    );

    if (users.length === 0) {
      throw new NotFoundError('User not found');
    }

    const user = users[0];
    const result = await bcrypt.compare(password, user.password_hash);

    const response = ApiResponse.success('Password test completed', {
      passwordMatch: result,
      hashInfo: {
        length: user.password_hash.length,
        isBcrypt: user.password_hash.startsWith('$2'),
        preview: user.password_hash.substring(0, 25) + '...'
      }
    });
    
    res.json(response);

  } catch (error) {
    if (error.code && error.code.startsWith('ER_')) {
      throw handleDatabaseError(error);
    }
    throw error;
  }
}));

// =================== ERROR HANDLING ===================

// Multer error handling
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      const apiError = new ValidationError('File too large. Maximum size is 10MB');
      return next(apiError);
    }
    const apiError = new ValidationError('File upload error: ' + error.message);
    return next(apiError);
  }
  next(error);
});

// Use centralized error handler
app.use(errorHandler);

// 404 handler
app.use(notFoundHandler);

// =================== SERVER STARTUP ===================

async function startServer() {
  await initDatabase();

  app.listen(PORT, () => {
    console.log('🚀 SecureDoc API Server Started');
    console.log('================================');
    console.log(`📡 Server URL: http://localhost:${PORT}`);
    console.log(`🔍 API Base: http://localhost:${PORT}/api`);
    console.log(`❤️  Health Check: http://localhost:${PORT}/api/health`);
    if (process.env.NODE_ENV !== 'production') {
      console.log(`👥 Debug Users: http://localhost:${PORT}/api/debug/users`);
      console.log(`🔐 Test Password: POST http://localhost:${PORT}/api/debug/test-password`);
    }
    console.log('================================');
    console.log('🔧 Development mode - detailed logging enabled');
    console.log('💡 To test login issues, check console logs and use debug routes');
  });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🔄 Shutting down server...');
  if (pool) {
    await pool.end();
    console.log('📊 Database connections closed');
  }
  process.exit(0);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 Unhandled Promise Rejection:', reason);
});

startServer().catch((error) => {
  console.error('💥 Failed to start server:', error);
  process.exit(1);
});

module.exports = app;