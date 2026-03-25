// ========================================
// UI COMPONENTS - SuperChat
// ========================================

/**
 * Open settings modal
 */
function openSettingsModal() {
    console.log('Opening settings modal');
    const modal = document.getElementById('settingsModal');
    if (modal) {
        // Profil bilgilerini güncelle
        const user = storage.getCurrentUser();
        if (user) {
            const settingsAvatar = document.getElementById('settingsAvatar');
            const settingsFullname = document.getElementById('settingsFullname');
            const settingsUsername = document.getElementById('settingsUsername');
            const settingsEmail = document.getElementById('settingsEmail');
            const settingsPhone = document.getElementById('settingsPhone');
            const settingsBio = document.getElementById('settingsBio');

            if (settingsAvatar) settingsAvatar.src = user.avatar || getDefaultAvatar(user.fullname);
            if (settingsFullname) settingsFullname.value = user.fullname;
            if (settingsUsername) settingsUsername.value = user.username;
            if (settingsEmail) settingsEmail.value = user.email;
            if (settingsPhone) settingsPhone.value = user.phone;
            if (settingsBio) settingsBio.value = user.bio || '';
        }

        modal.classList.add('active');
    } else {
        console.error('Settings modal not found');
    }
}

/**
 * Close modal
 * @param {HTMLElement} modal - Modal element
 */
function closeModal(modal) {
    if (modal) modal.classList.remove('active');
}

/**
 * Open new chat modal
 */
function openNewChatModal() {
    const modal = document.getElementById('newChatModal');
    const usersList = document.getElementById('usersListModal');
    const user = storage.getCurrentUser();

    if (!modal || !usersList) return;

    const otherUsers = storage.getUsers().filter(u => u.id !== user.id && !storage.isBlocked(u.id));

    if (otherUsers.length === 0) {
        usersList.innerHTML = `
            <div class="empty-state-component">
                <div class="empty-state-icon"><i class="fas fa-users"></i></div>
                <div class="empty-state-title">Kullanıcı bulunamadı</div>
                <div class="empty-state-description">Başka kullanıcı bulunmuyor</div>
            </div>
        `;
    } else {
        usersList.innerHTML = otherUsers.map(u => `
            <div class="user-item" onclick="startPrivateChat('${u.id}')" role="button" tabindex="0">
                <img class="user-avatar-small" src="${u.avatar || getDefaultAvatar(u.fullname)}" alt="${escapeHtml(u.fullname)} avatarı">
                <div>
                    <div class="user-name">${escapeHtml(u.fullname)}</div>
                    <div class="user-username">@${escapeHtml(u.username)}</div>
                    <div class="user-status ${u.online ? 'online' : 'offline'}">${u.online ? 'Çevrimiçi' : 'Çevrimdışı'}</div>
                </div>
            </div>
        `).join('');
    }

    modal.classList.add('active');

    // Search in modal
    const searchInput = document.getElementById('searchUsers');
    if (searchInput) {
        searchInput.value = '';
        searchInput.oninput = (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = otherUsers.filter(u =>
                u.fullname.toLowerCase().includes(term) ||
                u.username.toLowerCase().includes(term)
            );

            if (filtered.length === 0) {
                usersList.innerHTML = `
                    <div class="empty-state-component">
                        <div class="empty-state-icon"><i class="fas fa-search"></i></div>
                        <div class="empty-state-title">Sonuç bulunamadı</div>
                        <div class="empty-state-description">"${escapeHtml(term)}" için sonuç yok</div>
                    </div>
                `;
            } else {
                usersList.innerHTML = filtered.map(u => `
                    <div class="user-item" onclick="startPrivateChat('${u.id}')" role="button" tabindex="0">
                        <img class="user-avatar-small" src="${u.avatar || getDefaultAvatar(u.fullname)}" alt="">
                        <div>
                            <div class="user-name">${escapeHtml(u.fullname)}</div>
                            <div class="user-username">@${escapeHtml(u.username)}</div>
                            <div class="user-status ${u.online ? 'online' : 'offline'}">${u.online ? 'Çevrimiçi' : 'Çevrimdışı'}</div>
                        </div>
                    </div>
                `).join('');
            }
        };
    }
}

/**
 * Start private chat with user
 * @param {string} userId - User ID
 */
function startPrivateChat(userId) {
    const user = storage.getCurrentUser();
    const targetUser = storage.getUserById(userId);

    if (!targetUser) {
        showToast('Kullanıcı bulunamadı', 'error');
        return;
    }

    // Mevcut sohbet var mı kontrol et
    let existingChat = storage.getChats().find(chat =>
        chat.type === 'private' &&
        chat.participants.includes(user.id) &&
        chat.participants.includes(userId)
    );

    if (!existingChat) {
        // Yeni sohbet oluştur
        existingChat = storage.createChat({
            type: 'private',
            name: null,
            participants: [user.id, userId],
            createdAt: new Date()
        });
        console.log('New private chat created:', existingChat.id);
    }

    closeModal(document.getElementById('newChatModal'));
    selectChat(existingChat.id);
}

/**
 * Open new group modal
 */
function openNewGroupModal() {
    const modal = document.getElementById('newGroupModal');
    const membersSelect = document.getElementById('groupMembersSelect');
    const user = storage.getCurrentUser();

    if (!modal || !membersSelect) return;

    const otherUsers = storage.getUsers().filter(u => u.id !== user.id);

    if (otherUsers.length === 0) {
        membersSelect.innerHTML = `
            <div class="empty-state-component">
                <div class="empty-state-icon"><i class="fas fa-users"></i></div>
                <div class="empty-state-title">Kullanıcı bulunamadı</div>
                <div class="empty-state-description">Başka kullanıcı bulunmuyor</div>
            </div>
        `;
    } else {
        membersSelect.innerHTML = otherUsers.map(u => `
            <div class="member-select-item" onclick="toggleMemberSelection(this, '${u.id}')" role="button" tabindex="0">
                <input type="checkbox" value="${u.id}" id="member_${u.id}">
                <img class="member-avatar" src="${u.avatar || getDefaultAvatar(u.fullname)}" alt="">
                <span>${escapeHtml(u.fullname)}</span>
                <span class="user-status-badge ${u.online ? 'online' : 'offline'}">${u.online ? '●' : '○'}</span>
            </div>
        `).join('');
    }

    // Form alanlarını temizle
    document.getElementById('groupName').value = '';
    document.getElementById('groupDescription').value = '';

    // Grup avatarını sıfırla
    const groupAvatarPreview = document.getElementById('groupAvatarPreview');
    if (groupAvatarPreview) {
        groupAvatarPreview.innerHTML = '<i class="fas fa-users"></i>';
        delete groupAvatarPreview.dataset.avatar;
    }

    modal.classList.add('active');
}

/**
 * Toggle member selection for group
 * @param {HTMLElement} element - Member element
 * @param {string} userId - User ID
 */
function toggleMemberSelection(element, userId) {
    const checkbox = element.querySelector('input');
    if (checkbox) checkbox.checked = !checkbox.checked;
}

/**
 * Create new group
 */
function createGroup() {
    const groupName = document.getElementById('groupName')?.value.trim();
    const groupDescription = document.getElementById('groupDescription')?.value.trim();
    const selectedMembers = Array.from(document.querySelectorAll('#groupMembersSelect input:checked')).map(input => input.value);
    const user = storage.getCurrentUser();

    if (!groupName) {
        showToast('Grup adı girin', 'error');
        return;
    }

    if (selectedMembers.length === 0) {
        showToast('En az bir üye seçmelisiniz', 'error');
        return;
    }

    const members = [user.id, ...selectedMembers];
    const groupId = generateId();

    // Create group chat
    const newChat = storage.createChat({
        id: groupId,
        type: 'group',
        name: groupName,
        participants: members,
        createdAt: new Date()
    });

    // Create group details
    const groupAvatar = document.getElementById('groupAvatarPreview')?.dataset?.avatar || null;

    storage.createGroup({
        id: groupId,
        name: groupName,
        description: groupDescription || '',
        admin: user.id,
        members: members,
        avatar: groupAvatar,
        createdAt: new Date()
    });

    closeModal(document.getElementById('newGroupModal'));

    // Show success message
    showToast(`"${groupName}" grubu oluşturuldu`, 'success');

    // Select the new group
    selectChat(groupId);

    // Send system message
    const systemMessage = {
        id: generateId(),
        senderId: 'system',
        chatId: groupId,
        text: `${user.fullname} grubu oluşturdu.`,
        type: 'text',
        timestamp: new Date(),
        status: 'delivered',
        read: true,
        reactions: []
    };
    storage.addMessage(groupId, systemMessage);
    loadMessages();
}

/**
 * Upload group avatar
 */
function uploadGroupAvatar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                showToast('Dosya boyutu 2MB\'dan küçük olmalıdır', 'error');
                return;
            }
            const base64 = await blobToBase64(file);
            const preview = document.getElementById('groupAvatarPreview');
            if (preview) {
                preview.innerHTML = `<img src="${base64}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`;
                preview.dataset.avatar = base64;
            }
        }
    };
    input.click();
}

/**
 * Filter chats based on search term
 */
function filterChats() {
    const searchTerm = document.getElementById('searchChats')?.value.toLowerCase() || '';
    const user = storage.getCurrentUser();
    const chats = storage.getChats();
    const userChats = chats.filter(chat => chat.participants.includes(user.id));

    const filtered = userChats.filter(chat => {
        if (chat.type === 'private') {
            const otherUserId = chat.participants.find(id => id !== user.id);
            const otherUser = storage.getUserById(otherUserId);
            return otherUser?.fullname.toLowerCase().includes(searchTerm) ||
                otherUser?.username.toLowerCase().includes(searchTerm);
        } else {
            return chat.name.toLowerCase().includes(searchTerm);
        }
    });

    renderChatsList(filtered);
}

/**
 * Update online status in UI
 */
function updateOnlineStatusInUI() {
    if (currentChat && currentChat.type === 'private') {
        const user = storage.getCurrentUser();
        const otherUserId = currentChat.participants.find(id => id !== user.id);
        const otherUser = storage.getUserById(otherUserId);

        if (otherUser) {
            const subtitle = otherUser.online ? 'Çevrimiçi' : `Son görülme: ${formatTime(otherUser.lastSeen)}`;
            const chatSubtitle = document.getElementById('chatSubtitle');
            if (chatSubtitle) chatSubtitle.textContent = subtitle;

            const chatOnlineDot = document.getElementById('chatOnlineDot');
            if (chatOnlineDot) {
                chatOnlineDot.style.backgroundColor = otherUser.online ? '#25d366' : '#8696a0';
            }
        }
    }
    loadChats();
}

/**
 * Open chat info panel
 */
function openChatInfo() {
    const panel = document.getElementById('rightPanel');
    const content = document.getElementById('panelContent');
    const user = storage.getCurrentUser();

    if (!panel || !content) return;

    if (currentChat.type === 'private') {
        const otherUserId = currentChat.participants.find(id => id !== user.id);
        const otherUser = storage.getUserById(otherUserId);

        content.innerHTML = `
            <div class="chat-info-panel">
                <img class="large-avatar" src="${otherUser.avatar || getDefaultAvatar(otherUser.fullname)}" alt="${escapeHtml(otherUser.fullname)} avatarı">
                <h3>${escapeHtml(otherUser.fullname)}</h3>
                <p class="username">@${escapeHtml(otherUser.username)}</p>
                <p class="bio">${escapeHtml(otherUser.bio || 'Henüz bir hakkımda yazısı yok')}</p>
                <div class="info-stats">
                    <div class="stat">
                        <div class="stat-value">${getMediaCount(currentChat.id)}</div>
                        <div class="stat-label">Medya</div>
                    </div>
                    <div class="stat">
                        <div class="stat-value">${getMessageCount(currentChat.id)}</div>
                        <div class="stat-label">Mesaj</div>
                    </div>
                </div>
                <div class="info-actions">
                    <button class="btn-secondary" onclick="blockUser('${otherUser.id}')">
                        ${storage.isBlocked(otherUser.id) ? 'Engeli Kaldır' : 'Kullanıcıyı Engelle'}
                    </button>
                    <button class="btn-secondary" onclick="clearChat()">
                        Sohbeti Temizle
                    </button>
                </div>
            </div>
        `;
    } else {
        const group = storage.getGroupById(currentChat.id);
        const isAdmin = group?.admin === user.id;

        content.innerHTML = `
            <div class="chat-info-panel">
                <div class="large-group-avatar" aria-hidden="true">
                    ${group?.avatar ? `<img src="${group.avatar}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">` : '👥'}
                </div>
                <h3>${escapeHtml(currentChat.name)}</h3>
                <p class="bio">${escapeHtml(group?.description || 'Grup açıklaması yok')}</p>
                <div class="info-stats">
                    <div class="stat">
                        <div class="stat-value">${currentChat.participants.length}</div>
                        <div class="stat-label">Üye</div>
                    </div>
                    <div class="stat">
                        <div class="stat-value">${getMessageCount(currentChat.id)}</div>
                        <div class="stat-label">Mesaj</div>
                    </div>
                </div>
                <div class="members-list">
                    <h4>Üyeler (${currentChat.participants.length})</h4>
                    ${currentChat.participants.map(memberId => {
            const member = storage.getUserById(memberId);
            return `
                            <div class="member-item">
                                <img class="member-avatar" src="${member?.avatar || getDefaultAvatar(member?.fullname || '?')}" alt="">
                                <div class="member-info">
                                    <span class="member-name">${member?.fullname}</span>
                                    <span class="member-username">@${member?.username}</span>
                                </div>
                                ${memberId === group?.admin ? '<span class="admin-badge">Admin</span>' : ''}
                                ${isAdmin && memberId !== user.id ? `<button class="btn-icon" onclick="removeGroupMember('${memberId}')"><i class="fas fa-user-minus"></i></button>` : ''}
                            </div>
                        `;
        }).join('')}
                </div>
                ${isAdmin ? `
                    <div class="group-actions">
                        <button class="btn-secondary" onclick="addGroupMembers()">
                            <i class="fas fa-user-plus"></i> Üye Ekle
                        </button>
                        <button class="btn-secondary" onclick="editGroup()">
                            <i class="fas fa-edit"></i> Grubu Düzenle
                        </button>
                    </div>
                ` : ''}
                <button class="btn-secondary danger" onclick="leaveGroup()" style="color: #f44336; margin-top: 20px;">
                    Gruptan Ayrıl
                </button>
            </div>
        `;
    }

    panel.style.display = 'flex';
}

/**
 * Add members to group
 */
function addGroupMembers() {
    const group = storage.getGroupById(currentChat.id);
    const currentMembers = group.members;
    const allUsers = storage.getUsers();
    const availableUsers = allUsers.filter(u => !currentMembers.includes(u.id) && u.id !== storage.getCurrentUser().id);

    if (availableUsers.length === 0) {
        showToast('Eklenebilecek kullanıcı yok', 'info');
        return;
    }

    const userList = availableUsers.map(u => `
        <div class="member-select-item" onclick="toggleMemberSelection(this, '${u.id}')">
            <input type="checkbox" value="${u.id}" id="add_member_${u.id}">
            <img class="member-avatar" src="${u.avatar || getDefaultAvatar(u.fullname)}" alt="">
            <span>${escapeHtml(u.fullname)}</span>
        </div>
    `).join('');

    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Üye Ekle</h3>
                <button class="close-modal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="members-select-list">
                    ${userList}
                </div>
                <button class="btn-primary" id="confirmAddMembersBtn" style="margin-top: 20px;">Ekle</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('.close-modal').onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    document.getElementById('confirmAddMembersBtn').onclick = () => {
        const selected = Array.from(modal.querySelectorAll('input:checked')).map(i => i.value);
        if (selected.length > 0) {
            const newMembers = [...group.members, ...selected];
            storage.updateGroup(group.id, { members: newMembers });
            storage.updateChat(currentChat.id, { participants: newMembers });

            selected.forEach(memberId => {
                const member = storage.getUserById(memberId);
                const systemMessage = {
                    id: generateId(),
                    senderId: 'system',
                    chatId: currentChat.id,
                    text: `${member.fullname} gruba eklendi.`,
                    type: 'text',
                    timestamp: new Date(),
                    status: 'delivered',
                    read: true,
                    reactions: []
                };
                storage.addMessage(currentChat.id, systemMessage);
            });

            showToast(`${selected.length} üye eklendi`, 'success');
            loadMessages();
            openChatInfo();
            loadChats();
        }
        modal.remove();
    };
}

/**
 * Remove member from group
 * @param {string} memberId - Member ID to remove
 */
function removeGroupMember(memberId) {
    const group = storage.getGroupById(currentChat.id);
    const member = storage.getUserById(memberId);

    if (confirm(`${member.fullname} grubundan çıkarmak istediğinize emin misiniz?`)) {
        const newMembers = group.members.filter(id => id !== memberId);
        storage.updateGroup(group.id, { members: newMembers });
        storage.updateChat(currentChat.id, { participants: newMembers });

        const systemMessage = {
            id: generateId(),
            senderId: 'system',
            chatId: currentChat.id,
            text: `${member.fullname} gruptan çıkarıldı.`,
            type: 'text',
            timestamp: new Date(),
            status: 'delivered',
            read: true,
            reactions: []
        };
        storage.addMessage(currentChat.id, systemMessage);

        showToast(`${member.fullname} gruptan çıkarıldı`, 'success');
        loadMessages();
        openChatInfo();
        loadChats();
    }
}

/**
 * Edit group
 */
function editGroup() {
    const group = storage.getGroupById(currentChat.id);

    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Grubu Düzenle</h3>
                <button class="close-modal">&times;</button>
            </div>
            <div class="modal-body">
                <div class="group-avatar-section">
                    <div class="group-avatar-preview" id="editGroupAvatarPreview">
                        ${group?.avatar ? `<img src="${group.avatar}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">` : '<i class="fas fa-users"></i>'}
                    </div>
                    <button id="editUploadGroupAvatarBtn" class="btn-small">Fotoğraf Yükle</button>
                </div>
                <div class="input-field">
                    <label>Grup Adı</label>
                    <input type="text" id="editGroupName" value="${escapeHtml(group.name)}" placeholder="Grup adı">
                </div>
                <div class="input-field">
                    <label>Grup Açıklaması</label>
                    <textarea id="editGroupDescription" rows="2" placeholder="Grup açıklaması">${escapeHtml(group.description || '')}</textarea>
                </div>
                <button id="saveGroupEditBtn" class="btn-primary">Kaydet</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('.close-modal').onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    const uploadBtn = document.getElementById('editUploadGroupAvatarBtn');
    if (uploadBtn) {
        uploadBtn.onclick = () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.onchange = async (e) => {
                const file = e.target.files[0];
                if (file) {
                    const base64 = await blobToBase64(file);
                    const preview = document.getElementById('editGroupAvatarPreview');
                    if (preview) {
                        preview.innerHTML = `<img src="${base64}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
                        preview.dataset.avatar = base64;
                    }
                }
            };
            input.click();
        };
    }

    document.getElementById('saveGroupEditBtn').onclick = () => {
        const newName = document.getElementById('editGroupName').value.trim();
        const newDesc = document.getElementById('editGroupDescription').value.trim();
        const newAvatar = document.getElementById('editGroupAvatarPreview')?.dataset?.avatar || group.avatar;

        if (!newName) {
            showToast('Grup adı girin', 'error');
            return;
        }

        storage.updateGroup(group.id, {
            name: newName,
            description: newDesc,
            avatar: newAvatar
        });
        storage.updateChat(currentChat.id, { name: newName });

        updateChatHeader();
        showToast('Grup bilgileri güncellendi', 'success');
        modal.remove();
        openChatInfo();
        loadChats();
    };
}

/**
 * Open media gallery
 */
function openMediaGallery() {
    const messages = storage.getChatMessages(currentChat.id);
    const mediaMessages = messages.filter(m => m.type === 'image' || m.type === 'video');

    if (!mediaMessages.length) {
        showToast('Medya bulunmuyor', 'info');
        return;
    }

    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 800px;">
            <div class="modal-header">
                <h3>Medya Galerisi</h3>
                <button class="close-modal" aria-label="Kapat">&times;</button>
            </div>
            <div class="modal-body">
                <div class="media-gallery">
                    ${mediaMessages.map(m => `
                        <div class="media-item" onclick="viewImage('${m.fileData}')">
                            <img src="${m.fileData}" alt="Medya" loading="lazy">
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const closeBtn = modal.querySelector('.close-modal');
    if (closeBtn) closeBtn.onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
}

/**
 * Search in current chat
 */
function searchInChat() {
    const term = prompt('Sohbette ara:');
    if (!term) return;

    const messages = storage.getChatMessages(currentChat.id);
    const results = messages.filter(m =>
        m.type === 'text' &&
        m.text.toLowerCase().includes(term.toLowerCase())
    );

    if (results.length) {
        showToast(`${results.length} sonuç bulundu`, 'success');
        const firstMessage = document.querySelector(`[data-message-id="${results[0].id}"]`);
        if (firstMessage) {
            firstMessage.scrollIntoView({ behavior: 'smooth', block: 'center' });
            firstMessage.style.backgroundColor = 'rgba(0,168,132,0.2)';
            setTimeout(() => {
                firstMessage.style.backgroundColor = '';
            }, 2000);
        }
    } else {
        showToast('Sonuç bulunamadı', 'info');
    }
}

/**
 * Block/unblock user
 * @param {string} userId - User ID
 */
function blockUser(userId) {
    if (storage.isBlocked(userId)) {
        storage.unblockUser(userId);
        showToast('Engel kaldırıldı', 'success');
    } else {
        storage.blockUser(userId);
        showToast('Kullanıcı engellendi', 'warning');
    }

    if (document.getElementById('rightPanel')?.style.display === 'flex') {
        openChatInfo();
    }
}

/**
 * Leave current group
 */
function leaveGroup() {
    if (!confirm('Gruptan ayrılmak istediğinize emin misiniz?')) return;

    const user = storage.getCurrentUser();
    const group = storage.getGroupById(currentChat.id);

    // System message
    const systemMessage = {
        id: generateId(),
        senderId: 'system',
        chatId: currentChat.id,
        text: `${user.fullname} gruptan ayrıldı.`,
        type: 'text',
        timestamp: new Date(),
        status: 'delivered',
        read: true,
        reactions: []
    };
    storage.addMessage(currentChat.id, systemMessage);

    const updatedChat = {
        ...currentChat,
        participants: currentChat.participants.filter(id => id !== user.id)
    };

    if (updatedChat.participants.length === 0) {
        storage.deleteChat(currentChat.id);
        const groups = storage.getGroups();
        delete groups[currentChat.id];
        storage.saveGroups(groups);
    } else {
        storage.updateChat(currentChat.id, { participants: updatedChat.participants });
        storage.updateGroup(group.id, { members: updatedChat.participants });
    }

    currentChat = null;
    const emptyState = document.getElementById('emptyState');
    const chatActive = document.getElementById('chatActive');
    const rightPanel = document.getElementById('rightPanel');

    if (emptyState) emptyState.style.display = 'flex';
    if (chatActive) chatActive.style.display = 'none';
    if (rightPanel) rightPanel.style.display = 'none';

    loadChats();
    showToast('Gruptan ayrıldınız', 'success');
}

/**
 * Get media count for chat
 * @param {string} chatId - Chat ID
 * @returns {number} Media count
 */
function getMediaCount(chatId) {
    const messages = storage.getChatMessages(chatId);
    return messages.filter(m => m.type === 'image' || m.type === 'video').length;
}

/**
 * Get message count for chat
 * @param {string} chatId - Chat ID
 * @returns {number} Message count
 */
function getMessageCount(chatId) {
    const messages = storage.getChatMessages(chatId);
    return messages.length;
}

/**
 * View image fullscreen
 * @param {string} src - Image source
 */
function viewImage(src) {
    const viewer = document.createElement('div');
    viewer.className = 'image-viewer';
    viewer.innerHTML = `
        <button class="image-viewer-close" aria-label="Kapat">&times;</button>
        <img src="${src}" alt="Görsel">
    `;
    viewer.onclick = (e) => {
        if (e.target === viewer) viewer.remove();
    };
    const closeBtn = viewer.querySelector('.image-viewer-close');
    if (closeBtn) closeBtn.onclick = () => viewer.remove();
    document.body.appendChild(viewer);
}

/**
 * Send file
 * @param {string} type - File type: 'image', 'document', 'location', 'contact'
 */
function sendFile(type) {
    const input = document.createElement('input');
    const user = storage.getCurrentUser();

    if (type === 'image') {
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (file) {
                if (file.size > 10 * 1024 * 1024) {
                    showToast('Dosya boyutu 10MB\'dan küçük olmalıdır', 'error');
                    return;
                }
                const base64 = await blobToBase64(file);
                const message = {
                    id: generateId(),
                    senderId: user.id,
                    chatId: currentChat.id,
                    type: 'image',
                    fileData: base64,
                    fileName: file.name,
                    fileSize: file.size,
                    timestamp: new Date(),
                    status: 'sent',
                    reactions: []
                };
                storage.addMessage(currentChat.id, message);
                loadMessages();
                playSound('message');
                scrollToBottom(document.getElementById('messagesContainer'));
                loadChats();
            }
        };
    } else if (type === 'document') {
        input.type = 'file';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (file) {
                if (file.size > 20 * 1024 * 1024) {
                    showToast('Dosya boyutu 20MB\'dan küçük olmalıdır', 'error');
                    return;
                }
                const base64 = await blobToBase64(file);
                const message = {
                    id: generateId(),
                    senderId: user.id,
                    chatId: currentChat.id,
                    type: 'file',
                    fileData: base64,
                    fileName: file.name,
                    fileSize: file.size,
                    timestamp: new Date(),
                    status: 'sent',
                    reactions: []
                };
                storage.addMessage(currentChat.id, message);
                loadMessages();
                playSound('message');
                scrollToBottom(document.getElementById('messagesContainer'));
                loadChats();
            }
        };
    } else if (type === 'location') {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(position => {
                const message = {
                    id: generateId(),
                    senderId: user.id,
                    chatId: currentChat.id,
                    type: 'location',
                    location: {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    },
                    timestamp: new Date(),
                    status: 'sent',
                    reactions: []
                };
                storage.addMessage(currentChat.id, message);
                loadMessages();
                playSound('message');
                scrollToBottom(document.getElementById('messagesContainer'));
                loadChats();
            }, () => {
                showToast('Konum alınamadı', 'error');
            });
        } else {
            showToast('Konum desteği yok', 'error');
        }
    } else if (type === 'contact') {
        const contact = {
            name: user.fullname,
            phone: user.phone,
            email: user.email
        };
        const message = {
            id: generateId(),
            senderId: user.id,
            chatId: currentChat.id,
            type: 'contact',
            contact: contact,
            timestamp: new Date(),
            status: 'sent',
            reactions: []
        };
        storage.addMessage(currentChat.id, message);
        loadMessages();
        playSound('message');
        scrollToBottom(document.getElementById('messagesContainer'));
        loadChats();
    }

    input.click();

    const attachmentMenu = document.getElementById('attachmentMenu');
    if (attachmentMenu) attachmentMenu.style.display = 'none';
}

/**
 * Start voice recording
 */
function startVoiceRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Ses kaydı desteklenmiyor', 'error');
        return;
    }

    navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
            mediaRecorder.onstop = async () => {
                const blob = new Blob(audioChunks, { type: 'audio/webm' });
                if (blob.size > 5 * 1024 * 1024) {
                    showToast('Ses kaydı 5MB\'dan küçük olmalıdır', 'error');
                    return;
                }
                const base64 = await blobToBase64(blob);
                const user = storage.getCurrentUser();

                const message = {
                    id: generateId(),
                    senderId: user.id,
                    chatId: currentChat.id,
                    type: 'voice',
                    fileData: base64,
                    duration: audioChunks.length,
                    timestamp: new Date(),
                    status: 'sent',
                    reactions: []
                };

                storage.addMessage(currentChat.id, message);
                loadMessages();
                playSound('message');
                scrollToBottom(document.getElementById('messagesContainer'));
                loadChats();

                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            showToast('Ses kaydediliyor... Tekrar tıklayın göndermek için', 'info', 3000);

            const voiceBtn = document.getElementById('voiceBtn');
            const originalOnclick = voiceBtn.onclick;
            voiceBtn.onclick = () => {
                if (mediaRecorder && mediaRecorder.state === 'recording') {
                    mediaRecorder.stop();
                    voiceBtn.onclick = originalOnclick;
                }
            };
        })
        .catch(() => {
            showToast('Mikrofon erişimi reddedildi', 'error');
        });
}

// ========================================
// EVENT LISTENERS
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    console.log('DOMContentLoaded - Setting up UI event listeners');

    // New chat button
    const newChatBtn = document.getElementById('newChatBtn');
    if (newChatBtn) {
        newChatBtn.addEventListener('click', openNewChatModal);
        console.log('New chat button listener attached');
    }

    const emptyNewChatBtn = document.getElementById('emptyNewChatBtn');
    if (emptyNewChatBtn) {
        emptyNewChatBtn.addEventListener('click', openNewChatModal);
    }

    // Search chats
    const searchChats = document.getElementById('searchChats');
    if (searchChats) {
        searchChats.addEventListener('input', filterChats);
    }

    // SETTINGS BUTTON - DÜZELTİLDİ
    const settingsBtn = document.getElementById('settingsBtn');
    if (settingsBtn) {
        console.log('Settings button found, attaching listener');
        settingsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Settings button clicked');
            openSettingsModal();
        });
    } else {
        console.error('Settings button not found in DOM');
    }

    // Group creation buttons
    const createGroupBtn = document.getElementById('createGroupBtn');
    if (createGroupBtn) {
        createGroupBtn.addEventListener('click', createGroup);
    }

    const uploadGroupAvatarBtn = document.getElementById('uploadGroupAvatarBtn');
    if (uploadGroupAvatarBtn) {
        uploadGroupAvatarBtn.addEventListener('click', uploadGroupAvatar);
    }

    // New group button (if exists)
    const newGroupBtn = document.getElementById('newGroupBtn');
    if (newGroupBtn) {
        newGroupBtn.addEventListener('click', openNewGroupModal);
    }

    // Close right panel on escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const rightPanel = document.getElementById('rightPanel');
            if (rightPanel && rightPanel.style.display === 'flex') {
                rightPanel.style.display = 'none';
            }
            const modal = document.querySelector('.modal.active');
            if (modal) {
                modal.classList.remove('active');
            }
        }
    });

    // Update online status periodically
    setInterval(updateOnlineStatusInUI, 5000);

    // Attachment menu items
    document.querySelectorAll('#attachmentMenu button').forEach(btn => {
        btn.addEventListener('click', () => {
            const type = btn.getAttribute('data-type');
            if (type) sendFile(type);
        });
    });

    // Reactions
    document.querySelectorAll('#reactionsGrid span').forEach(span => {
        span.addEventListener('click', () => addReaction(span.textContent));
    });

    // Chat menu
    const chatMenuBtn = document.getElementById('chatMenuBtn');
    if (chatMenuBtn) {
        chatMenuBtn.addEventListener('click', () => {
            const menu = document.createElement('div');
            menu.className = 'context-menu';
            menu.innerHTML = `
                <div class="context-menu-item" onclick="clearChat(); this.parentElement.remove()">
                    <i class="fas fa-trash-alt"></i> Sohbeti Temizle
                </div>
                <div class="context-menu-item" onclick="exportChat(); this.parentElement.remove()">
                    <i class="fas fa-download"></i> Sohbeti Dışa Aktar
                </div>
                ${currentChat?.type === 'group' ? `
                    <div class="context-menu-item danger" onclick="leaveGroup(); this.parentElement.remove()">
                        <i class="fas fa-sign-out-alt"></i> Gruptan Ayrıl
                    </div>
                ` : ''}
            `;
            const rect = chatMenuBtn.getBoundingClientRect();
            menu.style.left = `${rect.left - 180}px`;
            menu.style.top = `${rect.bottom + 5}px`;
            document.body.appendChild(menu);

            setTimeout(() => menu.remove(), 5000);
            document.addEventListener('click', () => menu.remove(), { once: true });
        });
    }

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
});

/**
 * Setup drag & drop for file upload
 */
function setupDragAndDrop() {
    const chatArea = document.getElementById('chatArea');
    const dragOverlay = document.createElement('div');
    dragOverlay.className = 'drag-overlay';
    dragOverlay.innerHTML = `
        <div class="drag-overlay-content">
            <i class="fas fa-cloud-upload-alt"></i>
            <h3>Dosyaları buraya sürükleyin</h3>
            <p>Resim, video, belge veya ses dosyası gönderebilirsiniz</p>
        </div>
    `;
    document.body.appendChild(dragOverlay);

    let dragCounter = 0;

    document.body.addEventListener('dragenter', (e) => {
        e.preventDefault();
        dragCounter++;
        if (currentChat) {
            dragOverlay.classList.add('active');
        }
    });

    document.body.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dragCounter--;
        if (dragCounter === 0) {
            dragOverlay.classList.remove('active');
        }
    });

    document.body.addEventListener('dragover', (e) => {
        e.preventDefault();
    });

    document.body.addEventListener('drop', async (e) => {
        e.preventDefault();
        dragOverlay.classList.remove('active');
        dragCounter = 0;

        if (!currentChat) {
            showToast('Önce bir sohbet seçin', 'warning');
            return;
        }

        const files = e.dataTransfer.files;
        for (const file of files) {
            await handleDroppedFile(file);
        }
    });
}

/**
 * Handle dropped file
 */
async function handleDroppedFile(file) {
    const fileType = getFileType(file.name);
    const user = storage.getCurrentUser();

    if (fileType === 'image') {
        // Resize image before sending
        const resizedBlob = await resizeImage(file, 800, 800);
        const base64 = await blobToBase64(resizedBlob);

        const message = {
            id: generateId(),
            senderId: user.id,
            chatId: currentChat.id,
            type: 'image',
            fileData: base64,
            fileName: file.name,
            fileSize: file.size,
            timestamp: new Date(),
            status: 'sent',
            reactions: []
        };

        await storage.addMessage(currentChat.id, message);
    } else if (fileType === 'audio') {
        const base64 = await blobToBase64(file);
        const message = {
            id: generateId(),
            senderId: user.id,
            chatId: currentChat.id,
            type: 'voice',
            fileData: base64,
            fileName: file.name,
            fileSize: file.size,
            duration: 0,
            timestamp: new Date(),
            status: 'sent',
            reactions: []
        };

        await storage.addMessage(currentChat.id, message);
    } else {
        const base64 = await blobToBase64(file);
        const message = {
            id: generateId(),
            senderId: user.id,
            chatId: currentChat.id,
            type: 'file',
            fileData: base64,
            fileName: file.name,
            fileSize: file.size,
            timestamp: new Date(),
            status: 'sent',
            reactions: []
        };

        await storage.addMessage(currentChat.id, message);
    }

    loadMessages();
    playSound('message');
    scrollToBottom(document.getElementById('messagesContainer'));
    loadChats();

    showToast(`${file.name} gönderildi`, 'success');
}

// Initialize drag & drop
document.addEventListener('DOMContentLoaded', () => {
    setupDragAndDrop();

    // Backup buttons
    const exportBackupBtn = document.getElementById('exportBackupBtn');
    if (exportBackupBtn) {
        exportBackupBtn.addEventListener('click', exportAllData);
    }

    const importBackupBtn = document.getElementById('importBackupBtn');
    if (importBackupBtn) {
        importBackupBtn.addEventListener('click', importData);
    }

    // Auto backup schedule
    scheduleAutoBackup();
});

// Expose global functions
window.openSettingsModal = openSettingsModal;
window.openNewChatModal = openNewChatModal;
window.startPrivateChat = startPrivateChat;
window.openNewGroupModal = openNewGroupModal;
window.toggleMemberSelection = toggleMemberSelection;
window.createGroup = createGroup;
window.uploadGroupAvatar = uploadGroupAvatar;
window.filterChats = filterChats;
window.openChatInfo = openChatInfo;
window.blockUser = blockUser;
window.leaveGroup = leaveGroup;
window.sendFile = sendFile;
window.startVoiceRecording = startVoiceRecording;
window.viewImage = viewImage;
window.addGroupMembers = addGroupMembers;
window.removeGroupMember = removeGroupMember;
window.editGroup = editGroup;
window.openMediaGallery = openMediaGallery;
window.searchInChat = searchInChat;
window.clearChat = clearChat;
window.exportChat = exportChat;