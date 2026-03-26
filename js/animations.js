class AnimationManager {
    constructor() {
        this.canvas = document.getElementById('confettiCanvas');
        this.ctx = this.canvas?.getContext('2d');
        this.particles = [];
        this.animationId = null;

        if (this.canvas) {
            this.resizeCanvas();
            window.addEventListener('resize', () => this.resizeCanvas());
        }
    }

    resizeCanvas() {
        if (this.canvas) {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        }
    }

    showConfetti(duration = 3000) {
        if (!this.ctx) return;

        this.particles = [];
        const colors = ['#2aab6e', '#ff6b4a', '#ffd84a', '#4a9fff'];

        for (let i = 0; i < 150; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height - this.canvas.height,
                size: Math.random() * 8 + 4,
                color: colors[Math.floor(Math.random() * colors.length)],
                speedX: (Math.random() - 0.5) * 8,
                speedY: Math.random() * 10 + 5,
                rotation: Math.random() * 360,
                rotationSpeed: (Math.random() - 0.5) * 20
            });
        }

        if (this.animationId) cancelAnimationFrame(this.animationId);

        const startTime = Date.now();

        const animate = () => {
            if (!this.ctx) return;
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

            let allFinished = true;

            for (let p of this.particles) {
                if (p.y < this.canvas.height + p.size) {
                    allFinished = false;
                    p.x += p.speedX;
                    p.y += p.speedY;
                    p.rotation += p.rotationSpeed;

                    this.ctx.save();
                    this.ctx.translate(p.x, p.y);
                    this.ctx.rotate(p.rotation * Math.PI / 180);
                    this.ctx.fillStyle = p.color;
                    this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                    this.ctx.restore();
                }
            }

            if (allFinished || Date.now() - startTime > duration) {
                cancelAnimationFrame(this.animationId);
                this.animationId = null;
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            } else {
                this.animationId = requestAnimationFrame(animate);
            }
        };

        animate();
        playSound('notification');
    }

    animateMessage(element, isOwn = true) {
        if (!element) return;
        gsap.fromTo(element, {
            opacity: 0,
            x: isOwn ? 30 : -30,
            scale: 0.9
        }, {
            opacity: 1,
            x: 0,
            scale: 1,
            duration: 0.2,
            ease: 'back.out'
        });
    }

    glowMessage(element, amount) {
        if (!element) return;
        const intensity = Math.min(1, amount / 500);
        gsap.to(element, {
            boxShadow: `0 0 ${20 + intensity * 30}px #2aab6e`,
            duration: 0.3,
            yoyo: true,
            repeat: 1
        });
    }

    showDonationAnimation(message, amount, donorName) {
        this.showConfetti(3000);

        const donationMsg = document.createElement('div');
        donationMsg.className = 'message donation-message';
        donationMsg.innerHTML = `
            <div class="message-content" style="background: linear-gradient(135deg, #2aab6e, #1e8a58);">
                <div class="message-text">
                    🎁 <strong>${escapeHtml(donorName)}</strong> <strong style="font-size:16px;">${amount} ₺</strong> bağış yaptı!
                    ${message ? `<br><em>"${escapeHtml(message)}"</em>` : ''}
                </div>
                <div class="message-meta">${new Date().toLocaleTimeString('tr-TR')} ❤️</div>
            </div>
        `;

        const container = document.getElementById('messagesList');
        if (container) {
            container.appendChild(donationMsg);
            this.animateMessage(donationMsg);
            donationMsg.scrollIntoView({ behavior: 'smooth' });
            setTimeout(() => donationMsg.remove(), 8000);
        }
    }

    animateSidebar(sidebar, open) {
        if (!sidebar) return;
        if (open) {
            sidebar.classList.add('open');
            gsap.fromTo(sidebar, { x: -300 }, { x: 0, duration: 0.3, ease: 'power2.out' });
        } else {
            gsap.to(sidebar, { x: -300, duration: 0.3, ease: 'power2.in', onComplete: () => sidebar.classList.remove('open') });
        }
    }

    showLevelUp(level) {
        const div = document.createElement('div');
        div.className = 'level-up';
        div.innerHTML = `<i class="fas fa-arrow-up"></i> Seviye ${level}!`;
        div.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#2aab6e;padding:20px 40px;border-radius:60px;z-index:10001;font-weight:bold;font-size:24px;';
        document.body.appendChild(div);
        gsap.fromTo(div, { scale: 0 }, {
            scale: 1, duration: 0.3, ease: 'back.out', onComplete: () => {
                setTimeout(() => {
                    gsap.to(div, { scale: 0, opacity: 0, duration: 0.2, onComplete: () => div.remove() });
                }, 2000);
            }
        });
        this.showConfetti(2000);
    }

    showBadgeUnlock(badge) {
        const div = document.createElement('div');
        div.className = 'badge-unlock';
        div.innerHTML = `<div style="text-align:center;"><span style="font-size:48px;">${badge.icon}</span><br><strong>${badge.name}</strong><br><small>${badge.description}</small></div>`;
        div.style.cssText = 'position:fixed;bottom:100px;right:20px;background:#17212b;padding:16px 24px;border-radius:20px;z-index:10001;box-shadow:0 5px 20px rgba(0,0,0,0.3);border-left:4px solid #2aab6e;';
        document.body.appendChild(div);
        gsap.fromTo(div, { x: 100, opacity: 0 }, {
            x: 0, opacity: 1, duration: 0.3, onComplete: () => {
                setTimeout(() => {
                    gsap.to(div, { x: 100, opacity: 0, duration: 0.2, onComplete: () => div.remove() });
                }, 4000);
            }
        });
    }
}

const animationManager = new AnimationManager();