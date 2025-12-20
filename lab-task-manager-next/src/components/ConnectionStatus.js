'use client';

import { useEffect, useState } from 'react';
import { isSupabaseConfigured } from '@/utils/supabaseClient';

export default function ConnectionStatus() {
    const [isConnected, setIsConnected] = useState(false);
    const [isChecking, setIsChecking] = useState(true);

    useEffect(() => {
        const checkConnection = () => {
            const configured = isSupabaseConfigured();
            setIsConnected(configured);
            setIsChecking(false);
        };

        checkConnection();
    }, []);

    if (isChecking) {
        return null; // Don't show anything while checking
    }

    return (
        <div style={{
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            padding: '10px 16px',
            borderRadius: '8px',
            backgroundColor: isConnected ? '#10b981' : '#f59e0b',
            color: 'white',
            fontSize: '14px',
            fontWeight: '500',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            zIndex: 1000,
            transition: 'all 0.3s ease'
        }}>
            <div style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: 'white',
                animation: isConnected ? 'pulse 2s infinite' : 'none'
            }} />
            <span>
                {isConnected ? 'Syncing across devices' : 'Local storage only'}
            </span>
            <style jsx>{`
                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }
            `}</style>
        </div>
    );
}
