// ========================================
// LEADERBOARD MANAGER - SuperChat
// ========================================

class LeaderboardManager {
    constructor() {
        this.donations = [];
        this.currentPeriod = 'all';
        this.init();
    }

    async init() {
        await this.loadDonations();

        document.addEventListener('click', (e) => {
            if (e.target.closest('#leaderboardBtn')) {
                this.showLeaderboard();
            }
        });
    }

    async loadDonations() {
        this.donations = await storage.getDonations();
    }

    async addDonation(donation) {
        this.donations.unshift(donation);
        localStorage.setItem('superchat_donations', JSON.stringify(this.donations));

        const modal = document.getElementById('leaderboardModal');
        if (modal && modal.style.display === 'flex') {
            this.renderLeaderboard();
        }
    }

    getDonationsByPeriod(period) {
        const now = new Date();
        let cutoff = new Date(0);

        switch (period) {
            case 'week':
                cutoff = new Date(now.setDate(now.getDate() - 7));
                break;
            case 'month':
                cutoff = new Date(now.setMonth(now.getMonth() - 1));
                break;
            default:
                cutoff = new Date(0);
        }

        return this.donations.filter(d => new Date(d.date) >= cutoff);
    }

    getLeaderboard(period = 'all') {
        const filtered = this.getDonationsByPeriod(period);
        const userTotals = {};

        filtered.forEach(d => {
            if (!userTotals[d.userId]) {
                userTotals[d.userId] = {
                    userId: d.userId,
                    userName: d.userName,
                    total: 0,
                    count: 0
                };
            }
            userTotals[d.userId].total += d.amount;
            userTotals[d.userId].count++;
        });

        return Object.values(userTotals).sort((a, b) => b.total - a.total).slice(0, 20);
    }

    async showLeaderboard() {
        const modal = document.getElementById('leaderboardModal');
        if (!modal) return;

        await this.loadDonations();
        this.renderLeaderboard();
        modal.style.display = 'flex';

        document.querySelectorAll('.leaderboard-filters .filter-btn').forEach(btn => {
            btn.onclick = () => {
                document.querySelectorAll('.leaderboard-filters .filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentPeriod = btn.dataset.period;
                this.renderLeaderboard();
            };
        });

        const closeBtn = modal.querySelector('.close-modal');
        if (closeBtn) closeBtn.onclick = () => modal.style.display = 'none';
        modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
    }

    async renderLeaderboard() {
        const container = document.getElementById('leaderboardList');
        if (!container) return;

        const leaderboard = this.getLeaderboard(this.currentPeriod);

        if (leaderboard.length === 0) {
            container.innerHTML = '<div style="text-align:center;padding:40px;">Henüz bağış yok</div>';
            return;
        }

        container.innerHTML = leaderboard.map((user, index) => `
            <div class="leaderboard-item">
                <div class="rank">${index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}</div>
                <div class="user">
                    <img class="user-avatar-small" src="${await this.getUserAvatar(user.userId)}" style="width:32px;height:32px;border-radius:50%;">
                    <span>${escapeHtml(user.userName)}</span>
                </div>
                <div class="amount">${user.total.toLocaleString()} ₺</div>
                <div class="count">${user.count} bağış</div>
            </div>
        `).join('');
    }

    async getUserAvatar(userId) {
        const user = await storage.getUserById(userId);
        return user?.avatar || getDefaultAvatar(user?.fullname || '?');
    }
}

const leaderboardManager = new LeaderboardManager();