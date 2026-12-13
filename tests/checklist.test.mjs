import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extractSpecies,joinSpecies,urlsFor} from '../web/checklist-model.mjs';
const record={taxonID:127023,acceptedNameUsageID:127023,scientificName:'Scomber scombrus',taxonRank:'Species',taxonomicStatus:'accepted',records:6,is_marine:true};
const credits={total:1,results:[{id:'445-552',title:'Public survey'}]};
test('Filter marine species, reject a truncated response or incomplete credits',()=>{
 const rows=[record,{...record,taxonRank:'Genus'},{...record,is_marine:false},{...record,taxonomicStatus:'unaccepted'}];
 const input={results:rows,total:4};
 assert.equal(extractSpecies(input,credits,100).species.length,1);
 assert.throws(()=>extractSpecies(input,credits,4));
 assert.throws(()=>extractSpecies(input,{total:0,results:[]},100));
 assert.throws(()=>urlsFor({},'2000-01-01','1999-01-01',100));
});
test('Saved example reconciles coast totals with shared accepted taxon IDs',()=>{
 const {groups}=JSON.parse(readFileSync('web/data/species.json'));
 const rows=joinSpecies(groups);
 assert.equal(rows.filter(r=>r.side==='both').length,156);
 for(const [i,g] of groups.entries()){
   assert.ok(g.datasets.every(d=>d.url.startsWith('https://obis.org/dataset/')&&d.rights));
   assert.equal(rows.filter(r=>r.counts[i]).length,g.species.length);
 }
});
