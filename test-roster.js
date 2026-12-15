'use strict';
const assert=require('node:assert/strict');
const parse=require('./roster.js');
const sample=`SH Flight Crew Roster - Bid Period 1000
Date    Duty(Role)  Service                     S-On S-Of Duty  Credit Port Code
31 Thu  TEST(T)     T1234                       2300 0230  3:30
02 Sat  PROBLEM                                                             AS02
Global Preferences : None
Available Date/Time this (next) BP : 31Dec26 0000 (03Jan27 0000)
01Jan  1234  AAA  0010 BBB  0215  32X
   Rpt 2300 Rls 0230  BBB 12:00
Reason: STG2 LT WITH TEST CREW`;
const {rows}=parse(sample);
assert.equal(rows[0].legs[0].dep,'0010');
assert.equal(rows[0].port,'BBB');
assert.equal(rows[0].crew,'TEST CREW');
assert.equal(rows[1].date,Date.UTC(2027,0,2));
assert.equal(rows[1].off,true);
assert.throws(()=>parse(sample.replace('T1234','T1235')));
assert.throws(()=>parse(sample.split('Rpt')[0]));
assert.throws(()=>parse('invalid file'));
console.log('Roster rollover, sector matching, days off and invalid imports passed.');

const at=(stamp,row)=>parse.rosterTiming(new Date(stamp)).inspect(row);
const duty={date:Date.UTC(2026,11,16),on:'1820',out:'0235',duration:'8:15',legs:[
  {from:'MEL',to:'BNE',date:'16Dec',dep:'1850',arr:'2005'},
  {from:'BNE',to:'WSI',date:'16Dec',dep:'2335',arr:'0220'}
]};
const midway=at('2026-12-16T10:06:00Z',duty);
assert.deepEqual(midway.sectors.map(s=>s.past),[true,false]);
assert.equal(midway.sectors[1].arrNext,true);
assert.equal(at('2026-12-16T15:34:59Z',duty).past,false);
assert.equal(at('2026-12-16T15:35:00Z',duty).past,true);
const west={date:duty.date,on:'2200',out:'2130',duration:'1:30',legs:[{from:'MEL',to:'PER',date:'16Dec',dep:'2210',arr:'2110'}]};
assert.equal(at('2026-12-16T13:20Z',west).nights,0);
assert.equal(at('2026-12-16T13:20Z',west).past,false);
assert.equal(at('2026-12-16T13:30Z',west).past,true);
const local=new Date(2026,11,15,16,0);
const calendar=parse.rosterTiming(local);
assert.equal(calendar.inspect({off:true,date:Date.UTC(2026,11,14)}).past,true);
assert.equal(calendar.inspect({off:true,date:Date.UTC(2026,11,15)}).today,true);
assert.equal(calendar.inspect({off:true,date:Date.UTC(2026,11,15)}).past,false);
assert.equal(calendar.inspect({off:true,date:Date.UTC(2026,11,16)}).today,false);
assert.equal(calendar.inspect({date:Date.UTC(2026,11,15),on:'0900',out:'1600'}).past,true);
console.log('Date-aware roster: local days, sectors, time zones, overnight and sign-off boundaries passed.');
