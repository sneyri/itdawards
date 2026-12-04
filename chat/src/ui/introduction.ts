import { useCallback, useEffect, useState } from 'react';

const introductionKey = 'itd.winter.introduction.1';

export function useIntroduction() {
    const [active, setActive] = useState(() => {
        try {
            if (localStorage.getItem(introductionKey)) return false;
            // Returning readers can resume an existing edition immediately.
            return !Object.keys(localStorage).some((key) => key.startsWith('itd.winter.progress.'));
        } catch {
            return true;
        }
    });
    const finish = useCallback(() => {
        setActive(false);
        try {
            localStorage.setItem(introductionKey, 'seen');
        } catch {
            /* Session-only play. */
        }
    }, []);
    useEffect(() => {
        if (!active) return;
        const timer = window.setTimeout(
            finish,
            matchMedia('(prefers-reduced-motion: reduce)').matches ? 2200 : 7400,
        );
        return () => clearTimeout(timer);
    }, [active, finish]);
    return [active, finish] as const;
}
