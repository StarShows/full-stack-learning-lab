import { appPath } from './base-path.js';
const KEYS={learning:'alex-fullstack-learn-v1',assessment:'alex-fullstack-lab-v1',engagement:'alex-fullstack-rhythm-v1'};
const CACHE='alex-fullstack-offline-v1:',ACTIVE=CACHE+'active';
let user=null,status='loading',failure='',conflict=false,timer,running=false,localAvailable=false,confirmed=false;
const docs={},listeners=new Set();
const emit=()=>listeners.forEach(fn=>fn());
const idKey=id=>CACHE+encodeURIComponent(id);
const isOffline=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
export const accountSnapshot=()=>({user,status,failure,conflict,localAvailable});
export function loadProgress(scope){return docs[scope]?.state||null;}
function readLocal(id){try{const v=JSON.parse(localStorage.getItem(idKey(id)));if(v?.version!==1||v.user?.id!==id)return null;for(const s of Object.keys(KEYS)){const d=v.docs?.[s];if(!d||!Number.isSafeInteger(d.revision)||d.revision<0||typeof d.dirty!=='boolean')return null;}return v;}catch{return null;}}
function activeLocal(){try{const id=localStorage.getItem(ACTIVE);return id?readLocal(id):null;}catch{return null;}}
function persist(){if(!user)return false;try{
 const value={version:1,user:{id:user.id,name:user.name||'Learner'},docs:Object.fromEntries(Object.keys(KEYS).map(s=>[s,docs[s]]))};
 localStorage.setItem(idKey(user.id),JSON.stringify(value));localStorage.setItem(ACTIVE,user.id);localAvailable=true;return true;
 }catch{localAvailable=false;return false;}}
function restore(v){user=v.user;for(const s of Object.keys(KEYS))docs[s]=v.docs[s];localAvailable=true;confirmed=false;persist();status='offline';failure='Offline. Progress is saved on this device; it will sync when you reconnect.';emit();}
export function forgetLocalProgress(){if(user){try{localStorage.removeItem(idKey(user.id));if(localStorage.getItem(ACTIVE)===user.id)localStorage.removeItem(ACTIVE);}catch{}localAvailable=false;user=null;for(const key of Object.keys(docs))delete docs[key];}}
function clearActive(){try{localStorage.removeItem(ACTIVE);}catch{}}
function queued(){return Object.values(docs).some(d=>d.dirty);}
function offlineStatus(){status='offline';failure=localAvailable?'Offline. Progress is saved on this device; it will sync when you reconnect.':'Offline storage is unavailable. Keep this tab open and retry when online.';emit();}
export function saveProgress(scope,state){const doc=docs[scope];if(!doc||equal(state,doc.state))return;doc.state=state;doc.dirty=true;persist();if(conflict){emit();return;}if(isOffline()||!confirmed){offlineStatus();return;}status='saving';emit();clearTimeout(timer);timer=setTimeout(flush,650);}
async function request(path,options){let r;const scoped=path.startsWith('/api/progress/')&&user?.id;try{r=await fetch(appPath(path),{credentials:'same-origin',cache:'no-store',...options,...(scoped?{headers:{...options?.headers,'X-Expected-Account':user.id}}:{})});}catch(e){e.network=true;throw e;}let body;try{body=await r.json();}catch{body={};}if(!r.ok){const e=Error(body.error||'Could not reach your account.');e.status=r.status;throw e;}return body;}
async function requireIdentity(){const response=await request('/api/session');if(response.user?.id!==user?.id){const e=Error('The signed-in account changed. Sign back in to the original account before syncing.');e.identity=true;throw e;}confirmed=true;}
export async function initializeAccount(){
 let session;
 try{session=await request('/api/session');}catch(e){
  if(e.status===401){clearActive();status='signed-out';emit();return false;}
  const local=activeLocal();if((e.network||isOffline())&&local){restore(local);return true;}throw e;
 }
 if(!session.user?.id)throw Error('Invalid session. Please sign in again.');
 user=session.user;confirmed=true;
 clearActive();
 const cached=readLocal(user.id);
 let rows;
 try{rows=await Promise.all(Object.keys(KEYS).map(async scope=>[scope,await request('/api/progress/'+scope)]));}
 catch(e){if(cached&&(e.network||isOffline())){restore(cached);return true;}throw e;}
 for(const [scope,row] of rows){const local=cached?.docs[scope];docs[scope]=local?.dirty?local:{state:row.state,revision:row.revision,dirty:false};}
 status='saved';failure='';conflict=false;persist();emit();
 if(queued()){status='saving';emit();setTimeout(flush,0);}
 return true;
}
export function legacyProgress(){const result={};for(const [scope,key]of Object.entries(KEYS)){try{const value=JSON.parse(localStorage.getItem(key));if(value?.version===1)result[scope]=value;}catch{}}return result;}
export function importLegacy(){const old=legacyProgress();for(const scope of Object.keys(KEYS)){if(!docs[scope].state&&old[scope])saveProgress(scope,old[scope]);}return flush();}
export const canImport=()=>Object.entries(legacyProgress()).some(([scope])=>!docs[scope]?.state);
export async function flush(){
 clearTimeout(timer);if(running||!user||conflict)return;
 if(isOffline()){confirmed=false;offlineStatus();return;}
 running=true;failure='';
 try{
  // Verify the session on every new sync, and bind each write to the expected ID.
  await requireIdentity();
  for(const scope of Object.keys(KEYS)){
   const doc=docs[scope];while(doc.dirty){
    status='saving';emit();const state=doc.state,revision=doc.revision;
    let result;try{result=await request('/api/progress/'+scope,{method:'PUT',headers:{'Content-Type':'application/json','X-Expected-Account':user.id},body:JSON.stringify({revision,state})});}
    catch(e){if(e.status===409){const remote=await request('/api/progress/'+scope);if(equal(remote.state,state))result=remote;else{conflict=true;throw Error('Progress changed on another device. Your local copy is retained. Export it before choosing how to resolve the conflict.');}}else throw e;}
    doc.revision=result.revision;doc.dirty=doc.state!==state;persist();
   }
  }
  status='saved';failure='';persist();
 }catch(e){confirmed=false;if(e.network||isOffline()){persist();offlineStatus();}else{status='error';failure=e.message;persist();}}
 finally{running=false;emit();}
}
export function exportLocalProgress(){if(!user)return;const blob=new Blob([JSON.stringify({version:1,account:user.id,progress:Object.fromEntries(Object.keys(KEYS).map(s=>[s,docs[s]?.state]))},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='fullstack-learn-local-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function resolveConflict(choice){
 if(!conflict||!['remote','local'].includes(choice)||running)return;
 running=true;try{await requireIdentity();const rows=await Promise.all(Object.keys(KEYS).map(async s=>[s,await request('/api/progress/'+s)]));for(const [s,row]of rows){const doc=docs[s];if(choice==='remote'||!doc.dirty)docs[s]={state:row.state,revision:row.revision,dirty:false};else doc.revision=row.revision;}conflict=false;persist();status='saved';failure='';emit();}
 catch(e){status='error';failure=e.message;emit();return;}finally{running=false;}
 if(choice==='local'){await flush();if(status!=='saved')return;}
 location.reload();
}
if(typeof window!=='undefined'){
 window.addEventListener('online',()=>flush());
 window.addEventListener('offline',()=>{confirmed=false;if(user){persist();offlineStatus();}});
 window.addEventListener('pagehide',()=>{if(user)persist();if(queued())flush();});
 window.addEventListener('beforeunload',e=>{if(queued()&&!localAvailable){e.preventDefault();e.returnValue='';}});
 // Online events are not proof of server reachability. Poll only unsynced/offline state.
 setInterval(()=>{if(user&&!conflict&&(queued()||status==='offline')&&!isOffline())flush();},15000);
}
