import {Worker} from 'node:worker_threads';
import assert from 'node:assert/strict';
import {LESSONS,UNITS} from '../src/lessons.js';
import {newLearningState,newDraft,finishLesson,dueReviews,today} from '../src/learning-state.js';
const worker=new Worker(new URL('./worker-host.mjs',import.meta.url));
function check(lesson,code){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{worker.terminate();reject(Error('Timeout '+lesson.id));},8000);const onError=e=>{clearTimeout(timer);reject(e);};worker.once('error',onError);worker.once('message',result=>{clearTimeout(timer);worker.off('error',onError);resolve(result);});worker.postMessage({type:'learn',lessonId:lesson.id,code});});}
assert.equal(UNITS.length,36);assert.equal(LESSONS.length,138);assert.equal(new Set(LESSONS.map(l=>l.id)).size,LESSONS.length);
assert.equal(new Set(UNITS.map(u=>u.id)).size,UNITS.length);for(const u of UNITS){assert(LESSONS.some(l=>l.unit===u.id),u.id);if(u.track){assert(u.project&&u.criteria.length>=3&&u.reference.startsWith("https://"));}}
for(const l of LESSONS)assert(UNITS.some(u=>u.id===l.unit),l.id);
let valid=0,rejected=0;
for(const lesson of LESSONS){assert.equal(lesson.code.starter.split('___').length,2,lesson.id+' must have exactly one blank');assert(lesson.code.choices.includes(lesson.code.answer));for(const kind of ['quiz','recall']){assert(lesson[kind].options.length===3);assert(lesson[kind].options[lesson[kind].answer]);assert(lesson[kind].why.length>15);}
 const good=await check(lesson,lesson.code.starter.replace('___',lesson.code.answer));assert.equal(good.type,'learn-result',lesson.id);assert.equal(good.passed,true,lesson.id+': '+good.error);valid++;
 const mistakes=lesson.code.choices.filter(v=>v!==lesson.code.answer);for(const wrong of (lesson.advanced?mistakes:mistakes.slice(0,1))){const bad=await check(lesson,lesson.code.starter.replace('___',wrong));assert.equal(bad.passed,false,lesson.id+' wrongly accepted '+wrong);rejected++;}
 console.log(lesson.id+': correct code passed; common mistake rejected');
}
const blank=await check(LESSONS[0],LESSONS[0].code.starter);assert.equal(blank.passed,false);assert(blank.error.includes('blank'));
const now=new Date('2026-10-22T18:00:00Z').getTime(),day=today(now);let s=newLearningState();s.activeLesson='names';s.drafts.names=newDraft(LESSONS[0]);assert.equal(finishLesson(s,'names',now),s,'Incomplete lesson must not award XP');s.drafts.names={...s.drafts.names,quizPassed:true,codePassed:true,recallPassed:true,wrongAttempts:1};s=finishLesson(s,'names',now);assert.equal(s.xp,20);assert.equal(s.days[day].length,1);assert.equal(dueReviews(s,now).length,1);assert.equal(finishLesson(s,'names',now).xp,20,'Duplicate finish must not award again');s.drafts.names={...newDraft(LESSONS[0]),quizPassed:true,codePassed:true,recallPassed:true};s=finishLesson(s,'names',now);assert.equal(s.xp,20,'Same-day repetition should not farm XP');assert.equal(s.completed.names.needsReview,false);assert.equal(dueReviews(s,now).length,0);s.drafts.names={...newDraft(LESSONS[0]),quizPassed:true,codePassed:true,recallPassed:true};s=finishLesson(s,'names',now+86400000);assert.equal(s.xp,25);assert.equal(s.days[today(now+86400000)].length,1);assert.equal(dueReviews(s,now+10*86400000).length,1);
await worker.terminate();
console.log(`Learning runner: ${valid}/${LESSONS.length} worked answers passed, ${rejected} wrong answers rejected. Progress, XP, daily uniqueness and spaced-review checks passed.`);
