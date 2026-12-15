'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const data=require('./flight-study-data.js'),drills=require('./data/drills.json');
const lessons=require('./continuous-flight.js'),quiz=require('./fam-quiz-data.js');
const manuals=require('./data/manuals.json');
const core=require('./line-quiz-core.js'),limitations=require('./data/questions.json');
const line=core.bank(limitations,require('./data/line-quiz.json'));
const trainer=fs.readFileSync(__dirname+'/trainer.js','utf8');
const context={lineBank:line,FAMQuizData:quiz,saved:{questions:{},lineQuiz:{questions:{}},fullFlight:{quiz:{marks:{}}}}};
vm.createContext(context);
vm.runInContext(trainer.slice(trainer.indexOf('function reviewBank()'),trainer.indexOf('function logRun(')),context);
const question=limitations[0].id, state=context.saved;
state.questions[question]={weak:true};state.lineQuiz.questions[question]={weak:true};
assert.equal(context.queue().length,1);
context.track(question,true);
assert.equal(context.queue().length,0);
assert(state.questions[question].weak&&state.lineQuiz.questions[question].weak);
state.fullFlight.quiz.marks[quiz.questions[0].id]={lastCorrect:false};
assert.equal(context.queue()[0].id,quiz.questions[0].id);
for(const q of quiz.questions){
 const phase=data.phases.find(p=>p.id===q.phase);
 assert(lessons.lessons(phase).some(s=>s.id===q.lesson),q.id+' lesson');
}
const mapping=trainer.slice(trainer.indexOf('const phaseDrills='),trainer.indexOf('function phasePractice('));
vm.runInContext(mapping+'this.phases=phaseDrills;',context);
assert.deepEqual(Array.from(Object.values(context.phases).flat()).sort(),drills.map(x=>x.id).sort());
for(const phase of ['taxi','before-takeoff','go-around']){
 const d=drills.find(x=>x.id===context.phases[phase][0]);
 const source=data.phases.find(p=>p.id===phase).steps.flatMap(s=>s.study.blocks||[]);
 let index=-1;
 for(const step of d.steps){
   index=source.findIndex((b,i)=>i>index&&b.kind==='action'&&b.label===step.label&&b.page===step.page&&b.role===step.role&&b.target===step.target);
   assert(index>=0,d.id+' · '+step.label);
 }
}
const memory=manuals.FCOM.outline.filter(x=>x.page>2578&&x.page<3618&&x.title.startsWith('[MEM]'));
assert.equal(new Set(memory.map(x=>x.title)).size,10);
assert.equal(memory.length,12);
const gaps=require('./data/discussions.json').items.filter(t=>t.aircraft==='A321P2F'&&!line.some(q=>q.topics.includes(t.id)));
assert.deepEqual(gaps.map(t=>t.id),['working-at-heights']);
console.log('Study desk: deduplicated review, independent scores, SOP links, flow roles/order, memory references and remaining discussion topic passed.');
