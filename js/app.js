let appReady = false;

function init() {
    if (appReady) return;
    appReady = true;

    setupEventListeners();
    setupErrorHandling();

    setTimeout(() => {
        document.getElementById('loadingScreen').classList.add('hide');
    }, 2000);
}

function setupEventListeners() {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(m => m.classList.remove('active'));
            document.getElementById('infoPanel').style.display = 'none';
            document.getElementById('sidebar').classList.remove('open');
        }
    });

    const mobileMenu = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('sidebar');
    if (mobileMenu && sidebar) {
        mobileMenu.addEventListener('click', () => {
            animationManager.animateSidebar(sidebar, true);
        });
    }

    window.addEventListener('online', () => showToast('Bağlantı geri geldi', 'success'));
    window.addEventListener('offline', () => showToast('Bağlantı kesildi', 'error'));
}

function setupErrorHandling() {
    window.addEventListener('error', (e) => {
        console.error('Hata:', e.error);
        showToast('Bir hata oluştu', 'error');
    });
    window.addEventListener('unhandledrejection', (e) => {
        console.error('Promise hatası:', e.reason);
    });
}

// PWA Installation
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const installBtn = document.createElement('button');
    installBtn.className = 'btn-secondary';
    installBtn.innerHTML = '<i class="fas fa-download"></i> Uygulamayı Yükle';
    installBtn.onclick = async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            await deferredPrompt.userChoice;
            deferredPrompt = null;
        }
    };
    const modal = document.getElementById('settingsModal');
    if (modal) modal.querySelector('.modal-body')?.prepend(installBtn);
});

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js').catch(console.log);
}

document.addEventListener('DOMContentLoaded', init);