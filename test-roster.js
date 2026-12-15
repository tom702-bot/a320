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
