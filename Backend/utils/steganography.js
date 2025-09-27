/**
 * SecureDoc Backend Steganography Module
 * Handles document embedding and extraction using LSB steganography
 * This module contains the core steganography logic that was moved from frontend for security
 */

const crypto = require('crypto');
const sharp = require('sharp');

class SteganographyEngine {
  constructor() {
    this.magicHeader = 'SDOC'; // SecureDoc magic header
    this.endMarker = 'END';
    this.algorithm = 'aes-256-gcm'; // More secure than XOR
  }

  /**
   * Encrypt data using AES-256-GCM with password-based key derivation
   * @param {string} data - Data to encrypt
   * @param {string} password - Password for encryption
   * @returns {object} - Encrypted data with IV and auth tag
   */
  encryptData(data, password) {
    try {
      // Generate a random IV
      const iv = crypto.randomBytes(16);
      
      // Derive key from password using PBKDF2
      const salt = crypto.randomBytes(32);
      const key = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
      
      // Create cipher
      const cipher = crypto.createCipher(this.algorithm, key);
      cipher.setAAD(salt); // Use salt as additional authenticated data
      
      // Encrypt data
      let encrypted = cipher.update(data, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const authTag = cipher.getAuthTag();
      
      return {
        encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex'),
        salt: salt.toString('hex')
      };
    } catch (error) {
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }

  /**
   * Decrypt data using AES-256-GCM
   * @param {object} encryptedData - Encrypted data object
   * @param {string} password - Password for decryption
   * @returns {string} - Decrypted data
   */
  decryptData(encryptedData, password) {
    try {
      const { encrypted, iv, authTag, salt } = encryptedData;
      
      // Derive key from password
      const key = crypto.pbkdf2Sync(password, Buffer.from(salt, 'hex'), 100000, 32, 'sha256');
      
      // Create decipher
      const decipher = crypto.createDecipher(this.algorithm, key);
      decipher.setAAD(Buffer.from(salt, 'hex'));
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
      
      // Decrypt data
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      throw new Error(`Decryption failed: ${error.message}`);
    }
  }

  /**
   * Convert text to binary string
   * @param {string} text - Text to convert
   * @returns {string} - Binary representation
   */
  textToBinary(text) {
    return text.split('').map(char => 
      char.charCodeAt(0).toString(2).padStart(8, '0')
    ).join('');
  }

  /**
   * Convert binary string to text
   * @param {string} binary - Binary string to convert
   * @returns {string} - Text representation
   */
  binaryToText(binary) {
    let result = '';
    for (let i = 0; i < binary.length; i += 8) {
      const byte = binary.substr(i, 8);
      if (byte.length === 8) {
        result += String.fromCharCode(parseInt(byte, 2));
      }
    }
    return result;
  }

  /**
   * Create data package with metadata
   * @param {object} documentData - Document information
   * @returns {string} - JSON string of data package
   */
  createDataPackage(documentData) {
    const dataPackage = {
      documentType: documentData.documentType,
      institutionType: documentData.institutionType,
      timestamp: new Date().toISOString(),
      version: '2.0',
      data: documentData.data,
      checksum: this.calculateChecksum(documentData.data)
    };

    return JSON.stringify(dataPackage);
  }

  /**
   * Calculate checksum for data integrity
   * @param {string} data - Data to checksum
   * @returns {string} - SHA-256 checksum
   */
  calculateChecksum(data) {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Verify checksum for data integrity
   * @param {string} data - Data to verify
   * @param {string} expectedChecksum - Expected checksum
   * @returns {boolean} - Whether checksum matches
   */
  verifyChecksum(data, expectedChecksum) {
    const actualChecksum = this.calculateChecksum(data);
    return actualChecksum === expectedChecksum;
  }

  /**
   * Embed document data into image using LSB steganography
   * @param {Buffer} imageBuffer - Original image buffer
   * @param {object} documentData - Document data to embed
   * @param {string} password - Encryption password
   * @returns {Promise<Buffer>} - Image buffer with embedded data
   */
  async embedDocument(imageBuffer, documentData, password) {
    try {
      // Create data package
      const dataPackage = this.createDataPackage(documentData);
      
      // Encrypt the data
      const encryptedData = this.encryptData(dataPackage, password);
      const encryptedString = JSON.stringify(encryptedData);
      
      // Add magic header and length
      const dataLength = encryptedString.length.toString().padStart(8, '0');
      const fullData = this.magicHeader + dataLength + encryptedString + this.endMarker;
      
      // Convert to binary
      const binaryData = this.textToBinary(fullData);
      
      // Process image with Sharp
      const image = sharp(imageBuffer);
      const metadata = await image.metadata();
      const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });

      // Check capacity
      const maxCapacity = (info.width * info.height * 3) / 8; // 3 channels per pixel
      if (binaryData.length > maxCapacity) {
        throw new Error(`Data too large. Need ${binaryData.length} bits but only ${maxCapacity} available.`);
      }

      // Embed binary data using LSB steganography
      let dataIndex = 0;
      const pixels = data;

      for (let i = 0; i < pixels.length && dataIndex < binaryData.length; i += 3) {
        // Embed in RGB channels (skip Alpha if present)
        for (let channel = 0; channel < 3 && dataIndex < binaryData.length; channel++) {
          const pixelIndex = i + channel;
          const bit = binaryData[dataIndex];
          // Clear LSB and set new bit
          pixels[pixelIndex] = (pixels[pixelIndex] & 0xFE) | parseInt(bit);
          dataIndex++;
        }
      }

      // Create new image with embedded data, preserving original format and metadata
      let embeddedImage;
      const baseImage = sharp(pixels, {
        raw: {
          width: info.width,
          height: info.height,
          channels: info.channels
        }
      }).withMetadata();

      if (metadata.format === 'jpeg' || metadata.format === 'jpg') {
        // Use original quality if available, otherwise default to 85
        const quality = metadata.quality && metadata.quality >= 60 && metadata.quality <= 100 ? metadata.quality : 85;
        embeddedImage = await baseImage.jpeg({ quality, chromaSubsampling: '4:2:0' }).toBuffer();
      } else if (metadata.format === 'png') {
        // Use original compression level if available, otherwise default to 6
        const compressionLevel = typeof metadata.compressionLevel === 'number' ? metadata.compressionLevel : 6;
        embeddedImage = await baseImage.png({ compressionLevel }).toBuffer();
      } else {
        // Default to PNG if format is unknown
        embeddedImage = await baseImage.png({ compressionLevel: 6 }).toBuffer();
      }

      return embeddedImage;
    } catch (error) {
      throw new Error(`Embedding failed: ${error.message}`);
    }
  }

  /**
   * Extract document data from image using LSB steganography
   * @param {Buffer} imageBuffer - Image buffer with embedded data
   * @param {string} password - Decryption password
   * @returns {Promise<object>} - Extracted document data
   */
  async extractDocument(imageBuffer, password) {
    try {
      // Process image with Sharp
      const image = sharp(imageBuffer);
      const { data } = await image.raw().toBuffer({ resolveWithObject: true });

      // Extract binary data from LSB
      let binaryData = '';
      const pixels = data;
      
      for (let i = 0; i < pixels.length; i += 3) {
        // Extract from RGB channels (skip Alpha if present)
        for (let channel = 0; channel < 3; channel++) {
          const pixelIndex = i + channel;
          const lsb = pixels[pixelIndex] & 1;
          binaryData += lsb;
        }
      }

      // Convert binary to text
      const extractedText = this.binaryToText(binaryData);

      // Check for magic header
      if (!extractedText.startsWith(this.magicHeader)) {
        throw new Error('No embedded document found or invalid format');
      }

      // Extract data length
      const lengthStr = extractedText.substr(4, 8);
      const dataLength = parseInt(lengthStr);
      
      if (isNaN(dataLength) || dataLength <= 0) {
        throw new Error('Invalid data format');
      }

      // Extract encrypted data
      const encryptedDataStart = 12; // magicHeader(4) + length(8)
      const encryptedDataEnd = encryptedDataStart + dataLength;
      const encryptedString = extractedText.substr(encryptedDataStart, dataLength);
      
      if (encryptedString.length !== dataLength) {
        throw new Error('Data corruption detected');
      }

      // Check for end marker
      const endMarkerStart = encryptedDataEnd;
      const endMarker = extractedText.substr(endMarkerStart, this.endMarker.length);
      if (endMarker !== this.endMarker) {
        throw new Error('Invalid end marker - data may be corrupted');
      }

      // Parse and decrypt the data
      const encryptedData = JSON.parse(encryptedString);
      const decryptedData = this.decryptData(encryptedData, password);
      
      // Parse JSON data
      const dataPackage = JSON.parse(decryptedData);
      
      // Verify data integrity
      if (dataPackage.checksum && !this.verifyChecksum(dataPackage.data, dataPackage.checksum)) {
        throw new Error('Data integrity check failed');
      }

      // Validate data package structure
      if (!dataPackage.data || !dataPackage.documentType) {
        throw new Error('Invalid document format');
      }

      return {
        documentType: dataPackage.documentType,
        institutionType: dataPackage.institutionType,
        timestamp: dataPackage.timestamp,
        version: dataPackage.version || '1.0',
        content: dataPackage.data,
        checksum: dataPackage.checksum
      };
    } catch (error) {
      throw new Error(`Extraction failed: ${error.message}`);
    }
  }

  /**
   * Calculate maximum data capacity for an image
   * @param {Buffer} imageBuffer - Image buffer
   * @returns {Promise<number>} - Maximum characters that can be embedded
   */
  async calculateCapacity(imageBuffer) {
    try {
      const image = sharp(imageBuffer);
      const { info } = await image.metadata();
      
      // LSB steganography capacity: width * height * 3 channels / 8 bits
      return Math.floor((info.width * info.height * 3) / 8);
    } catch (error) {
      throw new Error(`Capacity calculation failed: ${error.message}`);
    }
  }

  /**
   * Validate image format and size
   * @param {Buffer} imageBuffer - Image buffer
   * @param {number} maxSizeMB - Maximum size in MB
   * @returns {Promise<object>} - Validation result
   */
  async validateImage(imageBuffer, maxSizeMB = 10) {
    try {
      const maxSizeBytes = maxSizeMB * 1024 * 1024;
      
      if (imageBuffer.length > maxSizeBytes) {
        return {
          valid: false,
          error: `Image size exceeds maximum allowed size of ${maxSizeMB}MB`
        };
      }

      const image = sharp(imageBuffer);
      const metadata = await image.metadata();
      
      // Check if it's a valid image
      if (!metadata.width || !metadata.height) {
        return {
          valid: false,
          error: 'Invalid image format'
        };
      }

      // Check minimum dimensions
      if (metadata.width < 100 || metadata.height < 100) {
        return {
          valid: false,
          error: 'Image dimensions too small (minimum 100x100 pixels)'
        };
      }

      return {
        valid: true,
        metadata: {
          width: metadata.width,
          height: metadata.height,
          format: metadata.format,
          size: imageBuffer.length,
          channels: metadata.channels
        }
      };
    } catch (error) {
      return {
        valid: false,
        error: `Image validation failed: ${error.message}`
      };
    }
  }
}

module.exports = SteganographyEngine;


