import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import './install-help.css';

type Guidance = { title: string; steps: string[] };

export function installGuidance(userAgent: string, platform: string, touchPoints: number): Guidance {
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (platform === 'MacIntel' && touchPoints > 1);
  if (ios) return {
    title: 'Add Focal to your Home Screen',
    steps: ['Open this page in Safari (not an in-app browser).', 'Tap Share, then choose Add to Home Screen.', 'Tap Add. Focal will open from its new Home Screen icon.'],
  };
  if (/Android/i.test(userAgent)) return {
    title: 'Install Focal on Android',
    steps: ['Open this page in Chrome or another supported browser.', 'Open the browser menu and choose Install app or Add to Home screen.', 'Confirm the prompt to add Focal to your device.'],
  };
  if (/Safari/i.test(userAgent) && !/(Chrome|Chromium|CriOS|Edg|OPR)/i.test(userAgent)) return {
    title: 'Add Focal to your Dock',
    steps: ['In recent macOS Safari, open the File menu.', 'Choose Add to Dock and confirm.', 'If this option is unavailable, use a supported Chromium browser’s install menu.'],
  };
  if (/(Chrome|Chromium|Edg)/i.test(userAgent)) return {
    title: 'Install Focal in your browser',
    steps: ['Look for the install icon at the right side of the address bar.', 'Or open the browser menu and choose Install Focal Media.', 'Confirm the prompt to add the app.'],
  };
  return {
    title: 'Add Focal to your device',
    steps: ['Open this page in Safari on iPhone or iPad, or Chrome on Android.', 'Use the browser Share or menu action: Add to Home Screen or Install app.', 'Some embedded browsers do not support app installation.'],
  };
}

export default function InstallHelpButton({ className = 'install-help-trigger' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [guidance, setGuidance] = useState<Guidance>({ title: 'Install Focal Media', steps: [] });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (typeof navigator !== 'undefined') setGuidance(installGuidance(navigator.userAgent, navigator.platform, navigator.maxTouchPoints || 0));
  }, []);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); requestAnimationFrame(() => triggerRef.current?.focus()); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  return <>
    <button ref={triggerRef} type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>
      <Download size={14}/><span>How to install</span>
    </button>
    {open && <div className="install-help-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="install-help-dialog" role="dialog" aria-modal="true" aria-labelledby="install-help-title">
        <button ref={closeRef} type="button" className="install-help-close" aria-label="Close install instructions" onClick={() => { setOpen(false); requestAnimationFrame(() => triggerRef.current?.focus()); }}><X size={18}/></button>
        <div className="install-help-icon"><Download size={21}/></div>
        <p className="eyebrow">FOCAL MEDIA APP</p>
        <h2 id="install-help-title">{guidance.title}</h2>
        <ol>{guidance.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p className="install-help-note">Installation is offered by your browser. Open Focal over HTTPS in a supported browser.</p>
        <button type="button" className="primary full" onClick={() => { setOpen(false); requestAnimationFrame(() => triggerRef.current?.focus()); }}>Got it</button>
      </section>
    </div>}
  </>;
}
