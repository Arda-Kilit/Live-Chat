// ========================================
// SUPERCHAT - MAIN APPLICATION
// ========================================

let currentUser = null;
let appInitialized = false;

/**
 * Initialize the application
 */
function init() {
    if (appInitialized) return;
    appInitialized = true;

    console.log('SuperChat initializing...');

    // Temayı yükle (auth.js'deki loadTheme kullanılacak)
    // Burada tema yükleme işlemini auth.js'e bırakıyoruz

    // Setup global error handler
    setupErrorHandling();

    // Setup click handlers for modals
    setupModalHandlers();

    // Initialize emoji picker
    setupEmojiPicker();

    // Hide loading screen after delay
    setTimeout(() => {
        const loadingScreen = document.getElementById('loadingScreen');
        if (loadingScreen) loadingScreen.classList.add('hide');
    }, 500);

    // Auth initialization zaten auth.js'de yapılacak
    // initAuth() auth.js'de DOMContentLoaded'da çağrılıyor
}

/**
 * Setup global error handling
 */
function setupErrorHandling() {
    window.addEventListener('error', (event) => {
        console.error('Global error:', event.error);
        showToast('Bir hata oluştu', 'error');
    });

    window.addEventListener('unhandledrejection', (event) => {
        console.error('Unhandled rejection:', event.reason);
        showToast('Bir hata oluştu', 'error');
    });
}

/**
 * Setup modal handlers
 */
function setupModalHandlers() {
    // Close modals on outside click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });

    // Close modal buttons
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) modal.classList.remove('active');
        });
    });
}

/**
 * Setup emoji picker
 */
function setupEmojiPicker() {
    const emojis = ['😀', '😂', '😍', '🥰', '😎', '😢', '😡', '👍', '❤️', '🎉', '🔥', '💀', '👋', '🙏', '💯', '✨', '⭐', '🍕', '🍺', '🎸', '⚽', '🏀', '🎮', '💻', '🚗', '✈️', '🌍', '🌈', '🎨', '💰'];
    const container = document.getElementById('emojiPicker');
    if (container) {
        container.innerHTML = emojis.map(emoji => `
            <button type="button" aria-label="Emoji ${emoji}">${emoji}</button>
        `).join('');

        container.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                const input = document.getElementById('messageInput');
                if (input) {
                    input.value += btn.textContent;
                    container.style.display = 'none';
                    input.focus();
                }
            });
        });
    }
}

/**
 * Setup mobile sidebar toggle
 */
function setupMobileSidebar() {
    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        const emptyNewChat = document.getElementById('emptyNewChatBtn');
        const chatArea = document.querySelector('.chat-area');

        if (sidebar) sidebar.classList.add('closed');

        if (emptyNewChat) {
            emptyNewChat.addEventListener('click', () => {
                if (sidebar) sidebar.classList.add('open');
            });
        }

        if (chatArea) {
            chatArea.addEventListener('click', () => {
                if (sidebar) sidebar.classList.remove('open');
            });
        }
    }
}

// Run on load
document.addEventListener('DOMContentLoaded', () => {
    init();
    setupMobileSidebar();
});

// Handle window resize
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        const sidebar = document.getElementById('sidebar');
        if (sidebar) sidebar.classList.remove('open', 'closed');
    } else {
        const sidebar = document.getElementById('sidebar');
        if (sidebar && !sidebar.classList.contains('open')) {
            sidebar.classList.add('closed');
        }
    }
});