'use client';

import { StorageService } from '@/utils/storage';

export default function Footer() {
    const handleReset = async () => {
        if (confirm('Are you sure you want to reset history? This will keep only the 3 most recent entries.')) {
            await StorageService.resetHistory(3);
            alert('History reset!');
            window.location.reload();
        }
    };

    return (
        <footer className="app-footer">
            <div className="footer-content">
                <button className="btn-reset" onClick={handleReset}>
                    Reset Data
                </button>
            </div>
        </footer>
    );
}
