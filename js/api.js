// ========================================
// API & WEB SOCKET MANAGER - SuperChat
// ========================================

class APIManager {
    constructor() {
        // Gerçek backend URL'leri (ileride değiştirilecek)
        this.baseURL = null; // Backend yoksa null bırak
        this.wsURL = null;
        this.socket = null;
        this.listeners = {};
        this.isConnected = false;
        this.useLocalStorage = true; // Fallback olarak localStorage kullan
    }

    /**
     * API'nin hazır olup olmadığını kontrol et
     */
    isBackendAvailable() {
        return this.baseURL !== null && this.baseURL !== '';
    }

    /**
     * Connect to WebSocket (sadece backend varsa)
     */
    connectWebSocket(token) {
        if (!this.isBackendAvailable() || !this.wsURL) {
            console.log('WebSocket: Backend mevcut değil, localStorage modunda çalışılıyor');
            this.trigger('connection', { status: 'connected', mode: 'local' });
            return;
        }

        this.socket = new WebSocket(`${this.wsURL}?token=${token}`);

        this.socket.onopen = () => {
            console.log('WebSocket connected');
            this.isConnected = true;
            this.trigger('connection', { status: 'connected', mode: 'remote' });
        };

        this.socket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.trigger(data.type, data.payload);
            } catch (error) {
                console.error('WebSocket message parse error:', error);
            }
        };

        this.socket.onclose = () => {
            console.log('WebSocket disconnected');
            this.isConnected = false;
            this.trigger('connection', { status: 'disconnected' });
        };

        this.socket.onerror = (error) => {
            console.error('WebSocket error:', error);
            this.trigger('error', error);
        };
    }

    /**
     * Send message via WebSocket
     */
    sendWebSocket(type, payload) {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({ type, payload }));
        }
    }

    /**
     * Register event listener
     */
    on(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    /**
     * Trigger event
     */
    trigger(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(callback => callback(data));
        }
    }

    /**
     * Make HTTP request (backend yoksa storage'a yönlendir)
     */
    async request(endpoint, options = {}) {
        // Backend yoksa storage'a yönlendir
        if (!this.isBackendAvailable()) {
            return this.handleLocalRequest(endpoint, options);
        }

        const token = localStorage.getItem('auth_token');
        const csrfToken = getCsrfToken();

        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` }),
            ...(csrfToken && { 'X-CSRF-Token': csrfToken }),
            ...options.headers
        };

        const config = {
            method: options.method || 'GET',
            headers,
            ...options
        };

        if (options.body && typeof options.body === 'object') {
            config.body = JSON.stringify(options.body);
        }

        try {
            const response = await fetch(`${this.baseURL}${endpoint}`, config);

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const error = new Error(errorData.message || `HTTP ${response.status}`);
                error.status = response.status;
                error.data = errorData;
                throw error;
            }

            return response.json();
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    }

    /**
     * Backend yoksa localStorage üzerinden istekleri işle
     */
    async handleLocalRequest(endpoint, options) {
        const method = options.method || 'GET';
        const body = options.body;

        // Auth endpoints
        if (endpoint === '/auth/login' && method === 'POST') {
            const { emailOrUsername, password } = body;
            const user = storage.getUserByEmailOrUsername(emailOrUsername);
            if (!user || user.password !== password) {
                throw new Error('Kullanıcı adı veya şifre hatalı');
            }
            storage.updateUser(user.id, { online: true, lastSeen: new Date() });
            storage.setCurrentUser(user);
            return { user, token: 'demo-token' };
        }

        if (endpoint === '/auth/register' && method === 'POST') {
            const newUser = storage.createUser(body);
            return { user: newUser };
        }

        if (endpoint === '/auth/logout' && method === 'POST') {
            const currentUser = storage.getCurrentUser();
            if (currentUser) {
                storage.updateUser(currentUser.id, { online: false, lastSeen: new Date() });
            }
            storage.clearSession();
            return { success: true };
        }

        // User endpoints
        if (endpoint === '/users/me' && method === 'GET') {
            const user = storage.getCurrentUser();
            if (!user) throw new Error('Oturum açılmamış');
            return user;
        }

        if (endpoint === '/users/me' && method === 'PUT') {
            const currentUser = storage.getCurrentUser();
            if (!currentUser) throw new Error('Oturum açılmamış');
            const updated = storage.updateUser(currentUser.id, body);
            storage.setCurrentUser(updated);
            return updated;
        }

        // Chats endpoints
        if (endpoint === '/chats' && method === 'GET') {
            const user = storage.getCurrentUser();
            const chats = storage.getChats();
            return chats.filter(chat => chat.participants.includes(user.id));
        }

        if (endpoint === '/chats' && method === 'POST') {
            const newChat = storage.createChat(body);
            return newChat;
        }

        if (endpoint.match(/^\/chats\/(.+)$/) && method === 'GET') {
            const chatId = endpoint.match(/^\/chats\/(.+)$/)[1];
            const chat = storage.getChatById(chatId);
            if (!chat) throw new Error('Sohbet bulunamadı');
            return chat;
        }

        if (endpoint.match(/^\/chats\/(.+)$/) && method === 'PUT') {
            const chatId = endpoint.match(/^\/chats\/(.+)$/)[1];
            const updated = storage.updateChat(chatId, body);
            return updated;
        }

        if (endpoint.match(/^\/chats\/(.+)$/) && method === 'DELETE') {
            const chatId = endpoint.match(/^\/chats\/(.+)$/)[1];
            storage.deleteChat(chatId);
            return { success: true };
        }

        // Messages endpoints
        if (endpoint.match(/^\/chats\/(.+)\/messages$/) && method === 'GET') {
            const chatId = endpoint.match(/^\/chats\/(.+)\/messages$/)[1];
            const messages = storage.getChatMessages(chatId);
            return messages;
        }

        if (endpoint.match(/^\/chats\/(.+)\/messages$/) && method === 'POST') {
            const chatId = endpoint.match(/^\/chats\/(.+)\/messages$/)[1];
            const user = storage.getCurrentUser();
            const message = {
                id: generateId(),
                senderId: user.id,
                chatId: chatId,
                ...body,
                timestamp: new Date(),
                status: 'sent',
                read: false,
                delivered: false,
                reactions: []
            };
            storage.addMessage(chatId, message);
            return message;
        }

        if (endpoint.match(/^\/chats\/(.+)\/messages\/(.+)$/) && method === 'PUT') {
            const match = endpoint.match(/^\/chats\/(.+)\/messages\/(.+)$/);
            const chatId = match[1];
            const messageId = match[2];
            const messages = storage.getChatMessages(chatId);
            const message = messages.find(m => m.id === messageId);
            if (message) {
                message.text = body.text;
                message.edited = true;
                storage.saveMessages(storage.getMessages());
                return message;
            }
            throw new Error('Mesaj bulunamadı');
        }

        if (endpoint.match(/^\/chats\/(.+)\/messages\/(.+)$/) && method === 'DELETE') {
            const match = endpoint.match(/^\/chats\/(.+)\/messages\/(.+)$/);
            const chatId = match[1];
            const messageId = match[2];
            storage.deleteMessage(chatId, messageId);
            return { success: true };
        }

        // Groups endpoints
        if (endpoint === '/groups' && method === 'POST') {
            const groupId = generateId();
            const newGroup = {
                id: groupId,
                ...body,
                createdAt: new Date()
            };
            storage.createGroup(newGroup);
            storage.createChat({
                id: groupId,
                type: 'group',
                name: body.name,
                participants: body.members,
                createdAt: new Date()
            });
            return newGroup;
        }

        if (endpoint.match(/^\/groups\/(.+)$/) && method === 'GET') {
            const groupId = endpoint.match(/^\/groups\/(.+)$/)[1];
            const group = storage.getGroupById(groupId);
            if (!group) throw new Error('Grup bulunamadı');
            return group;
        }

        // Blocked users
        if (endpoint === '/users/blocked' && method === 'GET') {
            const blocked = storage.getBlockedUsers();
            return blocked;
        }

        if (endpoint.match(/^\/users\/blocked\/(.+)$/) && method === 'POST') {
            const userId = endpoint.match(/^\/users\/blocked\/(.+)$/)[1];
            storage.blockUser(userId);
            return { success: true };
        }

        if (endpoint.match(/^\/users\/blocked\/(.+)$/) && method === 'DELETE') {
            const userId = endpoint.match(/^\/users\/blocked\/(.+)$/)[1];
            storage.unblockUser(userId);
            return { success: true };
        }

        // Forgot password
        if (endpoint === '/auth/forgot-password' && method === 'POST') {
            // Simulate email send
            return { success: true };
        }

        console.warn('Unhandled local request:', endpoint, method);
        return { success: true };
    }

    // ========================================
    // API METHODS (Storage ile çalışan)
    // ========================================

    async login(emailOrUsername, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: { emailOrUsername, password }
        });
    }

    async register(userData) {
        return this.request('/auth/register', {
            method: 'POST',
            body: userData
        });
    }

    async logout() {
        return this.request('/auth/logout', { method: 'POST' });
    }

    async getCurrentUser() {
        return this.request('/users/me');
    }

    async updateProfile(profileData) {
        return this.request('/users/me', {
            method: 'PUT',
            body: profileData
        });
    }

    async updateAvatar(formData) {
        // LocalStorage'da avatar güncelleme
        const user = storage.getCurrentUser();
        const avatar = formData.get('avatar');
        if (avatar) {
            const base64 = await blobToBase64(avatar);
            const updated = storage.updateUser(user.id, { avatar: base64 });
            storage.setCurrentUser(updated);
            return updated;
        }
        return user;
    }

    async getChats() {
        return this.request('/chats');
    }

    async createChat(chatData) {
        return this.request('/chats', {
            method: 'POST',
            body: chatData
        });
    }

    async getChatById(chatId) {
        return this.request(`/chats/${chatId}`);
    }

    async updateChat(chatId, updates) {
        return this.request(`/chats/${chatId}`, {
            method: 'PUT',
            body: updates
        });
    }

    async deleteChat(chatId) {
        return this.request(`/chats/${chatId}`, { method: 'DELETE' });
    }

    async getMessages(chatId, page = 1, limit = 50) {
        return this.request(`/chats/${chatId}/messages?page=${page}&limit=${limit}`);
    }

    async sendMessage(chatId, messageData) {
        // WebSocket varsa oradan gönder
        if (this.socket && this.isConnected) {
            this.sendWebSocket('new_message', { chatId, ...messageData });
        }
        return this.request(`/chats/${chatId}/messages`, {
            method: 'POST',
            body: messageData
        });
    }

    async editMessage(chatId, messageId, text) {
        return this.request(`/chats/${chatId}/messages/${messageId}`, {
            method: 'PUT',
            body: { text }
        });
    }

    async deleteMessage(chatId, messageId, forEveryone = true) {
        return this.request(`/chats/${chatId}/messages/${messageId}`, {
            method: 'DELETE',
            body: { forEveryone }
        });
    }

    async addReaction(chatId, messageId, emoji) {
        return this.request(`/chats/${chatId}/messages/${messageId}/reactions`, {
            method: 'POST',
            body: { emoji }
        });
    }

    async createGroup(groupData) {
        return this.request('/groups', {
            method: 'POST',
            body: groupData
        });
    }

    async getGroup(groupId) {
        return this.request(`/groups/${groupId}`);
    }

    async getBlockedUsers() {
        return this.request('/users/blocked');
    }

    async blockUser(userId) {
        return this.request(`/users/blocked/${userId}`, { method: 'POST' });
    }

    async unblockUser(userId) {
        return this.request(`/users/blocked/${userId}`, { method: 'DELETE' });
    }
}

// Global API instance
const api = new APIManager();