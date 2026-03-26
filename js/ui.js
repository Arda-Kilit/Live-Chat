async function openNewChatModal() {
    const modal = document.getElementById('newChatModal');
    const user = storage.getCurrentUser();
    const users = await storage.getUsers();
    const others = users.filter(u => u.id !== user.id);

    const list = document.getElementById('usersList');
    list.innerHTML = others.map(u => `
        <div class="user-item" onclick="startPrivateChat('${u.id}')">
            <img src="${u.avatar || getDefaultAvatar(u.fullname)}" class="avatar-sm">
            <div>
                <div><strong>${escapeHtml(u.fullname)}</strong></div>
                <small>@${escapeHtml(u.username)}</small>
            </div>
        </div>
    `).join('');

    document.getElementById('searchUsers').oninput = (e) => {
        const term = e.target.value.toLowerCase();
        const filtered = others.filter(u => u.fullname.toLowerCase().includes(term) || u.username.toLowerCase().includes(term));
        list.innerHTML = filtered.map(u => `
            <div class="user-item" onclick="startPrivateChat('${u.id}')">
                <img src="${u.avatar || getDefaultAvatar(u.fullname)}" class="avatar-sm">
                <div>
                    <div><strong>${escapeHtml(u.fullname)}</strong></div>
                    <small>@${escapeHtml(u.username)}</small>
                </div>
            </div>
        `).join('');
    };

    modal.classList.add('active');
}

function openSettingsModal() {
    const modal = document.getElementById('settingsModal');
    updateUserUI();
    modal.classList.add('active');
}

function openDonationModal() {
    const modal = document.getElementById('donationModal');
    modal.classList.add('active');

    document.querySelectorAll('.donation-amounts button').forEach(btn => {
        btn.onclick = () => {
            document.getElementById('customAmount').value = btn.dataset.amount;
        };
    });

    document.getElementById('confirmDonation').onclick = processDonation;
}

async function processDonation() {
    let amount = parseInt(document.getElementById('customAmount').value);
    if (isNaN(amount) || amount < 10) {
        showToast('En az 10 ₺ bağış yapın', 'error');
        return;
    }

    const message = document.getElementById('donationMsg').value;
    const user = storage.getCurrentUser();

    const donation = {
        id: generateId(),
        userId: user.id,
        userName: user.fullname,
        amount: amount,
        message: message,
        date: new Date().toISOString()
    };

    await storage.addDonation(donation);
    animationManager.showDonationAnimation(message, amount, user.fullname);

    if (window.gamificationManager) await gamificationManager.handleDonation(donation);
    if (window.leaderboardManager) await leaderboardManager.addDonation(donation);

    showToast(`${amount} ₺ bağışınız için teşekkürler!`, 'success');
    closeModal(document.getElementById('donationModal'));
    document.getElementById('customAmount').value = '';
    document.getElementById('donationMsg').value = '';
}

async function exportData() {
    const data = {
        users: await storage.getUsers(),
        chats: await storage.getChats(),
        messages: JSON.parse(localStorage.getItem('superchat_messages') || '{}'),
        donations: await storage.getDonations()
    };
    const str = JSON.stringify(data, null, 2);
    const blob = new Blob([str], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `superchat_backup_${new Date().toISOString().slice(0, 19)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Yedek alındı', 'success');
}

function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const text = await file.text();
        const data = JSON.parse(text);
        if (confirm('Mevcut veriler silinecek. Devam?')) {
            if (data.users) localStorage.setItem('superchat_users', JSON.stringify(data.users));
            if (data.chats) localStorage.setItem('superchat_chats', JSON.stringify(data.chats));
            if (data.messages) localStorage.setItem('superchat_messages', JSON.stringify(data.messages));
            if (data.donations) localStorage.setItem('superchat_donations', JSON.stringify(data.donations));
            showToast('Veriler geri yüklendi, sayfa yenileniyor...', 'success');
            setTimeout(() => location.reload(), 1500);
        }
    };
    input.click();
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('settingsBtn')?.addEventListener('click', openSettingsModal);
    document.getElementById('donationBtn')?.addEventListener('click', openDonationModal);
    document.getElementById('leaderboardBtn')?.addEventListener('click', () => leaderboardManager?.show());
    document.getElementById('infoBtn')?.addEventListener('click', () => {
        const panel = document.getElementById('infoPanel');
        if (panel) {
            document.getElementById('panelContent').innerHTML = `
                <div style="text-align:center;">
                    <img src="${document.getElementById('chatAvatar').src}" class="avatar-lg">
                    <h3>${document.getElementById('chatTitle').textContent}</h3>
                    <p>${document.getElementById('chatStatus').textContent}</p>
                    <button class="btn-secondary" onclick="clearChat()">Sohbeti Temizle</button>
                </div>
            `;
            panel.style.display = 'flex';
        }
    });
    document.getElementById('closePanel')?.addEventListener('click', () => {
        document.getElementById('infoPanel').style.display = 'none';
    });
    document.getElementById('menuBtn')?.addEventListener('click', () => {
        const menu = document.createElement('div');
        menu.className = 'context-menu';
        menu.innerHTML = `
            <div onclick="clearChat()"><i class="fas fa-trash"></i> Sohbeti Temizle</div>
            <div onclick="exportChat()"><i class="fas fa-download"></i> Dışa Aktar</div>
        `;
        menu.style.cssText = 'position:absolute;background:#17212b;border-radius:12px;padding:8px;z-index:100;box-shadow:0 5px 15px rgba(0,0,0,0.3);';
        const rect = document.getElementById('menuBtn').getBoundingClientRect();
        menu.style.top = `${rect.bottom + 5}px`;
        menu.style.right = `${window.innerWidth - rect.right}px`;
        document.body.appendChild(menu);
        document.addEventListener('click', () => menu.remove(), { once: true });
    });
    document.getElementById('exportBackupBtn')?.addEventListener('click', exportData);
    document.getElementById('importBackupBtn')?.addEventListener('click', importData);
    document.getElementById('viewBadgesBtn')?.addEventListener('click', () => gamificationManager?.showBadges());
});

async function clearChat() {
    if (!currentChat || !confirm('Sohbeti temizlemek istediğinize emin misiniz?')) return;
    const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
    delete messages[currentChat.id];
    localStorage.setItem('superchat_messages', JSON.stringify(messages));
    await loadMessages();
    showToast('Sohbet temizlendi', 'success');
}

async function exportChat() {
    if (!currentChat) return;
    const messages = await storage.getChatMessages(currentChat.id);
    const str = JSON.stringify(messages, null, 2);
    const blob = new Blob([str], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat_${currentChat.id}_export.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Sohbet dışa aktarıldı', 'success');
}

window.openNewChatModal = openNewChatModal;
window.openSettingsModal = openSettingsModal;
window.clearChat = clearChat;
window.exportChat = exportChat;