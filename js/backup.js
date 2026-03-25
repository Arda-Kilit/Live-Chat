// ========================================
// BACKUP & RESTORE - SuperChat
// ========================================

/**
 * Export all user data
 */
async function exportAllData() {
    showToast('Veriler dışa aktarılıyor...', 'info', 2000);

    try {
        const data = await storage.exportAllData();
        const dataStr = JSON.stringify(data, null, 2);
        const filename = `superchat_backup_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;

        downloadFile(dataStr, filename, 'application/json');
        showToast('Veriler başarıyla dışa aktarıldı', 'success');
    } catch (error) {
        console.error('Export error:', error);
        showToast('Dışa aktarma başarısız', 'error');
    }
}

/**
 * Import data from backup file
 */
function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        showToast('Veriler içe aktarılıyor...', 'info', 2000);

        try {
            const text = await file.text();
            const data = JSON.parse(text);

            if (!data.version || !data.users || !data.chats) {
                throw new Error('Geçersiz yedek dosyası');
            }

            const confirmed = confirm(
                'Bu işlem mevcut tüm verilerinizi silecektir. Devam etmek istediğinize emin misiniz?'
            );

            if (!confirmed) return;

            const success = await storage.importData(data);

            if (success) {
                showToast('Veriler başarıyla içe aktarıldı. Sayfa yenileniyor...', 'success');
                setTimeout(() => {
                    window.location.reload();
                }, 2000);
            } else {
                showToast('İçe aktarma başarısız', 'error');
            }
        } catch (error) {
            console.error('Import error:', error);
            showToast('Geçersiz yedek dosyası', 'error');
        }
    };

    input.click();
}

/**
 * Auto backup on important actions
 */
function scheduleAutoBackup() {
    // Auto backup every hour
    setInterval(() => {
        const lastBackup = localStorage.getItem('last_auto_backup');
        const now = Date.now();

        if (!lastBackup || (now - parseInt(lastBackup)) > 3600000) {
            autoBackup();
        }
    }, 3600000);
}

/**
 * Perform auto backup silently
 */
async function autoBackup() {
    try {
        const data = await storage.exportAllData();
        const backupKey = `auto_backup_${new Date().toISOString().slice(0, 10)}`;
        localStorage.setItem(backupKey, JSON.stringify(data));
        localStorage.setItem('last_auto_backup', Date.now().toString());

        // Keep only last 7 days of auto backups
        const keys = Object.keys(localStorage).filter(k => k.startsWith('auto_backup_'));
        if (keys.length > 7) {
            keys.sort().reverse().slice(7).forEach(key => {
                localStorage.removeItem(key);
            });
        }

        console.log('Auto backup completed');
    } catch (error) {
        console.error('Auto backup failed:', error);
    }
}