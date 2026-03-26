// js/websocket.js
class SuperChatWebSocket {
    constructor() {
        this.socket = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        this.reconnectDelay = 3000;
        this.messageHandlers = new Map();
        this.isConnected = false;
        this.pendingMessages = [];
    }

    connect(token) {
        // Demo WebSocket - Gerçek projede sunucu adresinizi yazın
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws?token=${token}`;

        try {
            this.socket = new WebSocket(wsUrl);

            this.socket.onopen = () => {
                console.log('✅ WebSocket bağlantısı kuruldu');
                this.isConnected = true;
                this.reconnectAttempts = 0;
                this.trigger('connection:established', { status: 'connected' });

                // Bekleyen mesajları gönder
                while (this.pendingMessages.length) {
                    this.send(this.pendingMessages.shift());
                }
            };

            this.socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleMessage(data);
                } catch (e) {
                    console.error('Mesaj parse hatası:', e);
                }
            };

            this.socket.onclose = () => {
                console.log('⚠️ WebSocket bağlantısı kapandı');
                this.isConnected = false;
                this.attemptReconnect();
            };

            this.socket.onerror = (error) => {
                console.error('❌ WebSocket hatası:', error);
                this.trigger('connection:error', error);
            };
        } catch (error) {
            console.error('Bağlantı hatası:', error);
            this.attemptReconnect();
        }
    }

    handleMessage(data) {
        switch (data.type) {
            case 'donation':
                this.trigger('donation:received', data.payload);
                break;
            case 'message':
                this.trigger('message:received', data.payload);
                break;
            case 'typing':
                this.trigger('typing:indicator', data.payload);
                break;
            case 'leaderboard:update':
                this.trigger('leaderboard:update', data.payload);
                break;
            case 'user:levelup':
                this.trigger('user:levelup', data.payload);
                break;
            case 'badge:earned':
                this.trigger('badge:earned', data.payload);
                break;
            default:
                console.log('Bilinmeyen mesaj tipi:', data.type);
        }
    }

    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log('Maksimum yeniden bağlanma denemesi aşıldı');
            this.trigger('connection:failed', { message: 'Bağlantı kurulamadı' });
            return;
        }

        this.reconnectAttempts++;
        console.log(`${this.reconnectAttempts}/${this.maxReconnectAttempts} yeniden bağlanma deneniyor...`);

        setTimeout(() => {
            const token = localStorage.getItem('auth_token');
            if (token) {
                this.connect(token);
            }
        }, this.reconnectDelay * this.reconnectAttempts);
    }

    send(type, payload) {
        const message = JSON.stringify({ type, payload });

        if (this.isConnected && this.socket?.readyState === WebSocket.OPEN) {
            this.socket.send(message);
        } else {
            this.pendingMessages.push({ type, payload });
        }
    }

    on(event, handler) {
        if (!this.messageHandlers.has(event)) {
            this.messageHandlers.set(event, []);
        }
        this.messageHandlers.get(event).push(handler);
    }

    trigger(event, data) {
        const handlers = this.messageHandlers.get(event);
        if (handlers) {
            handlers.forEach(handler => handler(data));
        }
    }

    disconnect() {
        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }
        this.isConnected = false;
    }
}

// Global instance
window.superchatWS = new SuperChatWebSocket();