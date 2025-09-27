// SecureDoc - Fixed JavaScript with Real LSB Steganography
// Steganography Document Management System

class SecureDocApp {
  constructor() {
    this.currentUser = null;
    this.selectedInstitution = null;
    this.maxAttempts = 3;
    this.attemptsCounts = new Map();
    this.apiBaseUrl = 'http://localhost:3000/api'; // Configure your API endpoint
    this.initialized = false;
    
    this.init();
  }

  init() {
    if (this.initialized) {
      console.warn('App already initialized');
      return;
    }
    
    try {
      // Initialize theme first to prevent flash
      this.initTheme();
      
      // Setup event listeners
      this.setupEventListeners();
      
      // Check auth status last
      this.checkAuthStatus();
      
      this.initialized = true;
    } catch (error) {
      console.error('Error during initialization:', error);
    }
  }

  /* ==== AUTHENTICATION SYSTEM ==== */
  setupEventListeners() {
    // Authentication
    this.setupAuthListeners();
    
    // Navigation
    this.setupNavigationListeners();
    
    // Institution Selection
    this.setupInstitutionListeners();
    
    // Tabs
    this.setupTabListeners();
    
    // File Management
    this.setupFileListeners();
    
    // Form Validation
    this.setupFormValidation();
    
    // Document Processing
    this.setupDocumentProcessing();
    
    // Batch Processing
    this.setupBatchProcessing();
    
    // Theme Toggle
    this.setupThemeToggle();
  }

  setupAuthListeners() {
    const showSignup = document.getElementById('showSignup');
    const showLogin = document.getElementById('showLogin');
    const loginForm = document.getElementById('loginFormElement');
    const signupForm = document.getElementById('signupFormElement');
    const logoutBtn = document.getElementById('logoutBtn');

    showSignup?.addEventListener('click', () => this.toggleAuthForm('signup'));
    showLogin?.addEventListener('click', () => this.toggleAuthForm('login'));
    loginForm?.addEventListener('submit', (e) => this.handleLogin(e));
    signupForm?.addEventListener('submit', (e) => this.handleSignup(e));
    logoutBtn?.addEventListener('click', () => this.handleLogout());
  }

  toggleAuthForm(type) {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const authResult = document.getElementById('authResult');
    
    if (type === 'signup') {
      loginForm.classList.add('hidden');
      signupForm.classList.remove('hidden');
    } else {
      signupForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
    }
    
    authResult.classList.remove('visible');
  }

  async handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    this.showAuthResult('Authenticating...', 'info');
    
    try {
      const response = await this.authenticateUser(email, password);
      
      if (response.success) {
        this.currentUser = response.user;
        // Note: Using variables instead of localStorage as per instructions
        this.currentToken = response.token;
        
        this.showAuthResult('Login successful! Welcome back.', 'success');
        setTimeout(() => this.showMainApp(), 1500);
      } else {
        this.showAuthResult(response.message || 'Invalid credentials', 'error');
      }
    } catch (error) {
      console.error('Login error:', error);
      this.showAuthResult('Authentication failed. Please try again.', 'error');
    }
  }

  async handleSignup(e) {
    e.preventDefault();
    const formData = {
      name: document.getElementById('signupName').value,
      email: document.getElementById('signupEmail').value,
      institution: document.getElementById('signupInstitution').value,
      password: document.getElementById('signupPassword').value,
      confirmPassword: document.getElementById('signupConfirmPassword').value
    };

    if (!this.validateSignupForm(formData)) return;

    this.showAuthResult('Creating account...', 'info');

    try {
      const response = await this.createUser(formData);
      
      if (response.success) {
        this.showAuthResult('Account created successfully! Please log in.', 'success');
        setTimeout(() => this.toggleAuthForm('login'), 2000);
      } else {
        this.showAuthResult(response.message || 'Account creation failed', 'error');
      }
    } catch (error) {
      console.error('Signup error:', error);
      this.showAuthResult('Account creation failed. Please try again.', 'error');
    }
  }

  validateSignupForm(formData) {
    if (formData.password !== formData.confirmPassword) {
      this.showAuthResult('Passwords do not match', 'error');
      return false;
    }

    if (formData.password.length < 6) {
      this.showAuthResult('Password must be at least 6 characters long', 'error');
      return false;
    }

    if (!formData.name.trim()) {
      this.showAuthResult('Please enter your full name', 'error');
      return false;
    }

    if (!this.isValidEmail(formData.email)) {
      this.showAuthResult('Please enter a valid email address', 'error');
      return false;
    }

    if (!formData.institution) {
      this.showAuthResult('Please select your institution type', 'error');
      return false;
    }

    return true;
  }

  isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  async authenticateUser(email, password) {
    try {
      const response = await fetch(`${this.apiBaseUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password })
      });

      return await response.json();
    } catch (error) {
      // Fallback for demo/development
      console.warn('API not available, using demo authentication');
      return this.demoAuthentication(email, password);
    }
  }

  async createUser(userData) {
    try {
      const response = await fetch(`${this.apiBaseUrl}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: userData.name,
          email: userData.email,
          password: userData.password,
          institution_type: userData.institution
        })
      });

      return await response.json();
    } catch (error) {
      // Fallback for demo/development
      console.warn('API not available, using demo registration');
      return this.demoRegistration(userData);
    }
  }

  // Demo authentication for development
  demoAuthentication(email, password) {
    const demoUsers = {
      'admin@securedoc.com': { name: 'Admin User', institution: 'school' },
      'user@test.com': { name: 'Test User', institution: 'school' },
      'john@hospital.com': { name: 'John Doe', institution: 'hospital' },
      'jane@bank.com': { name: 'Jane Smith', institution: 'bank' },
      'wilson@college.edu': { name: 'Prof. Wilson', institution: 'college' }
    };

    if (demoUsers[email] && password.length >= 6) {
      return {
        success: true,
        user: { ...demoUsers[email], email },
        token: 'demo_token_' + Date.now()
      };
    }

    return { success: false, message: 'Invalid credentials' };
  }

  demoRegistration(userData) {
    // Simple demo registration
    if (userData.email && userData.password && userData.name && userData.institution) {
      return { success: true, message: 'Account created successfully' };
    }
    return { success: false, message: 'Registration failed' };
  }

  handleLogout() {
    this.currentUser = null;
    this.currentToken = null;
    
    document.getElementById('authOverlay').classList.remove('hidden');
    document.getElementById('mainApp').classList.add('hidden');
    
    // Reset forms
    document.getElementById('loginFormElement').reset();
    document.getElementById('signupFormElement').reset();
    this.toggleAuthForm('login');
  }

  checkAuthStatus() {
    // Skip auto-login for demo - always show login screen
    // In production, you would check stored tokens here
  }

  showAuthResult(message, type) {
    const authResult = document.getElementById('authResult');
    authResult.textContent = message;
    authResult.className = `auth-result ${type} visible`;
  }

  showMainApp() {
    document.getElementById('authOverlay').classList.add('hidden');
    document.getElementById('mainApp').classList.remove('hidden');
    
    // Update user name in navbar
    const userName = document.getElementById('userName');
    if (userName && this.currentUser) {
      userName.textContent = this.currentUser.name;
    }
  }

  /* ==== NAVIGATION SYSTEM ==== */
  setupNavigationListeners() {
    const navLinks = document.querySelectorAll(".nav-link");
    const sections = [
      document.getElementById("homeSection"),
      document.getElementById("aboutSection"),
      document.getElementById("benefitsSection"),
    ];
    
    const navBtnToSection = {
      homeBtn: "homeSection",
      aboutBtn: "aboutSection",
      benefitsBtn: "benefitsSection",
    };

    navLinks.forEach(link => {
      link.addEventListener("click", (e) => {
        if (link.id === 'logoutBtn') return; // Skip logout button
        
        navLinks.forEach(l => l.classList.remove("active"));
        link.classList.add("active");
        
        sections.forEach(section => section?.classList.remove("active"));
        
        const targetSection = document.getElementById(navBtnToSection[link.id]);
        if (targetSection) {
          targetSection.classList.add("active");
        }
        
        // Reset home section when clicking home
        if (link.id === 'homeBtn') {
          this.resetHomeSection();
        }
        
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  resetHomeSection() {
    const institutionSelector = document.querySelector(".institution-selector");
    const documentSection = document.getElementById("documentSection");
    const institutionCards = document.querySelectorAll(".institution-card");
    
    if (institutionSelector) institutionSelector.style.display = "block";
    if (documentSection) documentSection.classList.add("hidden");
    
    institutionCards.forEach(card => card.classList.remove("selected"));
    
    // Clear forms
    this.clearAllForms();
  }

  /* ==== INSTITUTION SELECTION ==== */
  setupInstitutionListeners() {
    const institutionCards = document.querySelectorAll(".institution-card");
    const documentSection = document.getElementById("documentSection");
    const institutionSelector = document.querySelector(".institution-selector");
    const institutionTitle = document.getElementById("institutionTitle");
    const institutionDescription = document.getElementById("institutionDescription");
    const documentTypeSelect = document.getElementById("documentType");

    const docTypes = {
      school: [
        { value: "academic_record", label: "Academic Record" },
        { value: "certificate", label: "Certificate" },
        { value: "attendance", label: "Attendance Data" },
        { value: "report_card", label: "Report Card" }
      ],
      college: [
        { value: "transcript", label: "Academic Transcript" },
        { value: "research", label: "Research Document" },
        { value: "degree", label: "Degree Certificate" },
        { value: "enrollment", label: "Enrollment Data" }
      ],
      bank: [
        { value: "account_statement", label: "Account Statement" },
        { value: "loan", label: "Loan Document" },
        { value: "kyc", label: "KYC Record" },
        { value: "transaction", label: "Transaction Record" }
      ],
      hospital: [
        { value: "medical_record", label: "Medical Record" },
        { value: "test_report", label: "Test Report" },
        { value: "prescription", label: "Prescription Data" },
        { value: "insurance", label: "Insurance Document" }
      ]
    };

    institutionCards.forEach(card => {
      card.addEventListener("click", () => {
        // Update UI
        institutionCards.forEach(c => c.classList.remove("selected"));
        card.classList.add("selected");
        
        // Show document section
        if (documentSection) {
          documentSection.classList.remove("hidden");
          documentSection.style.display = "block";
        }
        if (institutionSelector) {
          institutionSelector.style.display = "none";
        }
        
        // Update content
        const type = card.getAttribute("data-type");
        this.selectedInstitution = type;
        
        if (institutionTitle) {
          institutionTitle.textContent = card.querySelector("h3").textContent + " Document Management";
        }
        if (institutionDescription) {
          institutionDescription.textContent = card.querySelector("p").textContent;
        }
        
        // Populate document types
        if (documentTypeSelect && docTypes[type]) {
          documentTypeSelect.innerHTML = '<option value="">Select document type...</option>';
          docTypes[type].forEach(docType => {
            documentTypeSelect.innerHTML += `<option value="${docType.value}">${docType.label}</option>`;
          });
        }
      });
    });
  }

  /* ==== TAB SYSTEM ==== */
  setupTabListeners() {
    const embedTab = document.getElementById("embedTab");
    const extractTab = document.getElementById("extractTab");
    const embedSection = document.getElementById("embedSection");
    const extractSection = document.getElementById("extractSection");

    embedTab?.addEventListener("click", () => {
      embedTab.classList.add("active");
      extractTab?.classList.remove("active");
      embedSection?.classList.add("active");
      extractSection?.classList.remove("active");
    });

    extractTab?.addEventListener("click", () => {
      extractTab.classList.add("active");
      embedTab?.classList.remove("active");
      extractSection?.classList.add("active");
      embedSection?.classList.remove("active");
    });
  }

  /* ==== FILE MANAGEMENT ==== */
  setupFileListeners() {
    this.setupFileInput("coverImageInput", "coverImagePreview", "coverImageSelected");
    this.setupFileInput("encodedImageInput", "encodedImagePreview", "encodedImageSelected");
  }

  setupFileInput(inputId, previewId, selectedId) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    const selectedInfo = document.getElementById(selectedId);
    
    if (!input || !preview || !selectedInfo) return;

    // File selection
    input.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      // Validate file type
      if (!file.type.startsWith('image/')) {
        this.showMessage('Please select a valid image file', 'error');
        input.value = '';
        return;
      }

      // Validate file size (10MB max)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        this.showMessage('File size must be less than 10MB', 'error');
        input.value = '';
        return;
      }

      // Update UI
      selectedInfo.querySelector('.file-selected-name').textContent = file.name;
      selectedInfo.querySelector('.file-selected-size').textContent = this.formatFileSize(file.size);
      selectedInfo.classList.add('visible');

      // Show preview
      const reader = new FileReader();
      reader.onload = (e) => {
        preview.src = e.target.result;
        preview.classList.add("visible");
        
        // Calculate capacity for cover image
        if (inputId === 'coverImageInput') {
          this.calculateImageCapacity(file);
        }
      };
      reader.readAsDataURL(file);
    });

    // Remove file
    const removeBtn = selectedInfo.querySelector('.file-remove');
    removeBtn?.addEventListener("click", () => {
      input.value = '';
      preview.src = '';
      preview.classList.remove('visible');
      selectedInfo.classList.remove('visible');
      
      if (inputId === 'coverImageInput') {
        this.resetCapacityInfo();
      }
    });
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  calculateImageCapacity(file) {
    const img = new Image();
    img.onload = () => {
      // LSB steganography capacity: width * height * 3 channels / 8 bits
      const capacity = Math.floor(img.width * img.height * 3 / 8);
      
      const docMaxCharsLabel = document.getElementById("docMaxChars");
      const capacityInfo = document.querySelector(".capacity-info");
      
      if (docMaxCharsLabel) docMaxCharsLabel.textContent = capacity;
      if (capacityInfo) {
        capacityInfo.textContent = `Approximate hidden data capacity: ${capacity.toLocaleString()} characters`;
      }
      
      this.updateDocumentCounter();
    };
    img.src = URL.createObjectURL(file);
  }

  resetCapacityInfo() {
    const docMaxCharsLabel = document.getElementById("docMaxChars");
    const capacityInfo = document.querySelector(".capacity-info");
    
    if (docMaxCharsLabel) docMaxCharsLabel.textContent = "0";
    if (capacityInfo) capacityInfo.textContent = "Select an image to see capacity limits";
    
    this.updateDocumentCounter();
  }

  /* ==== FORM VALIDATION ==== */
  setupFormValidation() {
    // Document counter
    const documentData = document.getElementById("documentData");
    documentData?.addEventListener("input", () => this.updateDocumentCounter());

    // Password matching
    const accessPassword = document.getElementById("accessPassword");
    const confirmPassword = document.getElementById("confirmPassword");
    
    accessPassword?.addEventListener("input", () => this.checkPasswordMatch());
    confirmPassword?.addEventListener("input", () => this.checkPasswordMatch());

    // Initial states
    this.updateDocumentCounter();
    this.checkPasswordMatch();
  }

  updateDocumentCounter() {
    const documentData = document.getElementById("documentData");
    const docCharCount = document.getElementById("docCharCount");
    const docSize = document.getElementById("docSize");
    const docMaxCharsLabel = document.getElementById("docMaxChars");
    const counterBox = document.querySelector(".document-counter");
    
    if (!documentData || !docCharCount || !docSize) return;

    const text = documentData.value;
    const charCount = text.length;
    const sizeInBytes = new Blob([text]).size;
    const maxChars = parseInt(docMaxCharsLabel?.textContent || "0");

    // Update displays
    docCharCount.textContent = charCount.toLocaleString();
    docSize.textContent = (sizeInBytes / 1024).toFixed(2) + " KB";

    // Update counter styling
    if (counterBox) {
      counterBox.classList.remove("valid", "warning", "error");
      
      if (maxChars === 0) {
        counterBox.classList.add("info");
      } else if (charCount > maxChars) {
        counterBox.classList.add("error");
      } else if (charCount > maxChars * 0.85) {
        counterBox.classList.add("warning");
      } else {
        counterBox.classList.add("valid");
      }
    }
  }

  checkPasswordMatch() {
    const accessPassword = document.getElementById("accessPassword");
    const confirmPassword = document.getElementById("confirmPassword");
    const passwordMatchDiv = document.getElementById("passwordMatch");
    
    if (!accessPassword || !confirmPassword || !passwordMatchDiv) return;

    const pass1 = accessPassword.value;
    const pass2 = confirmPassword.value;

    if (!pass1 && !pass2) {
      passwordMatchDiv.textContent = "";
      passwordMatchDiv.classList.remove("valid", "invalid");
      return;
    }

    if (pass1 && pass2) {
      if (pass1 === pass2) {
        passwordMatchDiv.textContent = "✅ Passwords match";
        passwordMatchDiv.classList.add("valid");
        passwordMatchDiv.classList.remove("invalid");
      } else {
        passwordMatchDiv.textContent = "❌ Passwords do not match";
        passwordMatchDiv.classList.add("invalid");
        passwordMatchDiv.classList.remove("valid");
      }
    }
  }

  /* ==== DOCUMENT PROCESSING ==== */
  setupDocumentProcessing() {
    const embedBtn = document.getElementById("embedBtn");
    const extractBtn = document.getElementById("extractBtn");

    embedBtn?.addEventListener("click", () => this.handleEmbed());
    extractBtn?.addEventListener("click", () => this.handleExtract());

    // Download and copy buttons
    const downloadBtn = document.getElementById("downloadBtn");
    const copyBtn = document.getElementById("copyBtn");

    downloadBtn?.addEventListener("click", () => this.downloadExtractedData());
    copyBtn?.addEventListener("click", () => this.copyExtractedData());
  }

  async handleEmbed() {
    if (!this.validateEmbedForm()) return;

    const embedBtn = document.getElementById("embedBtn");
    const progressBar = document.getElementById("embedProgress");
    const resultDiv = document.getElementById("embedResult");

    try {
      // Show progress
      embedBtn.disabled = true;
      embedBtn.textContent = "🔄 Processing...";
      progressBar?.classList.add("visible");
      this.animateProgress("embedProgress");

      // Get form data
      const formData = this.getEmbedFormData();

      // Process embedding
      const result = await this.embedDocument(formData);

      if (result.success) {
        this.showResult(resultDiv, "Document successfully embedded in image! Click below to download.", "success");
        
        // Create download link
        const downloadLink = document.createElement('a');
        downloadLink.href = result.imageUrl;
        downloadLink.download = result.filename;
        downloadLink.textContent = "📥 Download Embedded Image";
        downloadLink.className = "btn outline";
        downloadLink.style.marginTop = "1rem";
        
        resultDiv.appendChild(downloadLink);
        
      } else {
        this.showResult(resultDiv, result.message || "Embedding failed", "error");
      }

    } catch (error) {
      console.error('Embed error:', error);
      this.showResult(resultDiv, "An error occurred during embedding", "error");
    } finally {
      embedBtn.disabled = false;
      embedBtn.textContent = "🔒 Embed Document in Image";
      progressBar?.classList.remove("visible");
    }
  }

  async handleExtract() {
    if (!this.validateExtractForm()) return;

    const extractBtn = document.getElementById("extractBtn");
    const progressBar = document.getElementById("extractProgress");
    const resultDiv = document.getElementById("extractResult");

    try {
      // Show progress
      extractBtn.disabled = true;
      extractBtn.textContent = "🔄 Extracting...";
      progressBar?.classList.add("visible");
      this.animateProgress("extractProgress");

      // Get form data
      const formData = this.getExtractFormData();

      // Process extraction
      const result = await this.extractDocument(formData);

      if (result.success) {
        this.showResult(resultDiv, "Document successfully extracted!", "success");
        this.displayExtractedDocument(result.data);
      } else {
        this.showResult(resultDiv, result.message || "Extraction failed", "error");
      }

    } catch (error) {
      console.error('Extract error:', error);
      this.showResult(resultDiv, "An error occurred during extraction", "error");
    } finally {
      extractBtn.disabled = false;
      extractBtn.textContent = "🔓 Extract Document Data";
      progressBar?.classList.remove("visible");
    }
  }

  validateEmbedForm() {
    const coverImage = document.getElementById("coverImageInput").files[0];
    const documentData = document.getElementById("documentData").value;
    const password = document.getElementById("accessPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const documentType = document.getElementById("documentType").value;

    if (!coverImage) {
      this.showMessage("Please select a cover image", "error");
      return false;
    }

    if (!documentData.trim()) {
      this.showMessage("Please enter document data", "error");
      return false;
    }

    if (!documentType) {
      this.showMessage("Please select a document type", "error");
      return false;
    }

    if (!password) {
      this.showMessage("Please enter an access password", "error");
      return false;
    }

    if (password !== confirmPassword) {
      this.showMessage("Passwords do not match", "error");
      return false;
    }

    if (password.length < 6) {
      this.showMessage("Password must be at least 6 characters long", "error");
      return false;
    }

    return true;
  }

  validateExtractForm() {
    const encodedImage = document.getElementById("encodedImageInput").files[0];
    const password = document.getElementById("extractPassword").value;

    if (!encodedImage) {
      this.showMessage("Please select an encoded image", "error");
      return false;
    }

    if (!password) {
      this.showMessage("Please enter the access password", "error");
      return false;
    }

    return true;
  }

  getEmbedFormData() {
    return {
      coverImage: document.getElementById("coverImageInput").files[0],
      documentData: document.getElementById("documentData").value,
      password: document.getElementById("accessPassword").value,
      documentType: document.getElementById("documentType").value,
      institutionType: this.selectedInstitution,
      userId: this.currentUser?.id
    };
  }

  getExtractFormData() {
    return {
      encodedImage: document.getElementById("encodedImageInput").files[0],
      password: document.getElementById("extractPassword").value,
      userId: this.currentUser?.id
    };
  }

  /* ==== REAL STEGANOGRAPHY IMPLEMENTATION ==== */
  
  // Simple XOR encryption for password protection
  encryptData(data, password) {
    let result = '';
    for (let i = 0; i < data.length; i++) {
      result += String.fromCharCode(data.charCodeAt(i) ^ password.charCodeAt(i % password.length));
    }
    return result;
  }

  decryptData(encryptedData, password) {
    return this.encryptData(encryptedData, password); // XOR is its own inverse
  }

  // Convert text to binary
  textToBinary(text) {
    return text.split('').map(char => 
      char.charCodeAt(0).toString(2).padStart(8, '0')
    ).join('');
  }

  // Convert binary to text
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

  async embedDocument(formData) {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        try {
          // Create data package
          const dataPackage = {
            documentType: formData.documentType,
            institutionType: formData.institutionType,
            timestamp: new Date().toISOString(),
            data: formData.documentData
          };

          const jsonData = JSON.stringify(dataPackage);
          
          // Encrypt the data
          const encryptedData = this.encryptData(jsonData, formData.password);
          
          // Add magic header and length
          const magicHeader = 'SDOC'; // SecureDoc magic header
          const dataLength = encryptedData.length.toString().padStart(8, '0');
          const fullData = magicHeader + dataLength + encryptedData;
          
          // Convert to binary
          const binaryData = this.textToBinary(fullData);
          
          // Get image data
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const pixels = imageData.data;
          
          // Check if we have enough capacity
          const maxCapacity = pixels.length / 4 * 3; // 3 channels per pixel (RGB, skip Alpha)
          if (binaryData.length > maxCapacity) {
            resolve({
              success: false,
              message: `Data too large. Need ${binaryData.length} bits but only ${maxCapacity} available.`
            });
            return;
          }

          // Embed binary data using LSB steganography
          let dataIndex = 0;
          for (let i = 0; i < pixels.length && dataIndex < binaryData.length; i += 4) {
            // Embed in RGB channels (skip Alpha)
            for (let channel = 0; channel < 3 && dataIndex < binaryData.length; channel++) {
              const pixelIndex = i + channel;
              const bit = binaryData[dataIndex];
              
              // Clear LSB and set new bit
              pixels[pixelIndex] = (pixels[pixelIndex] & 0xFE) | parseInt(bit);
              dataIndex++;
            }
          }

          // Add end marker
          const endMarker = this.textToBinary('END');
          for (let i = 0; i < endMarker.length && dataIndex < pixels.length; i++) {
            const pixelChannel = Math.floor(dataIndex / 3) * 4 + (dataIndex % 3);
            const bit = endMarker[i];
            pixels[pixelChannel] = (pixels[pixelChannel] & 0xFE) | parseInt(bit);
            dataIndex++;
          }

          // Put modified image data back
          ctx.putImageData(imageData, 0, 0);

          // Convert to blob and create download URL
          canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const filename = `embedded_${Date.now()}.png`;

            resolve({
              success: true,
              imageUrl: url,
              filename: filename,
              message: "Document embedded successfully"
            });
          }, 'image/png');

        } catch (error) {
          console.error('Embedding error:', error);
          resolve({
            success: false,
            message: "Embedding failed: " + error.message
          });
        }
      };

      img.onerror = () => {
        resolve({
          success: false,
          message: "Failed to load image"
        });
      };

      img.src = URL.createObjectURL(formData.coverImage);
    });
  }

  async extractDocument(formData) {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        try {
          // Get image data
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const pixels = imageData.data;

          // Extract binary data from LSB
          let binaryData = '';
          for (let i = 0; i < pixels.length; i += 4) {
            // Extract from RGB channels (skip Alpha)
            for (let channel = 0; channel < 3; channel++) {
              const pixelIndex = i + channel;
              const lsb = pixels[pixelIndex] & 1;
              binaryData += lsb;
            }
          }

          // Convert binary to text
          const extractedText = this.binaryToText(binaryData);

          // Check for magic header
          if (!extractedText.startsWith('SDOC')) {
            resolve({
              success: false,
              message: "No embedded document found or invalid format"
            });
            return;
          }

          // Extract data length
          const lengthStr = extractedText.substr(4, 8);
          const dataLength = parseInt(lengthStr);
          
          if (isNaN(dataLength) || dataLength <= 0) {
            resolve({
              success: false,
              message: "Invalid data format"
            });
            return;
          }

          // Extract encrypted data
          const encryptedData = extractedText.substr(12, dataLength);
          
          if (encryptedData.length !== dataLength) {
            resolve({
              success: false,
              message: "Data corruption detected"
            });
            return;
          }

          // Try to decrypt the data
          let decryptedData;
          try {
            decryptedData = this.decryptData(encryptedData, formData.password);
          } catch (error) {
            resolve({
              success: false,
              message: "Invalid password or data corruption"
            });
            return;
          }

          // Parse JSON data
          let dataPackage;
          try {
            dataPackage = JSON.parse(decryptedData);
          } catch (error) {
            resolve({
              success: false,
              message: "Invalid password - decryption failed"
            });
            return;
          }

          // Validate data package structure
          if (!dataPackage.data || !dataPackage.documentType) {
            resolve({
              success: false,
              message: "Invalid document format"
            });
            return;
          }

          resolve({
            success: true,
            data: {
              documentType: dataPackage.documentType,
              institutionType: dataPackage.institutionType,
              timestamp: dataPackage.timestamp,
              content: dataPackage.data
            },
            message: "Document extracted successfully"
          });

        } catch (error) {
          console.error('Extraction error:', error);
          resolve({
            success: false,
            message: "Extraction failed: " + error.message
          });
        }
      };

      img.onerror = () => {
        resolve({
          success: false,
          message: "Failed to load image"
        });
      };

      img.src = URL.createObjectURL(formData.encodedImage);
    });
  }

  displayExtractedDocument(data) {
    const outputDiv = document.getElementById("documentOutput");
    const docType = document.getElementById("docType");
    const docInstitution = document.getElementById("docInstitution");
    const docTimestamp = document.getElementById("docTimestamp");
    const extractedData = document.getElementById("extractedData");

    if (outputDiv) {
      outputDiv.classList.remove("hidden");
      
      if (docType) docType.textContent = data.documentType?.toUpperCase() || "UNKNOWN";
      if (docInstitution) docInstitution.textContent = data.institutionType?.toUpperCase() || "UNKNOWN";
      if (docTimestamp) docTimestamp.textContent = new Date(data.timestamp).toLocaleString();
      if (extractedData) extractedData.value = data.content || "";
    }
  }

  downloadExtractedData() {
    const extractedData = document.getElementById("extractedData");
    const docType = document.getElementById("docType");
    
    if (!extractedData?.value) {
      this.showMessage("No data to download", "error");
      return;
    }

    const content = extractedData.value;
    const filename = `extracted_${docType?.textContent || 'document'}_${Date.now()}.txt`;
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    this.showMessage("Document downloaded successfully", "success");
  }

  async copyExtractedData() {
    const extractedData = document.getElementById("extractedData");
    
    if (!extractedData?.value) {
      this.showMessage("No data to copy", "error");
      return;
    }

    try {
      await navigator.clipboard.writeText(extractedData.value);
      this.showMessage("Document data copied to clipboard", "success");
    } catch (error) {
      console.error("Copy failed:", error);
      this.showMessage("Failed to copy data", "error");
    }
  }

  /* ==== BATCH PROCESSING ==== */
  setupBatchProcessing() {
    const batchImages = document.getElementById("batchImages");
    const batchImagesList = document.getElementById("batchImagesList");
    const batchProcessBtn = document.getElementById("batchProcessBtn");

    batchImages?.addEventListener("change", (e) => {
      this.updateBatchFilesList(e.target.files);
    });

    batchProcessBtn?.addEventListener("click", () => this.handleBatchProcess());
  }

  updateBatchFilesList(files) {
    const batchImagesList = document.getElementById("batchImagesList");
    if (!batchImagesList) return;

    batchImagesList.innerHTML = '';

    Array.from(files).forEach((file, index) => {
      const item = document.createElement("div");
      item.className = "batch-file-item";
      item.innerHTML = `
        <div class="batch-file-info">
          <span class="batch-file-name">${file.name}</span>
          <span class="batch-file-size">${this.formatFileSize(file.size)}</span>
          <span class="batch-file-status" id="batch-status-${index}">Ready</span>
        </div>
        <div class="batch-file-actions">
          <button class="file-remove" onclick="app.removeBatchFile(${index})">×</button>
        </div>
      `;
      batchImagesList.appendChild(item);
    });
  }

  removeBatchFile(index) {
    const batchImages = document.getElementById("batchImages");
    if (!batchImages) return;

    const dt = new DataTransfer();
    const files = Array.from(batchImages.files);
    
    files.forEach((file, i) => {
      if (i !== index) dt.items.add(file);
    });
    
    batchImages.files = dt.files;
    this.updateBatchFilesList(batchImages.files);
  }

  async handleBatchProcess() {
    const batchImages = document.getElementById("batchImages");
    const batchPassword = document.getElementById("batchPassword");
    const batchProcessBtn = document.getElementById("batchProcessBtn");
    const batchResults = document.getElementById("batchResults");

    if (!batchImages?.files.length) {
      this.showMessage("Please select images to process", "error");
      return;
    }

    if (!batchPassword?.value) {
      this.showMessage("Please enter the extraction password", "error");
      return;
    }

    try {
      batchProcessBtn.disabled = true;
      batchProcessBtn.textContent = "Processing Batch...";
      
      const results = [];
      const files = Array.from(batchImages.files);

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const statusElement = document.getElementById(`batch-status-${i}`);
        
        try {
          if (statusElement) statusElement.textContent = "Processing...";
          
          const result = await this.extractDocument({
            encodedImage: file,
            password: batchPassword.value,
            userId: this.currentUser?.id
          });

          if (result.success) {
            results.push({ filename: file.name, success: true, data: result.data });
            if (statusElement) statusElement.textContent = "Complete";
          } else {
            results.push({ filename: file.name, success: false, error: result.message });
            if (statusElement) statusElement.textContent = "Failed";
          }
        } catch (error) {
          results.push({ filename: file.name, success: false, error: error.message });
          if (statusElement) statusElement.textContent = "Error";
        }
        
        // Small delay between processing
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      this.displayBatchResults(results);

    } catch (error) {
      console.error('Batch processing error:', error);
      this.showMessage("Batch processing failed", "error");
    } finally {
      batchProcessBtn.disabled = false;
      batchProcessBtn.textContent = "Process Batch";
    }
  }

  displayBatchResults(results) {
    const batchResults = document.getElementById("batchResults");
    if (!batchResults) return;

    const successCount = results.filter(r => r.success).length;
    const totalCount = results.length;

    let html = `
      <div class="batch-summary">
        <h4>Batch Processing Complete</h4>
        <p>Successfully processed ${successCount} out of ${totalCount} files</p>
      </div>
      <div class="batch-results-list">
    `;

    results.forEach((result, index) => {
      const statusClass = result.success ? 'success' : 'error';
      const statusIcon = result.success ? '✅' : '❌';
      
      html += `
        <div class="batch-result-item ${statusClass}">
          <div class="result-header">
            <span class="result-icon">${statusIcon}</span>
            <span class="result-filename">${result.filename}</span>
          </div>
          ${result.success ? 
            `<div class="result-actions">
              <button class="btn outline small" onclick="app.downloadBatchResult(${index}, '${result.filename}')">
                Download
              </button>
            </div>` : 
            `<div class="result-error">Error: ${result.error}</div>`
          }
        </div>
      `;
    });

    html += '</div>';
    batchResults.innerHTML = html;
    batchResults.classList.remove('hidden');

    // Store results for download
    this.batchResults = results;
  }

  downloadBatchResult(index, filename) {
    const result = this.batchResults?.[index];
    if (!result?.success) return;

    const content = result.data.content || "";
    const downloadFilename = `extracted_${filename}_${Date.now()}.txt`;
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* ==== UTILITY FUNCTIONS ==== */
  showMessage(message, type = 'info') {
    // Create or update a global message element
    let messageEl = document.getElementById('global-message');
    if (!messageEl) {
      messageEl = document.createElement('div');
      messageEl.id = 'global-message';
      messageEl.style.cssText = `
        position: fixed;
        top: 100px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 9999;
        padding: 1rem 2rem;
        border-radius: 8px;
        font-weight: 600;
        opacity: 0;
        transition: all 0.3s ease;
        max-width: 500px;
        text-align: center;
      `;
      document.body.appendChild(messageEl);
    }

    // Style based on type
    const styles = {
      success: 'background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: white;',
      error: 'background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%); color: white;',
      warning: 'background: linear-gradient(135deg, #fa709a 0%, #fee140 100%); color: #333;',
      info: 'background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white;'
    };

    messageEl.style.cssText += styles[type] || styles.info;
    messageEl.textContent = message;
    messageEl.style.opacity = '1';
    messageEl.style.transform = 'translateX(-50%) translateY(0)';

    // Auto hide after 4 seconds
    setTimeout(() => {
      messageEl.style.opacity = '0';
      messageEl.style.transform = 'translateX(-50%) translateY(-20px)';
    }, 4000);
  }

  showResult(element, message, type) {
    if (!element) return;
    
    element.textContent = message;
    element.className = `result ${type} visible`;
  }

  animateProgress(progressId) {
    const progressBar = document.getElementById(progressId);
    const progressFill = progressBar?.querySelector('.progress-fill');
    
    if (!progressFill) return;

    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 20;
      if (progress > 90) progress = 90;
      
      progressFill.style.width = progress + '%';
      
      if (progress >= 90) {
        clearInterval(interval);
        setTimeout(() => {
          progressFill.style.width = '100%';
        }, 500);
      }
    }, 200);
  }

  clearAllForms() {
    // Clear embed form
    const documentData = document.getElementById("documentData");
    const accessPassword = document.getElementById("accessPassword");
    const confirmPassword = document.getElementById("confirmPassword");
    const documentType = document.getElementById("documentType");
    
    if (documentData) documentData.value = "";
    if (accessPassword) accessPassword.value = "";
    if (confirmPassword) confirmPassword.value = "";
    if (documentType) documentType.selectedIndex = 0;

    // Clear extract form
    const extractPassword = document.getElementById("extractPassword");
    if (extractPassword) extractPassword.value = "";

    // Clear file inputs
    this.clearFileInput("coverImageInput", "coverImagePreview", "coverImageSelected");
    this.clearFileInput("encodedImageInput", "encodedImagePreview", "encodedImageSelected");

    // Clear batch processing
    const batchImages = document.getElementById("batchImages");
    const batchImagesList = document.getElementById("batchImagesList");
    const batchPassword = document.getElementById("batchPassword");
    const batchResults = document.getElementById("batchResults");

    if (batchImages) batchImages.value = "";
    if (batchImagesList) batchImagesList.innerHTML = "";
    if (batchPassword) batchPassword.value = "";
    if (batchResults) batchResults.classList.add("hidden");

    // Clear results
    const embedResult = document.getElementById("embedResult");
    const extractResult = document.getElementById("extractResult");
    const documentOutput = document.getElementById("documentOutput");

    if (embedResult) embedResult.classList.remove("visible");
    if (extractResult) extractResult.classList.remove("visible");
    if (documentOutput) documentOutput.classList.add("hidden");

    // Reset counters
    this.resetCapacityInfo();
    this.updateDocumentCounter();
    this.checkPasswordMatch();
  }

  clearFileInput(inputId, previewId, selectedId) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    const selectedInfo = document.getElementById(selectedId);

    if (input) input.value = "";
    if (preview) {
      preview.src = "";
      preview.classList.remove("visible");
    }
    if (selectedInfo) selectedInfo.classList.remove("visible");
  }

  /* ==== API INTEGRATION FOR FUTURE USE ==== */
  async logDocumentAccess(documentId, accessType, success, errorMessage = null) {
    try {
      await fetch(`${this.apiBaseUrl}/documents/log-access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.currentToken}`
        },
        body: JSON.stringify({
          documentId,
          accessType,
          success,
          errorMessage,
          timestamp: new Date().toISOString()
        })
      });
    } catch (error) {
      console.warn('Failed to log document access:', error);
    }
  }

  async getUserStats() {
    try {
      const response = await fetch(`${this.apiBaseUrl}/users/stats`, {
        headers: {
          'Authorization': `Bearer ${this.currentToken}`
        }
      });
      return await response.json();
    } catch (error) {
      console.warn('Failed to fetch user stats:', error);
      return null;
    }
  }

  async getDocumentHistory() {
    try {
      const response = await fetch(`${this.apiBaseUrl}/documents/history`, {
        headers: {
          'Authorization': `Bearer ${this.currentToken}`
        }
      });
      return await response.json();
    } catch (error) {
      console.warn('Failed to fetch document history:', error);
      return null;
    }
  }

  /* ==== SECURITY FEATURES ==== */
  trackFailedAttempt(identifier, attemptType = 'extraction') {
    const key = `${identifier}_${attemptType}`;
    const attempts = this.attemptsCounts.get(key) || 0;
    const newAttempts = attempts + 1;
    
    this.attemptsCounts.set(key, newAttempts);
    
    if (newAttempts >= this.maxAttempts) {
      this.showMessage(`Maximum attempts reached for ${attemptType}. Please try again later.`, 'error');
      return false;
    }
    
    this.showMessage(`Invalid password. ${this.maxAttempts - newAttempts} attempts remaining.`, 'warning');
    return true;
  }

  resetAttempts(identifier, attemptType = 'extraction') {
    const key = `${identifier}_${attemptType}`;
    this.attemptsCounts.delete(key);
  }

  /* ==== THEME MANAGEMENT ==== */
  initTheme() {
    try {
      // Check for saved theme preference or default to light mode
      const savedTheme = localStorage.getItem('securedoc-theme') || 'light';
      this.setTheme(savedTheme, false); // false = no transition on init
    } catch (error) {
      console.warn('Could not access localStorage for theme:', error);
      this.setTheme('light', false);
    }
  }

  setupThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.toggleTheme();
      });
    }
  }

  toggleTheme() {
    try {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
      const newTheme = currentTheme === 'light' ? 'dark' : 'light';
      this.setTheme(newTheme, true); // true = with transition
    } catch (error) {
      console.error('Error toggling theme:', error);
    }
  }

  setTheme(theme, withTransition = true) {
    try {
      // Set the theme attribute
      document.documentElement.setAttribute('data-theme', theme);
      
      // Save to localStorage only if it's available
      if (typeof Storage !== 'undefined') {
        localStorage.setItem('securedoc-theme', theme);
      }
      
      // Update theme icon
      const themeIcon = document.querySelector('.theme-icon');
      if (themeIcon) {
        themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
      }
      
      // Add smooth transition effect only if requested
      if (withTransition) {
        document.body.style.transition = 'background-color 0.3s ease, color 0.3s ease';
        setTimeout(() => {
          document.body.style.transition = '';
        }, 300);
      }
    } catch (error) {
      console.error('Error setting theme:', error);
    }
  }

  /* ==== INITIALIZATION AND CLEANUP ==== */
  destroy() {
    // Clean up event listeners and resources
    this.attemptsCounts.clear();
    this.batchResults = null;
    
    // Remove global message element
    const messageEl = document.getElementById('global-message');
    if (messageEl) messageEl.remove();
  }
}

// Initialize the app when DOM is loaded
let app;

// Prevent multiple initializations
if (!window.secureDocInitialized) {
  document.addEventListener('DOMContentLoaded', () => {
    if (!app) {
      app = new SecureDocApp();
      window.secureDocInitialized = true;
    }
  });

  // Clean up on page unload
  window.addEventListener('beforeunload', () => {
    if (app) {
      app.destroy();
      app = null;
      window.secureDocInitialized = false;
    }
  });
}

// Export for module usage (optional)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SecureDocApp;
}