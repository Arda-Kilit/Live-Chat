// ========================================
// AUTHENTICATION - SuperChat
// ========================================

let authInitialized = false;

/**
 * Initialize authentication
 */
async function initAuth() {
    if (authInitialized) return;
    authInitialized = true;

    console.log('initAuth called');

    // Önce storage'ın hazır olmasını bekle
    await storage.init();

    // Önce localStorage'dan kullanıcıyı kontrol et
    const savedUser = storage.getCurrentUser();
    const token = localStorage.getItem('auth_token');

    console.log('Saved user:', savedUser);
    console.log('Token exists:', !!token);

    if (savedUser && token) {
        // Kullanıcı zaten giriş yapmış
        console.log('User already logged in:', savedUser.fullname);

        // Kullanıcıyı çevrimiçi olarak güncelle
        await storage.updateUser(savedUser.id, { online: true, lastSeen: new Date() });

        // UI'ı güncelle
        updateUserInterface();
        showChatScreen();
        await loadChats();
        updateStats();
        startOnlineStatusUpdater();

        // WebSocket bağlantısını dene (backend varsa)
        if (api && api.isBackendAvailable && api.isBackendAvailable()) {
            api.connectWebSocket(token);
        }
    } else {
        // Kullanıcı giriş yapmamış
        console.log('No logged in user found');
        showAuthScreen();
    }
}

/**
 * Show auth screen
 */
function showAuthScreen() {
    const authScreen = document.getElementById('authScreen');
    const appScreen = document.getElementById('appScreen');
    const loadingScreen = document.getElementById('loadingScreen');

    if (authScreen) authScreen.classList.add('active');
    if (appScreen) appScreen.classList.remove('active');
    if (loadingScreen) loadingScreen.classList.add('hide');
}

/**
 * Show main app screen
 */
function showChatScreen() {
    const authScreen = document.getElementById('authScreen');
    const appScreen = document.getElementById('appScreen');
    const loadingScreen = document.getElementById('loadingScreen');

    if (authScreen) authScreen.classList.remove('active');
    if (appScreen) appScreen.classList.add('active');
    if (loadingScreen) loadingScreen.classList.add('hide');

    updateUserInterface();
    loadChats();
    updateStats();
    startOnlineStatusUpdater();
    requestNotificationPermission();
}

/**
 * Login function
 */
async function login() {
    const emailOrUsername = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value;

    if (!emailOrUsername || !password) {
        showToast('Lütfen e-posta/kullanıcı adı ve şifre girin', 'error');
        return;
    }

    try {
        // Storage'ın hazır olmasını bekle
        await storage.init();

        // Kullanıcıyı bul - async versiyonunu kullan
        const users = await storage.getUsers();
        const user = users.find(u => (u.email === emailOrUsername || u.username === emailOrUsername));

        if (!user) {
            showToast('Kullanıcı bulunamadı', 'error');
            return;
        }

        // Şifre kontrolü (hash'li versiyon için)
        let passwordMatch = false;

        // Eğer şifre hash'li ise hash kontrolü yap
        if (user.password && user.password.length === 64) {
            // Hash'li şifre kontrolü
            const hashedInput = await storage.hashPassword(password);
            passwordMatch = hashedInput === user.password;
        } else {
            // Düz metin şifre kontrolü (eski kullanıcılar için)
            passwordMatch = user.password === password;
        }

        if (!passwordMatch) {
            showToast('Şifre hatalı', 'error');
            return;
        }

        // Kullanıcıyı güncelle ve kaydet
        await storage.updateUser(user.id, { online: true, lastSeen: new Date() });

        // Kullanıcıyı current user olarak kaydet
        storage.setCurrentUser(user);

        // Demo token kaydet
        localStorage.setItem('auth_token', 'demo-token-' + Date.now());

        showToast(`Hoş geldiniz, ${user.fullname}!`, 'success');
        playSound('notification');

        showChatScreen();
        updateUserInterface();
        await loadChats();
        updateStats();

    } catch (error) {
        console.error('Login error:', error);
        showToast(error.message || 'Giriş başarısız', 'error');
    }
}

/**
 * Register function - DÜZELTİLMİŞ VERSİYON
 */
async function register() {
    const fullname = document.getElementById('regFullname')?.value.trim();
    const username = document.getElementById('regUsername')?.value.trim();
    const email = document.getElementById('regEmail')?.value.trim();
    const phone = document.getElementById('regPhone')?.value.trim();
    const password = document.getElementById('regPassword')?.value;
    const confirmPassword = document.getElementById('regConfirmPassword')?.value;
    const acceptTerms = document.getElementById('acceptTerms')?.checked;

    console.log('Register attempt with:', { fullname, username, email, phone, passwordLength: password?.length });

    // Validation
    if (!fullname) {
        showToast('Lütfen ad soyad girin', 'error');
        return;
    }
    if (!username) {
        showToast('Lütfen kullanıcı adı girin', 'error');
        return;
    }
    if (!email) {
        showToast('Lütfen e-posta adresi girin', 'error');
        return;
    }
    if (!phone) {
        showToast('Lütfen telefon numarası girin', 'error');
        return;
    }
    if (!password) {
        showToast('Lütfen şifre girin', 'error');
        return;
    }
    if (password !== confirmPassword) {
        showToast('Şifreler eşleşmiyor', 'error');
        return;
    }
    if (password.length < 6) {
        showToast('Şifre en az 6 karakter olmalıdır', 'error');
        return;
    }
    if (!acceptTerms) {
        showToast('Kullanım koşullarını kabul etmelisiniz', 'error');
        return;
    }
    if (!isValidEmail(email)) {
        showToast('Geçerli bir e-posta adresi girin', 'error');
        return;
    }

    try {
        // Storage'ın hazır olmasını bekle
        await storage.init();

        // Kullanıcıları al (async)
        const users = await storage.getUsers();

        // Kullanıcı adı kontrolü
        const existingUsername = users.find(u => u.username === username);
        if (existingUsername) {
            showToast('Bu kullanıcı adı zaten alınmış', 'error');
            return;
        }

        // Email kontrolü
        const existingEmail = users.find(u => u.email === email);
        if (existingEmail) {
            showToast('Bu e-posta adresi zaten kayıtlı', 'error');
            return;
        }

        // Yeni kullanıcı oluştur (hash'li şifre ile)
        const hashedPassword = await storage.hashPassword(password);

        const newUser = {
            id: generateId(),
            fullname: fullname,
            username: username,
            email: email,
            phone: phone,
            password: hashedPassword,  // Hash'lenmiş şifre
            avatar: null,
            bio: 'Merhaba! SuperChat kullanıcısıyım.',
            online: false,
            lastSeen: new Date(),
            createdAt: new Date()
        };

        // Kullanıcıyı kaydet
        if (storage.useLocalStorage) {
            const currentUsers = await storage.getUsers();
            currentUsers.push(newUser);
            localStorage.setItem('superchat_users', JSON.stringify(currentUsers));
        } else {
            await storage.addUserToDB(newUser);
        }

        console.log('Yeni kullanıcı oluşturuldu:', newUser.username);

        showToast('Kayıt başarılı! Şimdi giriş yapabilirsiniz.', 'success');
        playSound('notification');

        // Formu temizle
        document.getElementById('regFullname').value = '';
        document.getElementById('regUsername').value = '';
        document.getElementById('regEmail').value = '';
        document.getElementById('regPhone').value = '';
        document.getElementById('regPassword').value = '';
        document.getElementById('regConfirmPassword').value = '';
        document.getElementById('acceptTerms').checked = false;

        // Giriş ekranına geç ve email'i doldur
        switchAuthTab('login');
        const loginEmailInput = document.getElementById('loginEmail');
        if (loginEmailInput) {
            loginEmailInput.value = email;
        }
        const loginPasswordInput = document.getElementById('loginPassword');
        if (loginPasswordInput) {
            loginPasswordInput.focus();
        }

    } catch (error) {
        console.error('Register error:', error);
        showToast(error.message || 'Kayıt başarısız', 'error');
    }
}

/**
 * Logout function
 */
async function logout() {
    console.log('Logout function called');

    // Mevcut kullanıcıyı al
    const currentUser = storage.getCurrentUser();

    if (currentUser) {
        // Kullanıcıyı çevrimdışı olarak işaretle
        await storage.updateUser(currentUser.id, {
            online: false,
            lastSeen: new Date()
        });
        console.log('User marked as offline:', currentUser.fullname);
    }

    // Tüm oturum verilerini temizle
    storage.clearSession();
    localStorage.removeItem('auth_token');
    localStorage.removeItem('superchat_current_user');

    // Global değişkenleri sıfırla
    if (typeof currentChat !== 'undefined') {
        window.currentChat = null;
    }
    if (typeof currentUser !== 'undefined') {
        window.currentUser = null;
    }

    // Chat değişkenlerini sıfırla
    if (typeof window.currentReplyTo !== 'undefined') {
        window.currentReplyTo = null;
    }
    if (typeof window.typingTimeout !== 'undefined') {
        clearTimeout(window.typingTimeout);
        window.typingTimeout = null;
    }
    if (typeof window.messagePollingInterval !== 'undefined' && window.messagePollingInterval) {
        clearInterval(window.messagePollingInterval);
        window.messagePollingInterval = null;
    }

    // WebSocket bağlantısını kapat (varsa)
    if (api && api.socket && api.socket.readyState === WebSocket.OPEN) {
        api.socket.close();
    }

    // UI'ı güncelle
    showAuthScreen();

    // Çıkış mesajı göster
    showToast('Başarıyla çıkış yapıldı', 'success');

    console.log('Logout completed successfully');
}

/**
 * Forgot password
 */
function forgotPassword() {
    const email = prompt('Kayıtlı e-posta adresinizi girin:');
    if (!email) return;

    // Async olarak kontrol et
    storage.getUsers().then(users => {
        const user = users.find(u => u.email === email);
        if (user) {
            showToast(`Şifre sıfırlama bağlantısı ${email} adresine gönderildi`, 'success');
        } else {
            showToast('Bu e-posta adresi kayıtlı değil', 'error');
        }
    }).catch(() => {
        showToast('Bir hata oluştu', 'error');
    });
}

/**
 * Switch auth tabs
 */
function switchAuthTab(tab) {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const tabs = document.querySelectorAll('.auth-tab');

    if (tab === 'login') {
        if (loginForm) loginForm.classList.add('active');
        if (registerForm) registerForm.classList.remove('active');
        if (tabs[0]) tabs[0].classList.add('active');
        if (tabs[1]) tabs[1].classList.remove('active');
    } else {
        if (loginForm) loginForm.classList.remove('active');
        if (registerForm) registerForm.classList.add('active');
        if (tabs[0]) tabs[0].classList.remove('active');
        if (tabs[1]) tabs[1].classList.add('active');
    }
}

/**
 * Toggle password visibility
 */
function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;

    const icon = input.parentElement?.querySelector('.toggle-password i');
    const isPassword = input.type === 'password';

    input.type = isPassword ? 'text' : 'password';

    if (icon) {
        icon.classList.remove(isPassword ? 'fa-eye' : 'fa-eye-slash');
        icon.classList.add(isPassword ? 'fa-eye-slash' : 'fa-eye');
    }
}

/**
 * Update user interface with current user data
 */
function updateUserInterface() {
    const user = storage.getCurrentUser();
    if (!user) return;

    // Sidebar
    const sidebarName = document.getElementById('sidebarName');
    if (sidebarName) sidebarName.textContent = user.fullname;

    const sidebarAvatar = document.getElementById('sidebarAvatar');
    if (sidebarAvatar) sidebarAvatar.src = user.avatar || getDefaultAvatar(user.fullname);

    const sidebarStatus = document.getElementById('sidebarStatus');
    if (sidebarStatus) sidebarStatus.textContent = 'Çevrimiçi';

    // Welcome
    const welcomeSpan = document.getElementById('welcomeName');
    if (welcomeSpan) welcomeSpan.textContent = user.fullname.split(' ')[0];

    // Settings modal
    const settingsAvatar = document.getElementById('settingsAvatar');
    if (settingsAvatar) settingsAvatar.src = user.avatar || getDefaultAvatar(user.fullname);

    const settingsFullname = document.getElementById('settingsFullname');
    if (settingsFullname) settingsFullname.value = user.fullname;

    const settingsUsername = document.getElementById('settingsUsername');
    if (settingsUsername) settingsUsername.value = user.username;

    const settingsEmail = document.getElementById('settingsEmail');
    if (settingsEmail) settingsEmail.value = user.email;

    const settingsPhone = document.getElementById('settingsPhone');
    if (settingsPhone) settingsPhone.value = user.phone;

    const settingsBio = document.getElementById('settingsBio');
    if (settingsBio) settingsBio.value = user.bio || '';

    // Settings toggles
    const settings = storage.getSettings();
    const notificationsToggle = document.getElementById('notificationsToggle');
    if (notificationsToggle) notificationsToggle.checked = settings.notificationsEnabled;

    const soundToggle = document.getElementById('soundToggle');
    if (soundToggle) soundToggle.checked = settings.soundEnabled;

    const lastSeenToggle = document.getElementById('lastSeenToggle');
    if (lastSeenToggle) lastSeenToggle.checked = settings.lastSeenEnabled;

    const profilePhotoToggle = document.getElementById('profilePhotoToggle');
    if (profilePhotoToggle) profilePhotoToggle.checked = settings.profilePhotoEnabled;
}

/**
 * Update profile
 */
async function updateProfile() {
    const user = storage.getCurrentUser();
    if (!user) return;

    const fullname = document.getElementById('settingsFullname')?.value.trim();
    const username = document.getElementById('settingsUsername')?.value.trim();
    const email = document.getElementById('settingsEmail')?.value.trim();
    const phone = document.getElementById('settingsPhone')?.value.trim();
    const bio = document.getElementById('settingsBio')?.value;

    if (!fullname || !username || !email || !phone) {
        showToast('Zorunlu alanları doldurun', 'error');
        return;
    }

    try {
        const users = await storage.getUsers();

        // Kullanıcı adı kontrolü
        if (username !== user.username) {
            const existing = users.find(u => u.username === username && u.id !== user.id);
            if (existing) {
                showToast('Bu kullanıcı adı kullanımda', 'error');
                return;
            }
        }

        // Email kontrolü
        if (email !== user.email) {
            const existing = users.find(u => u.email === email && u.id !== user.id);
            if (existing) {
                showToast('Bu e-posta adresi kullanımda', 'error');
                return;
            }
        }

        const updatedUser = await storage.updateUser(user.id, {
            fullname,
            username,
            email,
            phone,
            bio
        });

        storage.setCurrentUser(updatedUser);
        updateUserInterface();
        closeModal(document.getElementById('settingsModal'));
        showToast('Profil güncellendi', 'success');
        await loadChats();
    } catch (error) {
        console.error('Update profile error:', error);
        showToast('Güncelleme başarısız', 'error');
    }
}

/**
 * Change profile picture
 */
async function changeProfilePicture() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';

    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            showToast('Dosya boyutu 5MB\'dan küçük olmalıdır', 'error');
            return;
        }

        const base64 = await blobToBase64(file);
        const user = storage.getCurrentUser();
        const updatedUser = await storage.updateUser(user.id, { avatar: base64 });
        storage.setCurrentUser(updatedUser);
        updateUserInterface();
        showToast('Profil fotoğrafı güncellendi', 'success');
    };

    input.click();
}

/**
 * Update stats in UI
 */
async function updateStats() {
    const user = storage.getCurrentUser();
    if (!user) return;

    try {
        const users = await storage.getUsers();
        const chats = await storage.getChats();

        const totalContacts = users.filter(u => u.id !== user.id).length;
        const totalContactsEl = document.getElementById('totalContacts');
        if (totalContactsEl) totalContactsEl.textContent = totalContacts;

        const totalGroups = chats.filter(c => c.type === 'group').length;
        const totalGroupsEl = document.getElementById('totalGroups');
        if (totalGroupsEl) totalGroupsEl.textContent = totalGroups;

        let unreadCount = 0;
        for (const chat of chats) {
            const chatMessages = await storage.getChatMessages(chat.id);
            unreadCount += chatMessages.filter(m => m.senderId !== user.id && !m.read).length;
        }
        const unreadCountEl = document.getElementById('unreadCount');
        if (unreadCountEl) unreadCountEl.textContent = unreadCount;
    } catch (error) {
        console.error('Update stats error:', error);
    }
}

/**
 * Start online status updater
 */
function startOnlineStatusUpdater() {
    setInterval(async () => {
        const user = storage.getCurrentUser();
        if (user) {
            await storage.updateUser(user.id, { online: true, lastSeen: new Date() });
        }
    }, 30000);
}

/**
 * Save settings
 */
function saveSettings() {
    const settings = {
        notificationsEnabled: document.getElementById('notificationsToggle')?.checked ?? true,
        soundEnabled: document.getElementById('soundToggle')?.checked ?? true,
        lastSeenEnabled: document.getElementById('lastSeenToggle')?.checked ?? true,
        profilePhotoEnabled: document.getElementById('profilePhotoToggle')?.checked ?? true,
        theme: document.body.getAttribute('data-theme') || 'light'
    };
    storage.saveSettings(settings);
    localStorage.setItem('soundEnabled', settings.soundEnabled);
    localStorage.setItem('notificationsEnabled', settings.notificationsEnabled);
    showToast('Ayarlar kaydedildi', 'success');
}

/**
 * Change theme
 */
function changeTheme(theme) {
    const themeLink = document.getElementById('theme-style');
    if (themeLink) {
        themeLink.href = `css/themes/${theme}.css`;
    }
    document.body.setAttribute('data-theme', theme);

    const settings = storage.getSettings();
    settings.theme = theme;
    storage.saveSettings(settings);
    localStorage.setItem('superchat_theme', theme);

    const themeNames = { light: 'Açık', dark: 'Koyu', midnight: 'Gece Yarısı', ocean: 'Okyanus', sunset: 'Gün Batımı' };
    showToast(`Tema: ${themeNames[theme] || theme}`, 'success');
}

/**
 * Load theme from storage
 */
function loadTheme() {
    const settings = storage.getSettings();
    const savedTheme = settings.theme || localStorage.getItem('superchat_theme') || 'light';

    const themeLink = document.getElementById('theme-style');
    if (themeLink) {
        themeLink.href = `css/themes/${savedTheme}.css`;
    }
    document.body.setAttribute('data-theme', savedTheme);

    if (settings.theme !== savedTheme) {
        settings.theme = savedTheme;
        storage.saveSettings(settings);
    }
}

/**
 * Close modal
 */
function closeModal(modal) {
    if (modal) modal.classList.remove('active');
}

// ========================================
// SYNC VERSIONS FOR UI (Promise olmayan)
// ========================================

// UI için senkron versiyonlar (storage içinde localStorage kullanılıyorsa)
storage.getUserByIdSync = (id) => {
    if (storage.useLocalStorage) {
        const users = JSON.parse(localStorage.getItem('superchat_users') || '[]');
        return users.find(u => u.id === id);
    }
    return null;
};

storage.getUsersSync = () => {
    if (storage.useLocalStorage) {
        return JSON.parse(localStorage.getItem('superchat_users') || '[]');
    }
    return [];
};

storage.getGroupByIdSync = (id) => {
    if (storage.useLocalStorage) {
        const groups = JSON.parse(localStorage.getItem('superchat_groups') || '{}');
        return groups[id];
    }
    return null;
};

storage.getChatMessagesSync = (chatId) => {
    if (storage.useLocalStorage) {
        const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
        return messages[chatId] || [];
    }
    return [];
};

// ========================================
// EVENT LISTENERS
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    console.log('DOMContentLoaded - Setting up auth event listeners');

    // Önce temayı yükle
    loadTheme();

    // Login button
    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) {
        loginBtn.addEventListener('click', (e) => {
            e.preventDefault();
            login();
        });
    }

    // Register button
    const registerBtn = document.getElementById('registerBtn');
    if (registerBtn) {
        registerBtn.addEventListener('click', (e) => {
            e.preventDefault();
            register();
        });
    }

    // Auth tabs
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.getAttribute('data-tab');
            if (tabName) switchAuthTab(tabName);
        });
    });

    // Forgot password
    const forgotBtn = document.getElementById('forgotPasswordBtn');
    if (forgotBtn) {
        forgotBtn.addEventListener('click', (e) => {
            e.preventDefault();
            forgotPassword();
        });
    }

    // Toggle password buttons
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            if (targetId) togglePassword(targetId);
        });
    });

    // Save profile
    const saveProfileBtn = document.getElementById('saveProfileBtn');
    if (saveProfileBtn) saveProfileBtn.addEventListener('click', updateProfile);

    // Change avatar
    const changeAvatarBtn = document.getElementById('changeAvatarBtn');
    if (changeAvatarBtn) changeAvatarBtn.addEventListener('click', changeProfilePicture);

    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    }

    // Theme toggle
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const dropdown = document.getElementById('themeDropdown');
            if (dropdown) dropdown.classList.toggle('show');
        });
    }

    // Theme options
    document.querySelectorAll('.theme-option').forEach(option => {
        option.addEventListener('click', () => {
            const theme = option.getAttribute('data-theme');
            if (theme) changeTheme(theme);
            const dropdown = document.getElementById('themeDropdown');
            if (dropdown) dropdown.classList.remove('show');
        });
    });

    // Enter key on login
    const loginPassword = document.getElementById('loginPassword');
    if (loginPassword) {
        loginPassword.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') login();
        });
    }

    const loginEmail = document.getElementById('loginEmail');
    if (loginEmail) {
        loginEmail.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') login();
        });
    }

    // Enter key on register
    const regConfirmPassword = document.getElementById('regConfirmPassword');
    if (regConfirmPassword) {
        regConfirmPassword.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') register();
        });
    }

    // Save settings button
    const saveSettingsBtn = document.getElementById('saveSettingsBtn');
    if (saveSettingsBtn) saveSettingsBtn.addEventListener('click', saveSettings);

    // Initialize auth
    initAuth();
});

// Expose global functions
window.switchAuthTab = switchAuthTab;
window.togglePassword = togglePassword;
window.changeTheme = changeTheme;
window.closeModal = closeModal;
window.updateProfile = updateProfile;
window.changeProfilePicture = changeProfilePicture;
window.saveSettings = saveSettings;
window.logout = logout;