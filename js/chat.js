let currentChat = null;

async function loadChats() {
    const user = storage.getCurrentUser();
    if (!user) return;

    const chats = await storage.getChats();
    const userChats = chats.filter(c => c.participants.includes(user.id));
    userChats.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    renderChatList(userChats);
}

async function renderChatList(chats) {
    const container = document.getElementById('chatsList');
    const user = storage.getCurrentUser();

    if (!chats.length) {
        container.innerHTML = '<div class="empty-chats"><i class="fas fa-comments"></i><p>Sohbet yok</p></div>';
        return;
    }

    const items = [];
    for (const chat of chats) {
        let name = chat.name;
        let avatar = null;

        if (chat.type !== 'group') {
            const otherId = chat.participants.find(id => id !== user.id);
            const other = await storage.getUserById(otherId);
            if (other) {
                name = other.fullname;
                avatar = other.avatar;
            }
        }

        const messages = await storage.getChatMessages(chat.id);
        const lastMsg = messages[messages.length - 1];
        const unread = messages.filter(m => m.senderId !== user.id && !m.read).length;

        let preview = 'Henüz mesaj yok';
        if (lastMsg) {
            const prefix = lastMsg.senderId === user.id ? 'Sen: ' : '';
            if (lastMsg.type === 'text') preview = prefix + (lastMsg.text || '').substring(0, 50);
            else if (lastMsg.type === 'image') preview = prefix + '📷 Fotoğraf';
            else if (lastMsg.type === 'donation') preview = prefix + '🎁 Bağış';
            else preview = prefix + '📎 Dosya';
        }

        items.push(`
            <div class="chat-item ${currentChat?.id === chat.id ? 'active' : ''}" data-chat-id="${chat.id}">
                ${avatar ? `<img class="chat-avatar" src="${avatar}">` : `<div class="chat-avatar-placeholder">${name.charAt(0)}</div>`}
                <div class="chat-details">
                    <div class="chat-row">
                        <span class="chat-name">${escapeHtml(name)}</span>
                        <span class="chat-time">${lastMsg ? formatTime(lastMsg.timestamp) : ''}</span>
                    </div>
                    <div class="chat-preview">${escapeHtml(preview)}</div>
                </div>
                ${unread ? `<div class="unread-badge">${unread}</div>` : ''}
            </div>
        `);
    }

    container.innerHTML = items.join('');
    document.querySelectorAll('.chat-item').forEach(el => {
        el.addEventListener('click', () => selectChat(el.dataset.chatId));
    });
}

async function selectChat(chatId) {
    currentChat = await storage.getChatById(chatId);
    if (!currentChat) return;

    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('chatContainer').style.display = 'flex';
    document.getElementById('infoPanel').style.display = 'none';

    await updateChatHeader();
    await loadMessages();

    document.querySelectorAll('.chat-item').forEach(el => {
        el.classList.toggle('active', el.dataset.chatId === chatId);
    });
}

async function updateChatHeader() {
    if (!currentChat) return;

    const user = storage.getCurrentUser();
    let name = currentChat.name;
    let avatar = null;
    let status = 'Çevrimiçi';

    if (currentChat.type !== 'group') {
        const otherId = currentChat.participants.find(id => id !== user.id);
        const other = await storage.getUserById(otherId);
        if (other) {
            name = other.fullname;
            avatar = other.avatar;
            status = other.online ? 'Çevrimiçi' : `Son görülme: ${formatTime(other.lastSeen)}`;
        }
    }

    document.getElementById('chatTitle').textContent = name;
    document.getElementById('chatAvatar').src = avatar || getDefaultAvatar(name);
    document.getElementById('chatStatus').textContent = status;
}

async function loadMessages() {
    if (!currentChat) return;

    const messages = await storage.getChatMessages(currentChat.id);
    const user = storage.getCurrentUser();

    const container = document.getElementById('messagesList');
    container.innerHTML = messages.map(msg => renderMessage(msg, user.id)).join('');

    // Mark as read
    const unread = messages.filter(m => m.senderId !== user.id && !m.read);
    for (const msg of unread) {
        msg.read = true;
        await storage.addMessage(currentChat.id, msg);
    }

    scrollToBottom(document.getElementById('messagesArea'));
}

function renderMessage(msg, userId) {
    const isOwn = msg.senderId === userId;
    let content = '';

    if (msg.type === 'text') {
        content = `<div class="message-text">${escapeHtml(msg.text)}</div>`;
    } else if (msg.type === 'image') {
        content = `<img src="${msg.fileData}" class="message-image" onclick="viewImage('${msg.fileData}')">`;
    } else if (msg.type === 'donation') {
        content = `
            <div class="message-text">
                🎁 <strong>${escapeHtml(msg.donorName)}</strong> <strong style="color:#2aab6e;">${msg.amount} ₺</strong> bağış yaptı!
                ${msg.message ? `<br><em>"${escapeHtml(msg.message)}"</em>` : ''}
            </div>
        `;
    } else {
        content = `<div class="message-text">📎 ${escapeHtml(msg.fileName || 'Dosya')}</div>`;
    }

    return `
        <div class="message ${isOwn ? 'own' : 'other'}">
            <div class="message-content">
                ${content}
                <div class="message-meta">
                    ${formatTime(msg.timestamp)}
                    ${isOwn ? '<i class="fas fa-check-double"></i>' : ''}
                </div>
            </div>
        </div>
    `;
}

async function sendMessage() {
    const input = document.getElementById('messageInput');
    const text = input.value.trim();
    if (!text || !currentChat) return;

    const user = storage.getCurrentUser();
    const message = {
        id: generateId(),
        senderId: user.id,
        chatId: currentChat.id,
        type: 'text',
        text: text,
        timestamp: new Date(),
        read: false
    };

    await storage.addMessage(currentChat.id, message);
    input.value = '';
    await loadMessages();
    await loadChats();
    playSound('message');

    if (window.gamificationManager) gamificationManager.handleMessage();
}

async function startPrivateChat(userId) {
    const user = storage.getCurrentUser();
    const target = await storage.getUserById(userId);
    if (!target) return;

    let chat = (await storage.getChats()).find(c =>
        c.type === 'private' && c.participants.includes(user.id) && c.participants.includes(userId)
    );

    if (!chat) {
        chat = await storage.createChat({
            type: 'private',
            participants: [user.id, userId]
        });
    }

    closeModal(document.getElementById('newChatModal'));
    selectChat(chat.id);
}

async function sendFile(type) {
    const input = document.createElement('input');
    input.type = 'file';
    if (type === 'image') input.accept = 'image/*';

    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file || !currentChat) return;

        const base64 = await blobToBase64(file);
        const user = storage.getCurrentUser();
        const message = {
            id: generateId(),
            senderId: user.id,
            chatId: currentChat.id,
            type: type === 'image' ? 'image' : 'file',
            fileData: base64,
            fileName: file.name,
            timestamp: new Date(),
            read: false
        };

        await storage.addMessage(currentChat.id, message);
        await loadMessages();
        await loadChats();
        playSound('message');
    };

    input.click();
}

function sendLocation() {
    if (!currentChat) return;
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const user = storage.getCurrentUser();
            const message = {
                id: generateId(),
                senderId: user.id,
                chatId: currentChat.id,
                type: 'location',
                location: { lat: pos.coords.latitude, lng: pos.coords.longitude },
                timestamp: new Date(),
                read: false
            };
            await storage.addMessage(currentChat.id, message);
            await loadMessages();
        }, () => showToast('Konum alınamadı', 'error'));
    } else {
        showToast('Konum desteği yok', 'error');
    }
}

function viewImage(src) {
    const viewer = document.createElement('div');
    viewer.className = 'image-viewer';
    viewer.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);z-index:10000;display:flex;align-items:center;justify-content:center;cursor:pointer';
    viewer.innerHTML = `<button style="position:absolute;top:20px;right:20px;background:white;border:none;border-radius:50%;width:40px;height:40px;font-size:20px;">&times;</button><img src="${src}" style="max-width:90%;max-height:90%;">`;
    viewer.onclick = (e) => { if (e.target === viewer) viewer.remove(); };
    viewer.querySelector('button').onclick = () => viewer.remove();
    document.body.appendChild(viewer);
}

function filterChats() {
    const term = document.getElementById('searchChats').value.toLowerCase();
    document.querySelectorAll('.chat-item').forEach(item => {
        const name = item.querySelector('.chat-name')?.textContent.toLowerCase() || '';
        item.style.display = name.includes(term) ? 'flex' : 'none';
    });
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('sendBtn')?.addEventListener('click', sendMessage);
    document.getElementById('messageInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    document.getElementById('newChatBtn')?.addEventListener('click', openNewChatModal);
    document.getElementById('emptyNewChat')?.addEventListener('click', openNewChatModal);
    document.getElementById('searchChats')?.addEventListener('input', filterChats);
    document.getElementById('attachBtn')?.addEventListener('click', () => {
        const menu = document.getElementById('attachMenu');
        menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
    });
    document.getElementById('emojiBtn')?.addEventListener('click', () => {
        const picker = document.getElementById('emojiPicker');
        picker.style.display = picker.style.display === 'none' ? 'grid' : 'none';
    });
    document.querySelectorAll('#attachMenu button').forEach(btn => {
        btn.addEventListener('click', () => {
            sendFile(btn.dataset.type);
            document.getElementById('attachMenu').style.display = 'none';
        });
    });
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#emojiBtn')) document.getElementById('emojiPicker').style.display = 'none';
        if (!e.target.closest('#attachBtn')) document.getElementById('attachMenu').style.display = 'none';
    });
});

window.startPrivateChat = startPrivateChat;
window.viewImage = viewImage;
window.sendFile = sendFile;
window.sendLocation = sendLocation;