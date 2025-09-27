/**
 * Token Management System
 * Handles JWT tokens with refresh token mechanism
 */

const jwt = require('jsonwebtoken');
const crypto = require('crypto');

class TokenManager {
  constructor(jwtSecret, jwtRefreshSecret) {
    this.jwtSecret = jwtSecret;
    this.jwtRefreshSecret = jwtRefreshSecret;
    this.accessTokenExpiry = '15m'; // Short-lived access token
    this.refreshTokenExpiry = '7d'; // Long-lived refresh token
  }

  /**
   * Generate access token
   * @param {object} payload - Token payload
   * @returns {string} - Access token
   */
  generateAccessToken(payload) {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.accessTokenExpiry,
      issuer: 'SecureDoc',
      audience: 'SecureDoc-Users'
    });
  }

  /**
   * Generate refresh token
   * @param {object} payload - Token payload
   * @returns {string} - Refresh token
   */
  generateRefreshToken(payload) {
    return jwt.sign(payload, this.jwtRefreshSecret, {
      expiresIn: this.refreshTokenExpiry,
      issuer: 'SecureDoc',
      audience: 'SecureDoc-Refresh'
    });
  }

  /**
   * Generate both access and refresh tokens
   * @param {object} payload - Token payload
   * @returns {object} - Object containing both tokens
   */
  generateTokenPair(payload) {
    const accessToken = this.generateAccessToken(payload);
    const refreshToken = this.generateRefreshToken(payload);
    
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTokenExpiry
    };
  }

  /**
   * Verify access token
   * @param {string} token - Access token
   * @returns {object} - Decoded token payload
   */
  verifyAccessToken(token) {
    try {
      return jwt.verify(token, this.jwtSecret, {
        issuer: 'SecureDoc',
        audience: 'SecureDoc-Users'
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Access token expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid access token');
      }
      throw new Error('Token verification failed');
    }
  }

  /**
   * Verify refresh token
   * @param {string} token - Refresh token
   * @returns {object} - Decoded token payload
   */
  verifyRefreshToken(token) {
    try {
      return jwt.verify(token, this.jwtRefreshSecret, {
        issuer: 'SecureDoc',
        audience: 'SecureDoc-Refresh'
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Refresh token expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid refresh token');
      }
      throw new Error('Refresh token verification failed');
    }
  }

  /**
   * Extract token from Authorization header
   * @param {string} authHeader - Authorization header value
   * @returns {string|null} - Extracted token or null
   */
  extractTokenFromHeader(authHeader) {
    if (!authHeader) return null;
    
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null;
    }
    
    return parts[1];
  }

  /**
   * Generate a secure random token
   * @param {number} length - Token length in bytes
   * @returns {string} - Random token
   */
  generateSecureToken(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Create session fingerprint for additional security
   * @param {object} req - Express request object
   * @returns {string} - Session fingerprint
   */
  createSessionFingerprint(req) {
    const userAgent = req.get('User-Agent') || 'unknown';
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    
    return crypto
      .createHash('sha256')
      .update(`${userAgent}:${ip}`)
      .digest('hex');
  }

  /**
   * Check if token is about to expire (within 5 minutes)
   * @param {string} token - JWT token
   * @returns {boolean} - Whether token is about to expire
   */
  isTokenAboutToExpire(token) {
    try {
      const decoded = jwt.decode(token);
      if (!decoded || !decoded.exp) return false;
      
      const expirationTime = decoded.exp * 1000; // Convert to milliseconds
      const currentTime = Date.now();
      const fiveMinutes = 5 * 60 * 1000; // 5 minutes in milliseconds
      
      return (expirationTime - currentTime) < fiveMinutes;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get token expiration time
   * @param {string} token - JWT token
   * @returns {Date|null} - Expiration date or null
   */
  getTokenExpiration(token) {
    try {
      const decoded = jwt.decode(token);
      if (!decoded || !decoded.exp) return null;
      
      return new Date(decoded.exp * 1000);
    } catch (error) {
      return null;
    }
  }

  /**
   * Blacklist a token (for logout)
   * @param {string} token - Token to blacklist
   * @returns {string} - Blacklist key
   */
  createBlacklistKey(token) {
    const decoded = jwt.decode(token);
    if (!decoded || !decoded.exp) {
      throw new Error('Invalid token for blacklisting');
    }
    
    // Create a hash of the token for storage
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    
    return `blacklist:${tokenHash}`;
  }

  /**
   * Check if token is blacklisted
   * @param {string} token - Token to check
   * @returns {string} - Blacklist key
   */
  getBlacklistKey(token) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    return `blacklist:${tokenHash}`;
  }
}

module.exports = TokenManager;


