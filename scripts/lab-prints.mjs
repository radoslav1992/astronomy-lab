// Prints the small lab pictures used on the home page and the lab list: each one is the lab's own diagram,
// at settings that show it off, without the words and cropped to a 16:10 frame. The light-travel scale means nothing without
// its words, so that lab gets a picture of its own.
// Run it again after changing src/lib/render.mjs: node scripts/lab-prints.mjs
import {mkdir,writeFile} from 'node:fs/promises';import {labs} from '../src/lib/labs.mjs';import {render,moonPicture} from '../src/lib/render.mjs';import {light} from '../src/lib/science.mjs';import {planets} from '../src/lib/planets.mjs';
const out=new URL('../public/images/labs/',import.meta.url);
// [frame as a viewBox, settings that differ from the lab's defaults]
const prints={
 'orbit-simulator':['88 1 464 290',{e:.55,phase:12}],
 'moon-phases':['-24 27 400 250',{age:10.4}],
 'eclipses':['318 40 320 200',{}],
 'seasons':['-32 14 380 237.5',{day:310}],
 'telescope-view':['144 24 352 220',{target:5,focal:700,eyepiece:25,field:60}],
 'exoplanet-transit':['104 20 432 270',{planet:14,position:-38}],
 'star-lab':['306 38 328 205',{}],
 'telescope-calculator':['120 9 400 250',{eyepiece:10}],
 'gravity-calculator':['26 56 312 195',{mass:.107,radius:.532}],
 'stellar-parallax':['104 6 432 270',{}],
 'black-hole-radius':['168 47 304 190',{}],
 'magnitude-comparison':['96 -46 448 280',{second:4}],
};
// Light leaving the Sun: an arc for every five minutes of travel, with the planets out to Jupiter at their mean distances, to scale.
// The red arc is the light that has just reached Earth.
function lightFront(){
 const sun=[70,330],scale=12.2,minutes=p=>light(p.distance*1e6,'km').seconds/60,n=x=>+x.toFixed(1);
 const arcs=Array.from({length:11},(_,i)=>(i+1)*5*scale).map(r=>`<circle cx="${sun[0]}" cy="${sun[1]}" r="${n(r)}"/>`).join('');
 const near=planets.filter(p=>p.distance<1000),angles=[-78,-22,-44,-12,-24];
 const dots=near.map((p,i)=>{const r=minutes(p)*scale,a=angles[i]*Math.PI/180;return `<circle cx="${n(sun[0]+r*Math.cos(a))}" cy="${n(sun[1]+r*Math.sin(a))}" r="${p.id==='jupiter'?15:p.id==='earth'?7:5.5}"${p.id==='earth'?' fill="#b01e2e"':''}/>`;}).join('');
 const earth=minutes(near.find(p=>p.id==='earth'))*scale;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400"><rect width="640" height="400" fill="#edf1f4"/><g fill="none" stroke="#1f3f8f" stroke-opacity=".55">${arcs}</g><circle cx="${sun[0]}" cy="${sun[1]}" r="${n(earth)}" fill="none" stroke="#b01e2e" stroke-width="2.5"/><circle cx="${sun[0]}" cy="${sun[1]}" r="17"/>${dots}</svg>`;
}
await mkdir(out,{recursive:true});
await writeFile(new URL('light-travel.svg',out),lightFront());
for(const lab of labs.filter(l=>prints[l.id])){const [frame,settings]=prints[lab.id],values={...Object.fromEntries(lab.fields.map(f=>[f.id,f.value])),...settings},{svg}=render(lab.id,values);
 const night=svg.includes('class="night"'),[x,y,w,h]=frame.split(' ');
 await writeFile(new URL(`${lab.id}.svg`,out),svg.replace(/<text[^>]*>.*?<\/text>/g,'').replace(/viewBox="[^"]*" role="img" aria-label="[^"]*" class="\w+">/,`viewBox="${frame}" width="640" height="400"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${night?'#000':'#edf1f4'}"/>`));}
await writeFile(new URL('../public/images/discs/moon.svg',import.meta.url),moonPicture());
console.log(`Printed ${labs.length} lab pictures.`);
