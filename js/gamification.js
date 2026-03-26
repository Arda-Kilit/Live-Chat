// ========================================
// GAMIFICATION MANAGER - SuperChat
// ========================================

class GamificationManager {
    constructor() {
        this.badges = [
            { id: 'first_donation', name: 'İlk Bağış', description: 'İlk bağışını yaptın!', icon: '🎁', condition: (s) => s.totalDonations >= 1 },
            { id: 'supporter', name: 'Destekçi', description: '100 ₺ bağış yaptın', icon: '🤝', condition: (s) => s.totalAmount >= 100 },
            { id: 'generous', name: 'Cömert', description: '500 ₺ bağış yaptın', icon: '💎', condition: (s) => s.totalAmount >= 500 },
            { id: 'patron', name: 'Patron', description: '1000 ₺ bağış yaptın', icon: '👑', condition: (s) => s.totalAmount >= 1000 },
            { id: 'active', name: 'Aktif Kullanıcı', description: '50 mesaj gönderdin', icon: '💬', condition: (s) => s.totalMessages >= 50 }
        ];

        this.userStats = {
            totalDonations: 0,
            totalAmount: 0,
            totalMessages: 0,
            earnedBadges: []
        };

        this.init();
    }

    async init() {
        await this.loadStats();

        document.addEventListener('click', (e) => {
            if (e.target.closest('#viewBadgesBtn')) {
                this.showBadgesModal();
            }
        });
    }

    async loadStats() {
        const user = storage.getCurrentUser();
        if (user) {
            const saved = localStorage.getItem(`superchat_stats_${user.id}`);
            if (saved) {
                this.userStats = JSON.parse(saved);
            }
        }
    }

    saveStats() {
        const user = storage.getCurrentUser();
        if (user) {
            localStorage.setItem(`superchat_stats_${user.id}`, JSON.stringify(this.userStats));
        }
    }

    async handleDonation(donation) {
        this.userStats.totalDonations++;
        this.userStats.totalAmount += donation.amount;
        this.saveStats();

        const newBadges = this.checkNewBadges();
        newBadges.forEach(badge => this.showBadgeNotification(badge));
    }

    handleMessage() {
        this.userStats.totalMessages++;
        this.saveStats();

        const newBadges = this.checkNewBadges();
        newBadges.forEach(badge => this.showBadgeNotification(badge));
    }

    checkNewBadges() {
        const newBadges = [];

        this.badges.forEach(badge => {
            if (!this.userStats.earnedBadges.includes(badge.id) && badge.condition(this.userStats)) {
                this.userStats.earnedBadges.push(badge.id);
                newBadges.push(badge);
            }
        });

        if (newBadges.length) this.saveStats();
        return newBadges;
    }

    showBadgeNotification(badge) {
        showToast(`${badge.icon} Yeni Rozet: ${badge.name} - ${badge.description}`, 'success', 4000);

        if (animationManager) {
            animationManager.showLottieAnimation('star');
        }
    }

    async showBadgesModal() {
        const modal = document.getElementById('badgesModal');
        if (!modal) return;

        const container = document.getElementById('badgesContainer');
        if (container) {
            container.innerHTML = this.badges.map(badge => `
                <div class="badge-card ${this.userStats.earnedBadges.includes(badge.id) ? 'earned' : 'locked'}">
                    <div class="badge-icon">${badge.icon}</div>
                    <div class="badge-name">${badge.name}</div>
                    <div class="badge-desc">${badge.description}</div>
                </div>
            `).join('');
        }

        modal.style.display = 'flex';

        const closeBtn = modal.querySelector('.close-modal');
        if (closeBtn) closeBtn.onclick = () => modal.style.display = 'none';
        modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
    }
}

const gamificationManager = new GamificationManager();