class StorageManager {
    constructor() {
        this.defaultUsers = [
            { id: '1', fullname: 'Ahmet Yılmaz', username: 'ahmet', email: 'ahmet@example.com', phone: '+905551234567', password: '123456', avatar: null, bio: 'Yazılım geliştirici', online: true, lastSeen: new Date() },
            { id: '2', fullname: 'Ayşe Demir', username: 'ayse', email: 'ayse@example.com', phone: '+905551234568', password: '123456', avatar: null, bio: 'UI/UX Tasarımcı', online: false, lastSeen: new Date() },
            { id: '3', fullname: 'Mehmet Kaya', username: 'mehmet', email: 'mehmet@example.com', phone: '+905551234569', password: '123456', avatar: null, bio: 'Girişimci', online: false, lastSeen: new Date() }
        ];

        this.init();
    }

    init() {
        if (!localStorage.getItem('superchat_users')) {
            localStorage.setItem('superchat_users', JSON.stringify(this.defaultUsers));
        }
        if (!localStorage.getItem('superchat_chats')) {
            localStorage.setItem('superchat_chats', '[]');
        }
        if (!localStorage.getItem('superchat_messages')) {
            localStorage.setItem('superchat_messages', '{}');
        }
        if (!localStorage.getItem('superchat_donations')) {
            localStorage.setItem('superchat_donations', '[]');
        }
        if (!localStorage.getItem('superchat_settings')) {
            localStorage.setItem('superchat_settings', JSON.stringify({ soundEnabled: true, notificationsEnabled: true, theme: 'telegram' }));
        }
    }

    async getUsers() {
        return JSON.parse(localStorage.getItem('superchat_users') || '[]');
    }

    async getUserById(id) {
        const users = await this.getUsers();
        return users.find(u => u.id === id);
    }

    async getUserByEmailOrUsername(input) {
        const users = await this.getUsers();
        return users.find(u => u.email === input || u.username === input);
    }

    async createUser(data) {
        const users = await this.getUsers();
        const newUser = {
            id: generateId(),
            fullname: data.fullname,
            username: data.username,
            email: data.email,
            phone: data.phone,
            password: data.password,
            avatar: null,
            bio: 'Merhaba! SuperChat kullanıcısıyım.',
            online: true,
            lastSeen: new Date(),
            createdAt: new Date()
        };
        users.push(newUser);
        localStorage.setItem('superchat_users', JSON.stringify(users));
        return newUser;
    }

    async updateUser(id, updates) {
        const users = await this.getUsers();
        const index = users.findIndex(u => u.id === id);
        if (index !== -1) {
            users[index] = { ...users[index], ...updates };
            localStorage.setItem('superchat_users', JSON.stringify(users));
            return users[index];
        }
        return null;
    }

    async getChats() {
        return JSON.parse(localStorage.getItem('superchat_chats') || '[]');
    }

    async createChat(data) {
        const chats = await this.getChats();
        const newChat = {
            id: generateId(),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        chats.push(newChat);
        localStorage.setItem('superchat_chats', JSON.stringify(chats));
        return newChat;
    }

    async getChatById(id) {
        const chats = await this.getChats();
        return chats.find(c => c.id === id);
    }

    async updateChat(id, updates) {
        const chats = await this.getChats();
        const index = chats.findIndex(c => c.id === id);
        if (index !== -1) {
            chats[index] = { ...chats[index], ...updates, updatedAt: new Date() };
            localStorage.setItem('superchat_chats', JSON.stringify(chats));
            return chats[index];
        }
        return null;
    }

    async getChatMessages(chatId) {
        const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
        return (messages[chatId] || []).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    }

    async addMessage(chatId, message) {
        const messages = JSON.parse(localStorage.getItem('superchat_messages') || '{}');
        if (!messages[chatId]) messages[chatId] = [];
        messages[chatId].push(message);
        localStorage.setItem('superchat_messages', JSON.stringify(messages));
        await this.updateChat(chatId, { updatedAt: new Date() });
        return message;
    }

    async getDonations() {
        return JSON.parse(localStorage.getItem('superchat_donations') || '[]');
    }

    async addDonation(donation) {
        const donations = await this.getDonations();
        donations.unshift(donation);
        localStorage.setItem('superchat_donations', JSON.stringify(donations));
        return donation;
    }

    getCurrentUser() {
        const user = localStorage.getItem('superchat_current_user');
        return user ? JSON.parse(user) : null;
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

    getSettings() {
        return JSON.parse(localStorage.getItem('superchat_settings') || '{}');
    }

    saveSettings(settings) {
        localStorage.setItem('superchat_settings', JSON.stringify(settings));
    }
}

const storage = new StorageManager();