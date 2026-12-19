import { appPath } from './base-path.js';
import LearningRhythm from './learning-rhythm.jsx';
import React, { useEffect, useState } from 'react';
import { initializeAccount, accountSnapshot, subscribe, flush, canImport, importLegacy, forgetLocalProgress, exportLocalProgress, resolveConflict } from './account-progress.js';
import './account.css';
import {ThemeControl} from './theme.js';

export function AccountGate({ children }) {
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const [migration, setMigration] = useState(false);
  const [providers, setProviders] = useState({ google: false, apple: false });
  async function start() {
    setPhase('loading');setError('');
    try {
      if (await initializeAccount()) {
        if (canImport()) setMigration(true);
        setPhase('ready');
      } else {
        const response = await fetch(appPath('/auth/providers'), { credentials: 'same-origin', cache: 'no-store' });
        if (!response.ok) throw Error('Could not load sign-in options. Please retry.');
        setProviders(await response.json());setPhase('signed-out');
        if (new URLSearchParams(location.search).has('auth_error')) setError('Sign-in did not finish. Please try again.');
      }
    } catch (e) { setError(e.message);setPhase('error'); }
  }
  useEffect(() => { start();
    navigator.serviceWorker?.register(appPath('/sw.js'),{scope:appPath('/')}).catch(()=>{});
  }, []);
  if (phase !== 'ready') return <main className="account-gate"><ThemeControl/>
    <span className="account-logo">{'</>'}</span><p className="account-eyebrow">FULLSTACK / LEARN</p>
    <h1>{phase === 'loading' ? 'Getting your learning path…' : 'Your progress, wherever you learn.'}</h1>
    <p>{phase === 'loading' ? 'Opening your account securely.' : 'Sign in with Google or Apple to save your lessons, code, XP and practice sessions. No extra password to remember.'}</p>
    {error && <p role="alert">{error}</p>}
    {phase === 'signed-out' ? <div className="account-providers">
      {['google', 'apple'].map(provider => providers[provider] ? <a key={provider} className={'account-primary ' + provider} href={appPath('/auth/' + provider)} target="_top">Continue with {provider === 'google' ? 'Google' : 'Apple'} <span>→</span></a> : <button key={provider} disabled>Continue with {provider === 'google' ? 'Google' : 'Apple'} <small>Not configured</small></button>)}
      {(!providers.google || !providers.apple) && <small>The administrator must configure each sign-in provider before it can be used.</small>}
    </div> : phase === 'error' ? <button className="account-primary" onClick={start}>Try again</button> : <span className="account-loading" />}
    <small>Sign in on a trusted device to use offline learning. Progress saves to your account and a local copy on this browser; signing out after sync removes the local copy.</small>
  </main>;
  if (migration) return <main className="account-gate"><ThemeControl/><span className="account-logo">✓</span><h1>Bring your earlier progress?</h1><p>This browser has progress from before account saving was added. Import it only if it belongs to you. Existing account progress will be kept.</p>{error && <p role="alert">{error}</p>}<button className="account-primary" onClick={async () => { await importLegacy();if (accountSnapshot().status === 'error') setError(accountSnapshot().failure);else setMigration(false); }}>Import my browser progress</button><button onClick={() => setMigration(false)}>Continue without importing</button><small>Browser progress stays available if you skip.</small></main>;
  return <><AccountBar /><LearningRhythm />{children}</>;
}
function AccountBar() {
  const [, render] = useState(0);
  const [error, setError] = useState('');
  const [shellReady,setShellReady]=useState(false);
  useEffect(()=>{
   if(!navigator.serviceWorker||!window.caches)return;
   let active=true;
   async function check(){try{const scope=new URL(appPath('/'),location.origin).href;const keys=await caches.keys();for(const key of keys.filter(k=>k.startsWith('fullstack-learn-shell:'+scope+':'))){const cache=await caches.open(key);if((await Promise.all(['','app.js','app.css','runner.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'].map(p=>cache.match(new URL(p,scope).href)))).every(Boolean)){if(active)setShellReady(true);return;}}}catch{}}
   navigator.serviceWorker.ready.then(check).catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',check);check();
   return()=>{active=false;navigator.serviceWorker.removeEventListener('controllerchange',check);};
  },[]);
  useEffect(() => subscribe(() => render(x => x + 1)), []);
  const { user, status, failure, conflict, localAvailable } = accountSnapshot();
  const pending = status === 'saving' || status === 'error' || status === 'offline';
  async function logout() {
    try { const reg=await navigator.serviceWorker?.getRegistration(appPath('/'));const sub=await reg?.pushManager?.getSubscription();if(sub){const removed=await fetch(appPath('/api/reminders/subscribe'),{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});if(!removed.ok)throw Error();await sub.unsubscribe();}
      const response = await fetch(appPath('/auth/logout'), { method: 'POST', credentials: 'same-origin' });if (!response.ok) throw Error();forgetLocalProgress();location.assign(appPath('/')); }
    catch { setError('Sign-out failed. Please retry.'); }
  }
  return <div className={'account-bar ' + (status === 'error' ? 'account-error' : '')}>
    <div><strong>{user?.name}</strong><span role="status" aria-live="polite">{error || (status === 'saving' ? 'Saving progress…' : status === 'error' || status === 'offline' ? failure : '✓ All progress saved to your account')}</span></div>
    <div><ThemeControl/>{(status === 'offline'||status === 'error') && (conflict ? <><button onClick={exportLocalProgress}>Export local copy</button><button onClick={()=>{if(window.confirm('Use server progress? Your unsynced local changes will be replaced. Export a copy first.'))resolveConflict('remote');}}>Use server copy</button><button onClick={()=>{if(window.confirm('Use local progress? This may replace newer progress on the server. Export your copy first.'))resolveConflict('local');}}>Use local copy</button></> : <button onClick={flush}>Retry save</button>)}{localAvailable&&<span title="Progress is stored on this device for offline use. Sign out after syncing to remove the local copy. Use only on a trusted device.">{shellReady?'Offline ready':'Offline progress saved'}</span>}{pending ? <span>Sync before signing out</span> : <button onClick={logout}>Sign out</button>}</div>
  </div>;
}
