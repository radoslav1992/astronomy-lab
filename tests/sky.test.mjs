import test from 'node:test';import assert from 'node:assert/strict';
import {unpack,gmst,siderealTime,longitudeFromClock,horizontal,project,sunAltitude,milkyWay,grain,dot,clock,latitudeLabel,caption} from '../src/lib/sky.mjs';
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`${a} is not within ${tol} of ${b}`);
const sky=unpack(),star=name=>sky.names.find(n=>n.name===name).star;
// Clock time at a longitude, as a Date: 9 pm local mean time at 75° W is 2 am UTC the next day.
const local=(year,month,day,hour,longitude)=>new Date(Date.UTC(year,month-1,day,hour-longitude/15));
const look=(name,date,longitude,latitude)=>horizontal(star(name)[0],star(name)[1],siderealTime(date,longitude),latitude);

test('Sidereal time matches the Astronomical Almanac',()=>{near(gmst(new Date('2000-01-01T12:00:00Z')),280.4606,.001);near(gmst(new Date('1987-04-10T00:00:00Z')),197.6932,.001);});
test('Polaris stands due north at an altitude equal to the latitude, at any hour',()=>{for(const latitude of [10,40,52,70])for(let hour=0;hour<24;hour+=3){const p=look('Polaris',local(2027,3,5,hour,-75),-75,latitude);near(p.altitude,latitude,.8);near(Math.min(p.azimuth,360-p.azimuth)*Math.cos(latitude*Math.PI/180),0,.8);}});
test('Orion is up on January evenings and not on July evenings',()=>{for(const name of ['Betelgeuse','Rigel'])for(const latitude of [0,40,52]){assert.ok(look(name,local(2027,1,15,21,-75),-75,latitude).altitude>25);assert.ok(look(name,local(2027,7,15,21,-75),-75,latitude).altitude<0);}});
test('A star on the meridian is due south at 90° minus latitude plus declination',()=>{const [ra,dec]=star('Sirius'),p=horizontal(ra,dec,ra,40);near(p.altitude,90-40+dec,1e-9);near(p.azimuth,180,1e-9);const rising=horizontal(ra,dec,ra-60,40),setting=horizontal(ra,dec,ra+60,40);assert.ok(rising.azimuth<180&&setting.azimuth>180);});
test('The projection looks up: zenith in the middle, north at the top, east on the left',()=>{const z=project(90,0);near(Math.hypot(z.x,z.y),0,1e-12);const n=project(0,0),e=project(0,90),s=project(0,180),w=project(0,270);near(n.y,-1,1e-12);near(e.x,-1,1e-12);near(s.y,1,1e-12);near(w.x,1,1e-12);assert.ok(Math.hypot(...Object.values(project(-10,45)))>1);});
test('The catalogue holds the naked-eye stars, bright to faint, inside the sky',()=>{assert.equal(sky.stars.length,2061);assert.ok(sky.stars.every(([ra,dec,m])=>ra>=0&&ra<=360&&dec>=-90&&dec<=90&&m<=5.25));for(let i=1;i<sky.stars.length;i++)assert.ok(sky.stars[i][2]>=sky.stars[i-1][2]);
 for(const [name,ra,dec,m] of [['Sirius',101.29,-16.72,-1.4],['Vega',279.23,38.78,0],['Betelgeuse',88.79,7.41,.5],['Polaris',37.95,89.26,2]]){const s=star(name);near(s[1],dec,.05);near((s[0]-ra)*Math.cos(dec*Math.PI/180),0,.05);near(s[2],m,.15);}
 // The 88 constellations; Serpens is in two halves.
 assert.equal(sky.constellations.length,89);});
test('The Milky Way is bright toward its center and absent at its poles',()=>{assert.ok(milkyWay(270,-28)>.4);assert.equal(milkyWay(192.86,27.13),0);const a=grain(500);assert.deepEqual(a,grain(500));assert.ok(a.every(([ra,dec])=>milkyWay(ra,dec)>0));});
test('Longitude comes from standard time, not daylight saving time',()=>{const zone=process.env.TZ;try{for(const [tz,longitude] of [['America/New_York',-75],['Europe/Paris',15],['Australia/Sydney',150],['UTC',0]]){process.env.TZ=tz;near(longitudeFromClock(new Date('2027-07-01T12:00:00Z')),longitude,1e-9);}}finally{if(zone===undefined)delete process.env.TZ;else process.env.TZ=zone;}});
test('The Sun is up at noon and down at midnight',()=>{assert.ok(sunAltitude(local(2027,6,21,12,-75),-75,40)>70);assert.ok(sunAltitude(local(2027,6,21,24,-75),-75,40)<-20);assert.ok(sunAltitude(local(2027,12,21,12,-75),-75,40)<28);});
test('Brighter stars are drawn larger, in equal steps',()=>{near(dot(1)-dot(2),dot(3)-dot(4),1e-9);assert.ok(dot(-1.4)>dot(0)&&dot(5.2)===1);});
test('The caption says what the plate shows',()=>{assert.equal(caption(1260,40),'The sky over 40° N at 9:00 pm tonight, as a photographic negative.');assert.equal(caption(1440+90,-33),'The sky over 33° S at 1:30 am tomorrow, as a photographic negative.');assert.equal(latitudeLabel(0),'the equator');assert.equal(clock(720),'12:00 pm');assert.equal(clock(1440),'12:00 am');});
