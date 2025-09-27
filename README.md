# SecureDoc - Advanced Steganography Document Management System

SecureDoc is a revolutionary document management system that uses advanced steganography techniques to embed complete document data invisibly within images. This system is designed for institutions like schools, colleges, banks, and hospitals to eliminate physical paperwork while maintaining absolute security.

## 🔐 Security Features

- **Server-side Steganography**: All steganography logic is implemented on the backend to protect intellectual property
- **AES-256-GCM Encryption**: Military-grade encryption with password-based key derivation
- **JWT Token Management**: Short-lived access tokens with refresh token mechanism
- **Session Fingerprinting**: Additional security layer using IP and User-Agent
- **Rate Limiting**: Protection against brute force attacks
- **Input Validation**: Comprehensive validation on both frontend and backend
- **Audit Logging**: Complete audit trail of all document access attempts

## 🚀 Key Improvements Implemented

### Backend Enhancements

1. **Secure Steganography Engine** (`Backend/utils/steganography.js`)
   - Moved steganography logic from frontend to backend
   - AES-256-GCM encryption instead of simple XOR
   - Data integrity checks with SHA-256 checksums
   - Image validation and capacity calculation

2. **Token Management System** (`Backend/utils/tokenManager.js`)
   - Short-lived access tokens (15 minutes)
   - Long-lived refresh tokens (7 days)
   - Automatic token refresh mechanism
   - Token blacklisting for secure logout

3. **Centralized Error Handling** (`Backend/middleware/errorHandler.js`)
   - Consistent API response format
   - Detailed error logging
   - Production-safe error messages
   - Database error handling

4. **Enhanced Database Schema**
   - Additional indexes for performance
   - Refresh token support
   - Session fingerprinting
   - Comprehensive audit logging

### Frontend Improvements

1. **Centralized API Client** (`Frontend/js/apiClient.js`)
   - Automatic token refresh
   - Consistent error handling
   - Request/response interceptors
   - TypeScript-ready structure

2. **Enhanced Security**
   - Removed demo authentication code
   - Real-time form validation
   - Secure password handling
   - Session management

3. **Improved User Experience**
   - Better error messages
   - Loading indicators
   - Progress bars
   - Responsive design

## 📋 Prerequisites

- Node.js (v16 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

## 🛠️ Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd securedoc-app
```

### 2. Backend Setup

```bash
cd Backend
npm install
```

### 3. Database Setup

1. Create a MySQL database:
```sql
CREATE DATABASE securedoc_db;
```

2. Run the setup script:
```bash
mysql -u root -p securedoc_db < ../Database/setup.sql
```

### 4. Environment Configuration

Create a `.env` file in the Backend directory:

```env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=securedoc_db
DB_PORT=3306

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-in-production

# Server Configuration
NODE_ENV=development
PORT=3000
```

### 5. Frontend Setup

```bash
cd ../Frontend
# No additional dependencies needed - uses vanilla JavaScript with ES6 modules
```

## 🚀 Running the Application

### 1. Start the Backend Server

```bash
cd Backend
npm start
# or for development
npm run dev
```

The backend will start on `http://localhost:3000`

### 2. Serve the Frontend

You can serve the frontend using any static file server:

```bash
# Using Python
cd Frontend
python -m http.server 8080

# Using Node.js http-server
npx http-server -p 8080

# Using Live Server (VS Code extension)
# Right-click on index.html and select "Open with Live Server"
```

The frontend will be available at `http://localhost:8080`

## 📖 API Documentation

### Authentication Endpoints

#### POST `/api/auth/register`
Register a new user account.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securePassword123",
  "institution_type": "school"
}
```

#### POST `/api/auth/login`
Authenticate user and receive tokens.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securePassword123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "tokenType": "Bearer",
  "expiresIn": "15m",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com",
    "institution": "school"
  }
}
```

#### POST `/api/auth/refresh`
Refresh access token using refresh token.

#### POST `/api/auth/logout`
Logout user and invalidate tokens.

### Document Endpoints

#### POST `/api/documents/embed`
Embed document data into an image.

**Request:** Multipart form data
- `coverImage`: Image file
- `documentData`: Document content (JSON/XML/text)
- `password`: Access password
- `documentType`: Type of document
- `institutionType`: Institution type

#### POST `/api/documents/extract`
Extract document data from an encoded image.

**Request:** Multipart form data
- `encodedImage`: Image file with embedded data
- `password`: Access password

#### GET `/api/documents/history`
Get user's document history.

#### POST `/api/documents/log-access`
Log document access for audit purposes.

### System Endpoints

#### GET `/api/health`
Health check endpoint.

#### GET `/api/settings`
Get system configuration settings.

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `DB_HOST` | Database host | localhost | Yes |
| `DB_USER` | Database username | root | Yes |
| `DB_PASSWORD` | Database password | - | Yes |
| `DB_NAME` | Database name | securedoc_db | Yes |
| `DB_PORT` | Database port | 3306 | No |
| `JWT_SECRET` | JWT signing secret | - | Yes |
| `JWT_REFRESH_SECRET` | Refresh token secret | - | Yes |
| `NODE_ENV` | Environment | development | No |
| `PORT` | Server port | 3000 | No |

### System Settings

The system supports various configurable settings stored in the database:

- `max_file_size`: Maximum file size (default: 10MB)
- `allowed_image_types`: Supported image formats
- `password_min_length`: Minimum password length (default: 6)
- `session_timeout`: Session timeout duration (default: 15 minutes)
- `max_login_attempts`: Max failed login attempts (default: 5)
- `lockout_duration`: Account lockout duration (default: 15 minutes)

## 🏗️ Architecture

### Backend Architecture

```
Backend/
├── server.js                 # Main server file
├── utils/
│   ├── steganography.js      # Steganography engine
│   └── tokenManager.js       # JWT token management
├── middleware/
│   └── errorHandler.js       # Error handling middleware
└── package.json
```

### Frontend Architecture

```
Frontend/
├── index.html               # Main HTML file
├── script.js               # Main application logic
├── styles.css              # Styling
└── js/
    └── apiClient.js        # Centralized API client
```

### Database Schema

- **users**: User accounts and profiles
- **user_sessions**: Active user sessions with tokens
- **documents**: Document metadata and file information
- **document_access_log**: Audit trail of document access
- **failed_login_attempts**: Security logging
- **system_settings**: Configurable system parameters

## 🔒 Security Considerations

1. **Production Deployment**:
   - Change all default secrets and passwords
   - Use HTTPS in production
   - Set up proper CORS policies
   - Enable rate limiting
   - Use environment-specific database credentials

2. **Database Security**:
   - Use strong database passwords
   - Limit database user permissions
   - Enable SSL connections
   - Regular security updates

3. **Token Security**:
   - Use strong, random JWT secrets
   - Implement token blacklisting for logout
   - Monitor for token abuse
   - Regular token rotation

4. **File Upload Security**:
   - Validate file types and sizes
   - Scan uploaded files for malware
   - Store files securely
   - Implement access controls

## 🧪 Testing

### Manual Testing

1. **Authentication Flow**:
   - Register a new user
   - Login with valid credentials
   - Test token refresh
   - Test logout

2. **Document Operations**:
   - Upload and embed a document
   - Extract document from embedded image
   - Test with invalid passwords
   - Test with corrupted images

3. **Error Handling**:
   - Test with invalid inputs
   - Test with expired tokens
   - Test with network errors

### API Testing

Use tools like Postman or curl to test API endpoints:

```bash
# Health check
curl http://localhost:3000/api/health

# Register user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123","institution_type":"school"}'
```

## 🚀 Deployment

### Production Checklist

- [ ] Change all default secrets
- [ ] Set up HTTPS
- [ ] Configure production database
- [ ] Set up monitoring and logging
- [ ] Configure backup strategy
- [ ] Set up load balancing (if needed)
- [ ] Configure firewall rules
- [ ] Set up SSL certificates
- [ ] Test all functionality
- [ ] Set up error monitoring

### Docker Deployment (Optional)

Create a `Dockerfile` for containerized deployment:

```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY Backend/package*.json ./
RUN npm ci --only=production
COPY Backend/ .
EXPOSE 3000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:

1. Check the documentation
2. Review the issue tracker
3. Contact the development team

## 🔄 Version History

### v2.0.0 (Current)
- Moved steganography logic to backend
- Implemented token refresh mechanism
- Added centralized error handling
- Enhanced security features
- Improved API response format
- Added comprehensive documentation

### v1.0.0
- Initial release
- Basic steganography implementation
- Simple authentication
- Frontend-only steganography

---

**Note**: This is a demonstration project. For production use, additional security measures, testing, and compliance requirements should be implemented based on your specific use case and regulatory requirements.


