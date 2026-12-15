'use strict';
// webCIS local-time text export. Treat calendar dates separately from instants.
function parseRoster(source) {
  const lines = source.replace(/\r/g,'').split('\n');
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const datePattern = /(\d\d)([A-Z][a-z]{2})(\d\d)\s+\d{4}/g;
  const period = lines.find(l=>/Available Date\/Time/i.test(l)) || '';
  const bounds = Array.from(period.matchAll(datePattern), m=>Date.UTC(2000+Number(m[3]),months.indexOf(m[2]),+m[1]));
  const [start,end] = bounds, day = 86400000;
  const header = lines.findIndex(l=>l.includes('Duty(Role)') && l.includes('S-On'));
  const last = lines.findIndex(l=>l.includes('Global Preferences'));
  if(!start || !(end>start && end-start<=62*day) || header<0 || last<=header)
    throw Error('Choose the complete webCIS flight crew roster text export, including the bid period.');
  const service = lines[header].indexOf('Service'), on = lines[header].indexOf('S-On');
  const rows = [];
  let cursor = start;
  for(const line of lines.slice(header+1,last)){
    if(!line.trim() || /^-+/.test(line)) continue;
    const match = line.match(/^(\d\d)\s+([A-Za-z]{3})\s+/);
    if(!match) throw Error('Unrecognised duty row. Check the original text export.');
    while(cursor<end && (new Date(cursor).getUTCDate()!==+match[1] ||
      new Date(cursor).toUTCString().slice(0,3)!==match[2])) cursor+=day;
    if(cursor>=end) throw Error('Duty dates do not match this bid period.');
    const name = line.slice(8,service).trim(), flights=line.slice(service,on).trim();
    const times = line.slice(on).match(/^\s*([01]\d[0-5]\d|2[0-3][0-5]\d)\s+([01]\d[0-5]\d|2[0-3][0-5]\d)\s+(\d+:\d\d)/);
    const off = name==='PROBLEM';
    if((!name && !flights) || (flights && !times) || (off && (times || flights)))
      throw Error('Incomplete duty on '+match[1]+' '+match[2]+'. Check the export.');
    rows.push({date:cursor,name,off,flights:flights?flights.split('/'):[],on:times?.[1],out:times?.[2],duration:times?.[3],legs:[]});
  }
  if(!rows.length) throw Error('No duties found.');
  const trips = rows.filter(r=>r.flights.length);
  let index=0, legs=[], group=[];
  for(const line of lines.slice(last)){
    const sector=line.match(/^\s*(\d\d[A-Z][a-z]{2})\s+([A-Z]?)\s*(\d{1,5})\s+([A-Z]{3})\s+(\d{4})\s+([A-Z]{3})\s+(\d{4})\s+/);
    if(sector){
      const [,date,role,number,from,dep,to,arr]=sector;
      legs.push({date,role,number,from,dep,to,arr});
    }
    const rpt=line.match(/^\s*Rpt\s+(\d{4})\s+Rls\s+(\d{4})(?:\s+([A-Z]{3})\s+(\d+:\d\d))?/);
    if(rpt){
      const row=trips[index++];
      if(!row || row.on!==rpt[1] || row.out!==rpt[2] || legs.length!==row.flights.length ||
        legs.some((leg,i)=>Number(leg.number)!==Number(row.flights[i].replace(/^[A-Z]+/,''))))
        throw Error('Flight details do not match the duty summary. Check the complete export.');
      row.legs=legs; legs=[];
      row.port=rpt[3]; row.rest=rpt[4]; group.push(row);
    }
    if(/^\s*Reason:/.test(line)){
      const crew=line.match(/\bWITH\s+(.+?)(?:\s*\/\/|$)/i)?.[1].trim();
      for(const r of group){r.pattern=group[0].name.replace(/\(.*$/,'');r.crew=crew;}
      group=[];
    }
  }
  if(index!==trips.length || legs.length) throw Error('Missing pattern details. Include all pages of the local-time export.');
  return {start,end:end-day,rows,bid:source.match(/Bid Period\s+(\d+)/)?.[1],
    issued:source.match(/(\d\d[A-Z][a-z]{2}\d\d)\s+(\d{4})/)?.[0],
    duty:source.match(/Total Duty Hours \(Total TAFB\)\s*:\s*([\d:]+)/)?.[1],
    tafb:source.match(/Total Duty Hours \(Total TAFB\)\s*:\s*[\d:]+\s+\(([\d:]+)\)/)?.[1],
    credit:source.match(/Total Credit Hours\s*:\s*([\d:]+)/)?.[1]};
}
if(typeof module!=='undefined') module.exports=parseRoster;

// Roster dates represent calendar days. Compare clocks in the printed port's
// time zone, with device local time for ground duties or unknown ports.
const portZones = {
  Sydney:'SYD WSI CBR NTL BEO ABX DBO TMW WGA CFS BNK ARM LSY PQQ',
  Melbourne:'MEL AVV MQL', Hobart:'HBA LST BWT DPO',
  Brisbane:'BNE CNS TSV OOL MCY MKY ROK PPP HTI ISA GLT BDB WTB',
  Adelaide:'ADL PLO MGB', Darwin:'DRW ASP AYQ', Perth:'PER BME KTA PHE KGI LEA',
  'Pacific/Auckland':'AKL WLG CHC ZQN', 'Asia/Singapore':'SIN',
  'Asia/Shanghai':'PVG CAN SZX PEK', 'Asia/Hong_Kong':'HKG',
  'Asia/Tokyo':'NRT HND KIX', 'Asia/Makassar':'DPS', 'Pacific/Port_Moresby':'POM'
};
const rosterZones=new Map(Object.entries(portZones).flatMap(([zone,ports])=>
  ports.split(' ').map(port=>[port,zone.includes('/')?zone:'Australia/'+zone])));
const rosterClocks=new Map();
function rosterTiming(now=new Date()){
  const day=86400000;
  const deviceDate=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  const deviceWall=deviceDate+(now.getHours()*60+now.getMinutes())*60000;
  const clocks=new Map();
  function wall(port){
    const zone=rosterZones.get(port);
    if(!zone)return deviceWall;
    if(!clocks.has(zone)){
      if(!rosterClocks.has(zone))rosterClocks.set(zone,new Intl.DateTimeFormat('en-AU',{
        timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
      }));
      const parts=Object.fromEntries(rosterClocks.get(zone).formatToParts(now).map(x=>[x.type,+x.value]));
      clocks.set(zone,Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute));
    }
    return clocks.get(zone);
  }
  const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(-2));
  function inspect(row){
    const legs=row.legs||[];
    const finishPort=legs.at(-1)?.to;
    const signed=!!(row.on&&row.out);
    // Use elapsed duty time to distinguish midnight from a westbound time change.
    const duration=row.duration?.split(':').map(Number);
    const nights=!signed?0:duration?Math.max(0,Math.round((mins(row.on)+duration[0]*60+duration[1]-mins(row.out))/1440)):Number(row.out<row.on);
    const endDay=row.date+nights*day;
    const past=signed?wall(finishPort)>=endDay+mins(row.out)*60000:row.date<deviceDate;
    const today=row.date<=deviceDate&&deviceDate<=endDay;
    const sectors=legs.map(leg=>{
      const afterMidnight=leg.date!==new Date(row.date).toUTCString().slice(5,11).replace(' ','');
      const departure=row.date+Number(afterMidnight)*day+mins(leg.dep)*60000;
      const arrivalClock=departure+wall(leg.to)-wall(leg.from);
      let arrival=row.date+Number(afterMidnight)*day+mins(leg.arr)*60000;
      if(arrival<arrivalClock)arrival+=day;
      return {past:past||wall(leg.to)>=arrival,depNext:afterMidnight,arrNext:arrival>=row.date+day};
    });
    return {past,today,nights,sectors};
  }
  return {deviceDate,inspect};
}
if(typeof module!=='undefined')module.exports.rosterTiming=rosterTiming;
