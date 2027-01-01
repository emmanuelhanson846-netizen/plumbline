'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

/**
 * Light/dark theme toggle. The theme is applied before first paint by the inline
 * script in app/layout.tsx; this button flips the `dark` class on <html> and
 * remembers the choice in localStorage ('plumbline-theme'). With no saved choice
 * the app follows the operating-system preference.
 */
export function useTheme() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains('dark');
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('plumbline-theme', next ? 'dark' : 'light');
    } catch {
      /* private mode / storage disabled — the toggle still works for this visit */
    }
  }

  return { dark, mounted, toggle };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { dark, mounted, toggle } = useTheme();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      title={dark ? 'Light mode' : 'Dark mode'}
      className={
        className ??
        'inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-ivory hover:text-navy'
      }
    >
      {/* Before mount, render the moon on both server and client to avoid a hydration mismatch. */}
      {mounted && dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
