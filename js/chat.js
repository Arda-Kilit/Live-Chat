// ========================================
// CHAT FUNCTIONALITY - SuperChat
// ========================================

let currentChat = null;
let currentReplyTo = null;
let typingTimeout = null;
let currentReactionMessage = null;
let mediaRecorder = null;
let audioChunks = [];
let messagePollingInterval = null;

/**
 * Load all chats for current user
 */
async function loadChats() {
    const user = storage.getCurrentUser();
    if (!user) return;

    const chats = await storage.getChats();
    const userChats = chats.filter(chat => chat.participants.includes(user.id));

    userChats.sort((a, b) => {
        return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    renderChatsList(userChats);
}

/**
 * Render chats list (sync version for display)
 */
function renderChatsList(chats) {
    const container = document.getElementById('chatsContainer');
    const user = storage.getCurrentUser();

    if (!chats.length) {
        container.innerHTML = `
            <div class="empty-state-component">
                <div class="empty-state-icon"><i class="fas fa-comments"></i></div>
                <div class="empty-state-title">Henüz sohbet yok</div>
                <div class="empty-state-description">Yeni bir sohbet başlatın</div>
                <button class="btn-secondary" id="emptyNewChatBtn">
                    <i class="fas fa-plus"></i> Yeni Sohbet
                </button>
            </div>
        `;

        const emptyBtn = document.getElementById('emptyNewChatBtn');
        if (emptyBtn) emptyBtn.addEventListener('click', openNewChatModal);
        return;
    }

    container.innerHTML = chats.map(chat => {
        const isGroup = chat.type === 'group';
        let chatName = chat.name;
        let chatAvatar = null;
        let unreadCount = 0;
        let lastMessage = null;

        if (!isGroup) {
            const otherUserId = chat.participants.find(id => id !== user.id);
            // Senkron versiyon kullan (localStorage'dan)
            const otherUser = storage.getUserByIdSync ? storage.getUserByIdSync(otherUserId) : null;
            if (otherUser) {
                chatName = otherUser.fullname;
                chatAvatar = otherUser.avatar;
            }
        }

        // Senkron mesajları al
        const messages = storage.getChatMessagesSync ? storage.getChatMessagesSync(chat.id) : [];
        lastMessage = messages[messages.length - 1];
        unreadCount = messages.filter(m => m.senderId !== user.id && !m.read).length;

        let preview = 'Henüz mesaj yok';
        if (lastMessage) {
            const prefix = lastMessage.senderId === user.id ? 'Sen: ' : '';
            if (lastMessage.type === 'text') {
                preview = prefix + escapeHtml(lastMessage.text.substring(0, 50));
            } else if (lastMessage.type === 'image') {
                preview = prefix + '📷 Fotoğraf';
            } else if (lastMessage.type === 'voice') {
                preview = prefix + '🎤 Sesli mesaj';
            } else if (lastMessage.type === 'file') {
                preview = prefix + '📎 Dosya';
            } else if (lastMessage.type === 'location') {
                preview = prefix + '📍 Konum';
            } else if (lastMessage.type === 'contact') {
                preview = prefix + '👤 Kişi';
            }
        }

        return `
            <div class="chat-item ${currentChat?.id === chat.id ? 'active' : ''}" data-chat-id="${chat.id}" role="button" tabindex="0">
                ${chatAvatar ?
                `<img class="chat-avatar" src="${chatAvatar}" alt="${escapeHtml(chatName)} avatarı">` :
                `<div class="chat-avatar-placeholder">${isGroup ? '👥' : chatName.charAt(0).toUpperCase()}</div>`
            }
                <div class="chat-details">
                    <div class="chat-header-line">
                        <span class="chat-name">${escapeHtml(chatName)}</span>
                        <span class="chat-time">${lastMessage ? formatTime(lastMessage.timestamp) : ''}</span>
                    </div>
                    <div class="chat-preview">${preview}</div>
                </div>
                ${unreadCount > 0 ? `<div class="unread-badge">${unreadCount}</div>` : ''}
            </div>
        `;
    }).join('');

    // Add click handlers
    document.querySelectorAll('.chat-item').forEach(item => {
        item.addEventListener('click', () => selectChat(item.getAttribute('data-chat-id')));
    });
}

// ... rest of chat.js functions (all need to be async where storage is called)