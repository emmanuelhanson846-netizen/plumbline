'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { LottieLogo } from '@/components/ui/lottie-logo';
import drop from '@/components/ui/lottie/plumb-drop.json';

const KEY = 'pl-opened';

/**
 * "Open app" moment from the app's Flow 1: the plumb bob drops, settles and becomes the logo,
 * then the sign-in screen shows. Once per browser session; a click skips it. CSS (.pl-open in
 * globals.css) only shows it when motion is welcome, and the inline script on the sign-in page
 * hides it before paint if it already played this session.
 */
export function OpenSplash() {
  const [stage, setStage] = useState<'play' | 'fade' | 'gone'>('play');
  const ended = useRef(false);

  const finish = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* private mode: it just plays again next time */
    }
    document.documentElement.classList.add(KEY);
    setStage('fade');
    setTimeout(() => setStage('gone'), 300);
  }, []);

  useLayoutEffect(() => {
    const html = document.documentElement;
    let seen = html.classList.contains(KEY);
    try {
      seen ||= sessionStorage.getItem(KEY) === '1';
    } catch {
      /* ignore */
    }
    if (seen || !html.classList.contains('motion')) {
      ended.current = true;
      setStage('gone');
      return;
    }
    const t = setTimeout(finish, 4500); // moves on even if the animation never reports that it ended
    return () => clearTimeout(t);
  }, [finish]);

  if (stage === 'gone') return null;
  return (
    <div
      aria-hidden="true"
      onClick={finish}
      className="pl-open fixed inset-0 z-[60] cursor-pointer bg-[#142B3B] transition-opacity duration-300"
      style={{ opacity: stage === 'fade' ? 0 : 1 }}
    >
      <LottieLogo data={drop} onComplete={() => setTimeout(finish, 350)} />
    </div>
  );
}

/** Runs before paint on a full page load, so a splash that already played never flashes. */
export const OPEN_SPLASH_SCRIPT = `try{if(sessionStorage.getItem('${KEY}')==='1')document.documentElement.classList.add('${KEY}')}catch(e){}`;
