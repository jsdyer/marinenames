// Build a credited, dated example from the public OBIS checklist service.
import {readFile,writeFile} from 'node:fs/promises';
import {coastalBox} from '../web/coast-model.mjs';
import {readBox,joinSpecies} from '../web/checklist-model.mjs';
const config=JSON.parse(await readFile('web/config.json','utf8')).coasts;
const {centres,checklist:options}=config;
const {locations,width,start,end}=options;
const groups=[];
for(const label of locations){
  const {lat,lon}=centres.find(p=>p.label===label);
  const region={label,box:coastalBox(lat,lon,width)};
  groups.push(await readBox(region,start,end,options));
}
const accessed=new Date().toISOString();
const citation='OBIS ('+accessed.slice(0,4)+') Ocean Biodiversity Information System. Intergovernmental Oceanographic Commission of UNESCO. https://obis.org';
if(!groups.every(g=>g.species.length&&g.datasets.length))throw Error('No matching records');
const species=joinSpecies(groups);
console.log(groups.map(g=>[g.label,g.species.length,g.datasets.length]),'Shared',species.filter(r=>r.side==='both').length);
await writeFile('web/data/species.json',JSON.stringify({groups,start,end,width,accessed,citation})+'\n');
