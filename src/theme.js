import React,{useEffect,useState} from 'react';
const KEY='alex-fullstack-theme';
const modes=['system','light','dark'];
function read(){try{const value=localStorage.getItem(KEY);return modes.includes(value)?value:'system';}catch{return 'system';}}
function apply(mode){const dark=mode==='dark'||(mode==='system'&&window.matchMedia?.('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.style.colorScheme=dark?'dark':'light';document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#141d20':'#355e43');}
if(typeof document!=='undefined')apply(read());
export function ThemeControl(){
 const [mode,setMode]=useState(read);
 useEffect(()=>{apply(mode);try{localStorage.setItem(KEY,mode);}catch{}const mq=window.matchMedia?.('(prefers-color-scheme: dark)');const update=()=>apply(mode);mq?.addEventListener?.('change',update);return()=>mq?.removeEventListener?.('change',update);},[mode]);
 return React.createElement('label',{className:'theme-control'},React.createElement('span',null,'Theme'),React.createElement('select',{'aria-label':'Color theme',value:mode,onChange:e=>setMode(e.target.value)},...modes.map(m=>React.createElement('option',{key:m,value:m},m==='system'?'System':m==='light'?'Light':'Dark'))));
}
