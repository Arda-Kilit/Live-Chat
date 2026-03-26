async function initAuth() {
    const user = storage.getCurrentUser();
    if (user) {
        await storage.updateUser(user.id, { online: true, lastSeen: new Date() });
        showMainScreen();
        updateUserUI();
        await loadChats();
        startStatusUpdater();
    } else {
        showAuthScreen();
    }
}

function showAuthScreen() {
    document.getElementById('authScreen').classList.add('active');
    document.getElementById('appScreen').classList.remove('active');
    document.getElementById('loadingScreen').classList.add('hide');
}

function showMainScreen() {
    document.getElementById('authScreen').classList.remove('active');
    document.getElementById('appScreen').classList.add('active');
    document.getElementById('loadingScreen').classList.add('hide');
}

async function login() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) {
        showToast('Lütfen tüm alanları doldurun', 'error');
        return;
    }

    const users = await storage.getUsers();
    const user = users.find(u => u.email === email || u.username === email);

    if (!user) {
        showToast('Kullanıcı bulunamadı', 'error');
        return;
    }

    if (user.password !== password) {
        showToast('Şifre hatalı', 'error');
        return;
    }

    await storage.updateUser(user.id, { online: true, lastSeen: new Date() });
    storage.setCurrentUser(user);

    showToast(`Hoş geldiniz, ${user.fullname}!`, 'success');
    playSound('notification');

    showMainScreen();
    updateUserUI();
    await loadChats();
    startStatusUpdater();
}

async function register() {
    const fullname = document.getElementById('regFullname').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regConfirmPassword').value;

    if (!fullname || !username || !email || !phone || !password) {
        showToast('Tüm alanları doldurun', 'error');
        return;
    }

    if (password !== confirm) {
        showToast('Şifreler eşleşmiyor', 'error');
        return;
    }

    if (password.length < 6) {
        showToast('Şifre en az 6 karakter', 'error');
        return;
    }

    if (!isValidEmail(email)) {
        showToast('Geçerli e-posta girin', 'error');
        return;
    }

    const users = await storage.getUsers();
    if (users.find(u => u.username === username)) {
        showToast('Bu kullanıcı adı alınmış', 'error');
        return;
    }
    if (users.find(u => u.email === email)) {
        showToast('Bu e-posta kayıtlı', 'error');
        return;
    }

    const newUser = await storage.createUser({ fullname, username, email, phone, password });
    showToast('Kayıt başarılı! Giriş yapabilirsiniz', 'success');
    switchAuthTab('login');
    document.getElementById('loginEmail').value = email;
}

async function logout() {
    const user = storage.getCurrentUser();
    if (user) {
        await storage.updateUser(user.id, { online: false, lastSeen: new Date() });
    }
    storage.clearSession();
    showAuthScreen();
    showToast('Çıkış yapıldı', 'success');
}

function switchAuthTab(tab) {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const tabs = document.querySelectorAll('.tab-btn');

    if (tab === 'login') {
        loginForm.classList.add('active');
        registerForm.classList.remove('active');
        tabs[0].classList.add('active');
        tabs[1].classList.remove('active');
    } else {
        loginForm.classList.remove('active');
        registerForm.classList.add('active');
        tabs[0].classList.remove('active');
        tabs[1].classList.add('active');
    }
}

function updateUserUI() {
    const user = storage.getCurrentUser();
    if (!user) return;

    document.getElementById('userName').textContent = user.fullname;
    document.getElementById('userAvatar').src = user.avatar || getDefaultAvatar(user.fullname);
    document.getElementById('settingsAvatar').src = user.avatar || getDefaultAvatar(user.fullname);
    document.getElementById('settingsFullname').value = user.fullname;
    document.getElementById('settingsUsername').value = user.username;
    document.getElementById('settingsEmail').value = user.email;
    document.getElementById('settingsBio').value = user.bio || '';
}

async function updateProfile() {
    const user = storage.getCurrentUser();
    if (!user) return;

    const updates = {
        fullname: document.getElementById('settingsFullname').value,
        username: document.getElementById('settingsUsername').value,
        email: document.getElementById('settingsEmail').value,
        bio: document.getElementById('settingsBio').value
    };

    const updated = await storage.updateUser(user.id, updates);
    storage.setCurrentUser(updated);
    updateUserUI();
    closeModal(document.getElementById('settingsModal'));
    showToast('Profil güncellendi', 'success');
    await loadChats();
}

async function changeAvatar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (file && file.size < 5 * 1024 * 1024) {
            const base64 = await blobToBase64(file);
            const user = storage.getCurrentUser();
            const updated = await storage.updateUser(user.id, { avatar: base64 });
            storage.setCurrentUser(updated);
            updateUserUI();
            showToast('Fotoğraf güncellendi', 'success');
        } else {
            showToast('Dosya çok büyük (max 5MB)', 'error');
        }
    };
    input.click();
}

function saveSettings() {
    const settings = {
        soundEnabled: document.getElementById('soundToggle').checked,
        notificationsEnabled: document.getElementById('notifToggle').checked,
        theme: document.getElementById('darkToggle').checked ? 'dark' : 'telegram'
    };
    storage.saveSettings(settings);
    document.getElementById('darkToggle').checked ? changeTheme('dark') : changeTheme('telegram');
    showToast('Ayarlar kaydedildi', 'success');
}

function changeTheme(theme) {
    const link = document.getElementById('theme-style');
    link.href = `css/themes/${theme}.css`;
    document.body.setAttribute('data-theme', theme);
}

function loadTheme() {
    const settings = storage.getSettings();
    const theme = settings.theme || 'telegram';
    changeTheme(theme);
    document.getElementById('darkToggle').checked = theme === 'dark';
    document.getElementById('soundToggle').checked = settings.soundEnabled !== false;
    document.getElementById('notifToggle').checked = settings.notificationsEnabled !== false;
}

function startStatusUpdater() {
    setInterval(async () => {
        const user = storage.getCurrentUser();
        if (user) {
            await storage.updateUser(user.id, { online: true, lastSeen: new Date() });
        }
    }, 30000);
}

function closeModal(modal) {
    if (modal) modal.classList.remove('active');
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    document.getElementById('loginBtn')?.addEventListener('click', login);
    document.getElementById('registerBtn')?.addEventListener('click', register);
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
    document.getElementById('saveProfileBtn')?.addEventListener('click', updateProfile);
    document.getElementById('changeAvatarBtn')?.addEventListener('click', changeAvatar);
    document.getElementById('saveSettingsBtn')?.addEventListener('click', saveSettings);
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchAuthTab(btn.dataset.tab));
    });
    document.getElementById('forgotPassword')?.addEventListener('click', () => {
        showToast('Şifre sıfırlama bağlantısı gönderildi', 'success');
    });
    initAuth();
});

window.switchAuthTab = switchAuthTab;
window.closeModal = closeModal;
window.logout = logout;