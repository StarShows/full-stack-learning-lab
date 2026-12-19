import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('service worker uses a release-specific public shell cache and excludes account routes',async()=>{
 const handlers={},scope='https://example.test/learn/',store=new Map(),waits=[];
 const responseFor=url=>({url});
 const caches={async open(key){if(!store.has(key))store.set(key,new Map());const m=store.get(key);return{async addAll(requests){for(const r of requests){assert.equal(r.credentials,'omit');m.set(r.url,responseFor(r.url));}},async match(key){return m.get(key);}};},async keys(){return [...store.keys()];},async delete(k){return store.delete(k);}};
 const self={registration:{scope},clients:{claim:async()=>{}},addEventListener:(name,fn)=>handlers[name]=fn};
 const code=readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8');assert(!code.includes('__OFFLINE_VERSION__'));
 vm.runInNewContext(code,{self,caches,URL,Request,fetch:async()=>{throw Error('Network offline');}});
 handlers.install({waitUntil:p=>waits.push(p)});await Promise.all(waits.splice(0));
 const key=(await caches.keys())[0];assert.match(key,/fullstack-learn-shell:.*:[a-f0-9]{20}$/);
 assert.equal(store.get(key).size,8);
 handlers.activate({waitUntil:p=>waits.push(p)});await Promise.all(waits.splice(0));
 function request(path,method='GET',mode='cors'){let answer;handlers.fetch({request:{url:new URL(path,scope).href,method,mode},respondWith:p=>answer=p});return answer;}
 const shell=await request('?auth_error=1','GET','navigate');assert.equal(shell.url,scope);
 assert.equal((await request('runner.js')).url,scope+'runner.js');
 for(const path of ['api/session','api/progress/learning','auth/google','../','app.js?private=1'])assert.equal(request(path),undefined,path);
 assert.equal(request('app.js','POST'),undefined);
});
