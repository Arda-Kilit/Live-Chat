// ========================================
// STORAGE MANAGER - IndexedDB + localStorage Hybrid
// ========================================

class StorageManager {
    constructor() {
        this.dbName = 'SuperChatDB';
        this.dbVersion = 1;
        this.db = null;
        this.isInitialized = false;
        this.initPromise = null;

        // localStorage için fallback (küçük veriler)
        this.settingsStorage = localStorage;

        // Şifre hash'i için salt
        this.salt = 'superchat-salt-2024';

        this.init();
    }

    async init() {
        if (this.initPromise) return this.initPromise;

        this.initPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onerror = () => {
                console.error('IndexedDB açılamadı, localStorage kullanılacak');
                this.useLocalStorage = true;
                this.initLocalStorage();
                resolve();
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                this.useLocalStorage = false;
                this.isInitialized = true;
                console.log('IndexedDB başarıyla açıldı');
                this.migrateFromLocalStorage();
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Users store
                if (!db.objectStoreNames.contains('users')) {
                    const userStore = db.createObjectStore('users', { keyPath: 'id' });
                    userStore.createIndex('username', 'username', { unique: true });
                    userStore.createIndex('email', 'email', { unique: true });
                }

                // Chats store
                if (!db.objectStoreNames.contains('chats')) {
                    const chatStore = db.createObjectStore('chats', { keyPath: 'id' });
                    chatStore.createIndex('participants', 'participants', { multiEntry: true });
                    chatStore.createIndex('updatedAt', 'updatedAt');
                }

                // Messages store (büyük veriler için)
                if (!db.objectStoreNames.contains('messages')) {
                    const messageStore = db.createObjectStore('messages', { keyPath: 'id' });
                    messageStore.createIndex('chatId', 'chatId');
                    messageStore.createIndex('timestamp', 'timestamp');
                }

                // Groups store
                if (!db.objectStoreNames.contains('groups')) {
                    db.createObjectStore('groups', { keyPath: 'id' });
                }

                // Blocked users store
                if (!db.objectStoreNames.contains('blocked')) {
                    db.createObjectStore('blocked', { keyPath: 'userId' });
                }
            };
        });

        return this.initPromise;
    }

    initLocalStorage() {
        if (!localStorage.getItem('superchat_users')) {
            this.createDemoUsers();
        }
        if (!localStorage.getItem('superchat_chats')) {
            localStorage.setItem('superchat_chats', JSON.stringify([]));
        }
        if (!localStorage.getItem('superchat_messages')) {
            localStorage.setItem('superchat_messages', JSON.stringify({}));
        }
        if (!localStorage.getItem('superchat_groups')) {
            localStorage.setItem('superchat_groups', JSON.stringify({}));
        }
        if (!localStorage.getItem('superchat_blocked')) {
            localStorage.setItem('superchat_blocked', JSON.stringify([]));
        }
        if (!localStorage.getItem('superchat_settings')) {
            localStorage.setItem('superchat_settings', JSON.stringify(this.defaultSettings));
        }
    }

    async migrateFromLocalStorage() {
        // localStorage'dan IndexedDB'ye veri taşı
        const users = localStorage.getItem('superchat_users');
        const chats = localStorage.getItem('superchat_chats');
        const messages = localStorage.getItem('superchat_messages');
        const groups = localStorage.getItem('superchat_groups');
        const blocked = localStorage.getItem('superchat_blocked');

        if (users) {
            const usersData = JSON.parse(users);
            for (const user of usersData) {
                await this.addUserToDB(user);
            }
        }

        if (chats) {
            const chatsData = JSON.parse(chats);
            for (const chat of chatsData) {
                await this.addChatToDB(chat);
            }
        }

        if (messages) {
            const messagesData = JSON.parse(messages);
            for (const [chatId, msgList] of Object.entries(messagesData)) {
                for (const msg of msgList) {
                    await this.addMessageToDB(msg);
                }
            }
        }
    }

    // ========================================
    // HASHING - Güvenlik için
    // ========================================

    async hashPassword(password) {
        const encoder = new TextEncoder();
        const data = encoder.encode(password + this.salt);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    async verifyPassword(password, hash) {
        const hashedInput = await this.hashPassword(password);
        return hashedInput === hash;
    }

    // ========================================
    // USER OPERATIONS
    // ========================================

    async getUsers() {
        if (this.useLocalStorage) {
            return JSON.parse(localStorage.getItem('superchat_users') || '[]');
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['users'], 'readonly');
            const store = transaction.objectStore('users');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async addUserToDB(user) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['users'], 'readwrite');
            const store = transaction.objectStore('users');
            const request = store.add(user);

            request.onsuccess = () => resolve(user);
            request.onerror = () => reject(request.error);
        });
    }

    async updateUserInDB(userId, updates) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['users'], 'readwrite');
            const store = transaction.objectStore('users');
            const getRequest = store.get(userId);

            getRequest.onsuccess = () => {
                const user = getRequest.result;
                if (user) {
                    const updated = { ...user, ...updates };
                    const putRequest = store.put(updated);
                    putRequest.onsuccess = () => resolve(updated);
                    putRequest.onerror = () => reject(putRequest.error);
                } else {
                    reject(new Error('User not found'));
                }
            };
            getRequest.onerror = () => reject(getRequest.error);
        });
    }

    async getUserById(id) {
        if (this.useLocalStorage) {
            const users = this.getUsersSync();
            return users.find(u => u.id === id);
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['users'], 'readonly');
            const store = transaction.objectStore('users');
            const request = store.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getUserByEmailOrUsername(input) {
        const users = await this.getUsers();
        return users.find(u => u.email === input || u.username === input);
    }

    getUsersSync() {
        return JSON.parse(localStorage.getItem('superchat_users') || '[]');
    }

    async createUser(userData) {
        const hashedPassword = await this.hashPassword(userData.password);

        const newUser = {
            id: generateId(),
            fullname: userData.fullname,
            username: userData.username,
            email: userData.email,
            phone: userData.phone,
            password: hashedPassword,
            avatar: null,
            bio: 'Merhaba! SuperChat kullanıcısıyım.',
            online: true,
            lastSeen: new Date(),
            createdAt: new Date()
        };

        if (this.useLocalStorage) {
            const users = this.getUsersSync();
            users.push(newUser);
            localStorage.setItem('superchat_users', JSON.stringify(users));
            return newUser;
        }

        await this.addUserToDB(newUser);
        return newUser;
    }

    async updateUser(userId, updates) {
        if (this.useLocalStorage) {
            const users = this.getUsersSync();
            const index = users.findIndex(u => u.id === userId);
            if (index !== -1) {
                users[index] = { ...users[index], ...updates };
                localStorage.setItem('superchat_users', JSON.stringify(users));
                return users[index];
            }
            return null;
        }

        return this.updateUserInDB(userId, updates);
    }

    // ========================================
    // CHAT OPERATIONS
    // ========================================

    async getChats() {
        if (this.useLocalStorage) {
            return JSON.parse(localStorage.getItem('superchat_chats') || '[]');
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['chats'], 'readonly');
            const store = transaction.objectStore('chats');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async addChatToDB(chat) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['chats'], 'readwrite');
            const store = transaction.objectStore('chats');
            const request = store.add(chat);

            request.onsuccess = () => resolve(chat);
            request.onerror = () => reject(request.error);
        });
    }

    async createChat(chatData) {
        const newChat = {
            id: generateId(),
            ...chatData,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        if (this.useLocalStorage) {
            const chats = JSON.parse(localStorage.getItem('superchat_chats') || '[]');
            chats.push(newChat);
            localStorage.setItem('superchat_chats', JSON.stringify(chats));
            return newChat;
        }

        await this.addChatToDB(newChat);
        return newChat;
    }

    async getChatById(chatId) {
        if (this.useLocalStorage) {
            const chats = JSON.parse(localStorage.getItem('superchat_chats') || '[]');
            return chats.find(c => c.id === chatId);
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['chats'], 'readonly');
            const store = transaction.objectStore('chats');
            const request = store.get(chatId);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async updateChat(chatId, updates) {
        const chat = await this.getChatById(chatId);
        if (!chat) return null;

        const updated = { ...chat, ...updates, updatedAt: new Date() };

        if (this.useLocalStorage) {
            const chats = JSON.parse(localStorage.getItem('superchat_chats') || '[]');
            const index = chats.findIndex(c => c.id === chatId);
            if (index !== -1) {
                chats[index] = updated;
                localStorage.setItem('superchat_chats', JSON.stringify(chats));
            }
            return updated;
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['chats'], 'readwrite');
            const store = transaction.objectStore('chats');
            const request = store.put(updated);

            request.onsuccess = () => resolve(updated);
            request.onerror = () => reject(request.error);
        });
    }

    async deleteChat(chatId) {
        if (this.useLocalStorage) {
            const chats = JSON.parse(localStorage.getItem('superchat_chats') || '[]');
            const filtered = chats.filter(c => c.id !== chatId);
            localStorage.setItem('superchat_chats', JSON.stringify(filtered));

            const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
            delete messages[chatId];
            localStorage.setItem('superchat_messages', JSON.stringify(messages));
            return;
        }

        // Delete chat
        await new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['chats'], 'readwrite');
            const store = transaction.objectStore('chats');
            const request = store.delete(chatId);
            request.onsuccess = resolve;
            request.onerror = () => reject(request.error);
        });

        // Delete messages in chat
        await this.deleteMessagesByChatId(chatId);
    }

    // ========================================
    // MESSAGE OPERATIONS
    // ========================================

    async addMessageToDB(message) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['messages'], 'readwrite');
            const store = transaction.objectStore('messages');
            const request = store.add(message);

            request.onsuccess = () => resolve(message);
            request.onerror = () => reject(request.error);
        });
    }

    async addMessage(chatId, message) {
        if (this.useLocalStorage) {
            const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
            if (!messages[chatId]) messages[chatId] = [];
            messages[chatId].push(message);
            localStorage.setItem('superchat_messages', JSON.stringify(messages));
            await this.updateChat(chatId, { updatedAt: new Date() });
            return message;
        }

        await this.addMessageToDB(message);
        await this.updateChat(chatId, { updatedAt: new Date() });
        return message;
    }

    async getChatMessages(chatId) {
        if (this.useLocalStorage) {
            const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
            return messages[chatId] || [];
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['messages'], 'readonly');
            const store = transaction.objectStore('messages');
            const index = store.index('chatId');
            const request = index.getAll(chatId);

            request.onsuccess = () => {
                const messages = request.result;
                messages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
                resolve(messages);
            };
            request.onerror = () => reject(request.error);
        });
    }

    async deleteMessage(chatId, messageId) {
        if (this.useLocalStorage) {
            const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
            if (messages[chatId]) {
                messages[chatId] = messages[chatId].filter(m => m.id !== messageId);
                localStorage.setItem('superchat_messages', JSON.stringify(messages));
            }
            return;
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['messages'], 'readwrite');
            const store = transaction.objectStore('messages');
            const request = store.delete(messageId);

            request.onsuccess = resolve;
            request.onerror = () => reject(request.error);
        });
    }

    async deleteMessagesByChatId(chatId) {
        const messages = await this.getChatMessages(chatId);
        for (const msg of messages) {
            await this.deleteMessage(chatId, msg.id);
        }
    }

    // ========================================
    // GROUP OPERATIONS
    // ========================================

    async getGroups() {
        if (this.useLocalStorage) {
            return JSON.parse(localStorage.getItem('superchat_groups') || '{}');
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['groups'], 'readonly');
            const store = transaction.objectStore('groups');
            const request = store.getAll();

            request.onsuccess = () => {
                const groups = {};
                request.result.forEach(g => { groups[g.id] = g; });
                resolve(groups);
            };
            request.onerror = () => reject(request.error);
        });
    }

    async getGroupById(groupId) {
        const groups = await this.getGroups();
        return groups[groupId];
    }

    async createGroup(groupData) {
        if (this.useLocalStorage) {
            const groups = JSON.parse(localStorage.getItem('superchat_groups') || '{}');
            groups[groupData.id] = groupData;
            localStorage.setItem('superchat_groups', JSON.stringify(groups));
            return groupData;
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['groups'], 'readwrite');
            const store = transaction.objectStore('groups');
            const request = store.add(groupData);

            request.onsuccess = () => resolve(groupData);
            request.onerror = () => reject(request.error);
        });
    }

    async updateGroup(groupId, updates) {
        const group = await this.getGroupById(groupId);
        if (!group) return null;

        const updated = { ...group, ...updates };

        if (this.useLocalStorage) {
            const groups = JSON.parse(localStorage.getItem('superchat_groups') || '{}');
            groups[groupId] = updated;
            localStorage.setItem('superchat_groups', JSON.stringify(groups));
            return updated;
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['groups'], 'readwrite');
            const store = transaction.objectStore('groups');
            const request = store.put(updated);

            request.onsuccess = () => resolve(updated);
            request.onerror = () => reject(request.error);
        });
    }

    // ========================================
    // BLOCKED USERS
    // ========================================

    async getBlockedUsers() {
        if (this.useLocalStorage) {
            return JSON.parse(localStorage.getItem('superchat_blocked') || '[]');
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['blocked'], 'readonly');
            const store = transaction.objectStore('blocked');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result.map(b => b.userId));
            request.onerror = () => reject(request.error);
        });
    }

    async isBlocked(userId) {
        const blocked = await this.getBlockedUsers();
        return blocked.includes(userId);
    }

    async blockUser(userId) {
        if (this.useLocalStorage) {
            const blocked = JSON.parse(localStorage.getItem('superchat_blocked') || '[]');
            if (!blocked.includes(userId)) {
                blocked.push(userId);
                localStorage.setItem('superchat_blocked', JSON.stringify(blocked));
            }
            return;
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['blocked'], 'readwrite');
            const store = transaction.objectStore('blocked');
            const request = store.add({ userId });

            request.onsuccess = resolve;
            request.onerror = () => reject(request.error);
        });
    }

    async unblockUser(userId) {
        if (this.useLocalStorage) {
            const blocked = JSON.parse(localStorage.getItem('superchat_blocked') || '[]');
            const filtered = blocked.filter(id => id !== userId);
            localStorage.setItem('superchat_blocked', JSON.stringify(filtered));
            return;
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['blocked'], 'readwrite');
            const store = transaction.objectStore('blocked');
            const request = store.delete(userId);

            request.onsuccess = resolve;
            request.onerror = () => reject(request.error);
        });
    }

    // ========================================
    // SETTINGS
    // ========================================

    defaultSettings = {
        theme: 'light',
        notificationsEnabled: true,
        soundEnabled: true,
        lastSeenEnabled: true,
        profilePhotoEnabled: true
    };

    getSettings() {
        return JSON.parse(localStorage.getItem('superchat_settings') || JSON.stringify(this.defaultSettings));
    }

    saveSettings(settings) {
        localStorage.setItem('superchat_settings', JSON.stringify(settings));
    }

    // ========================================
    // SESSION
    // ========================================

    getCurrentUser() {
        const userData = localStorage.getItem('superchat_current_user');
        return userData ? JSON.parse(userData) : null;
    }

    setCurrentUser(user) {
        if (user) {
            localStorage.setItem('superchat_current_user', JSON.stringify(user));
        } else {
            localStorage.removeItem('superchat_current_user');
        }
    }

    clearSession() {
        this.setCurrentUser(null);
    }

    // ========================================
    // EXPORT/IMPORT
    // ========================================

    async exportAllData() {
        const users = await this.getUsers();
        const chats = await this.getChats();
        const messages = {};

        for (const chat of chats) {
            messages[chat.id] = await this.getChatMessages(chat.id);
        }

        const groups = await this.getGroups();
        const blocked = await this.getBlockedUsers();
        const settings = this.getSettings();

        const exportData = {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            users,
            chats,
            messages,
            groups,
            blocked,
            settings
        };

        return exportData;
    }

    async importData(data) {
        try {
            // Clear existing data
            const currentChats = await this.getChats();
            for (const chat of currentChats) {
                await this.deleteChat(chat.id);
            }

            // Import users
            for (const user of data.users) {
                await this.addUserToDB(user);
            }

            // Import chats
            for (const chat of data.chats) {
                await this.addChatToDB(chat);
            }

            // Import messages
            for (const [chatId, messages] of Object.entries(data.messages)) {
                for (const msg of messages) {
                    await this.addMessageToDB(msg);
                }
            }

            // Import groups
            for (const group of Object.values(data.groups)) {
                await this.createGroup(group);
            }

            // Import blocked users
            for (const userId of data.blocked) {
                await this.blockUser(userId);
            }

            // Import settings
            if (data.settings) {
                this.saveSettings(data.settings);
            }

            return true;
        } catch (error) {
            console.error('Import error:', error);
            return false;
        }
    }

    // ========================================
    // DEMO USERS
    // ========================================

    createDemoUsers() {
        const demoUsers = [
            { id: '1', fullname: 'Ahmet Yılmaz', username: 'ahmet', email: 'ahmet@example.com', phone: '+905551234567', password: '123456', avatar: null, bio: 'Yazılım geliştirici | Teknoloji tutkunu', online: false, lastSeen: new Date(), createdAt: new Date() },
            { id: '2', fullname: 'Ayşe Demir', username: 'ayse', email: 'ayse@example.com', phone: '+905551234568', password: '123456', avatar: null, bio: 'UI/UX Tasarımcı | Sanatsever', online: false, lastSeen: new Date(), createdAt: new Date() },
            { id: '3', fullname: 'Mehmet Kaya', username: 'mehmet', email: 'mehmet@example.com', phone: '+905551234569', password: '123456', avatar: null, bio: 'Girişimci | Seyahat sever', online: false, lastSeen: new Date(), createdAt: new Date() },
            { id: '4', fullname: 'Zeynep Şahin', username: 'zeynep', email: 'zeynep@example.com', phone: '+905551234570', password: '123456', avatar: null, bio: 'Fotoğrafçı | Doğa aşığı', online: false, lastSeen: new Date(), createdAt: new Date() },
            { id: '5', fullname: 'Can Yücel', username: 'can', email: 'can@example.com', phone: '+905551234571', password: '123456', avatar: null, bio: 'Müzisyen | Sanatçı', online: false, lastSeen: new Date(), createdAt: new Date() },
            { id: '6', fullname: 'Elif Yıldız', username: 'elif', email: 'elif@example.com', phone: '+905551234572', password: '123456', avatar: null, bio: 'Yazar | Editör', online: false, lastSeen: new Date(), createdAt: new Date() }
        ];

        localStorage.setItem('superchat_users', JSON.stringify(demoUsers));
    }
}

// Global storage instance
const storage = new StorageManager();
