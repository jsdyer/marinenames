import test from 'node:test';
import assert from 'node:assert/strict';
import {coastalBox,compareYears,fetchCoast,sources,validateSeries,findPlaces} from '../web/coast-model.mjs';

test('comparable boxes use longitude first and account for latitude',()=>{
  const a=coastalBox(0,50,222.4),b=coastalBox(60,50,222.4);
  assert.equal(a.geometry,'POLYGON((49 -1,51 -1,51 1,49 1,49 -1))');
  assert.equal(b.east-b.west,4);
  const url=new URL(sources(137084,b).years);
  assert.equal(url.searchParams.get('geometry'),b.geometry);
  assert.equal(url.searchParams.get('taxonid'),'137084');
  assert.throws(()=>sources(-1,b));
  for(const row of [[89.99,120,150],[0,179.99,200],[0,0,0],['',55,10]])
    assert.throws(()=>coastalBox(...row));
});
test('compare on the same time scale without manufacturing years of absence',()=>{
  const a=[{year:1980,records:10},{year:2024,records:8}];
  const b=[{year:2023,records:6},{year:2024,records:2}];
  const c=compareYears(a,b,10);
  assert.deepEqual(c.totals,[8,8]);
  assert.equal(c.start,2015);
  assert.equal(c.max,8);
  assert.equal(c.overlap,1);
  assert.deepEqual(c.rows[1].counts,[0,6]);
  assert.equal(compareYears([],[],0).rows.length,0);
  assert.equal(compareYears(a,[],0).totals[0],18);
});
test('reject malformed years and missing credits, allow no data',()=>{
  const row={year:2000,records:1};
  const ds={total:0,results:[]};
  assert.deepEqual(validateSeries([],ds),{rows:[],datasets:[]});
  for(const years of [null,[row],[row,row],[{year:2021,records:-1}]]){
    assert.throws(()=>validateSeries(years,ds));
  }
  assert.throws(()=>validateSeries([],{total:1,results:[]}));
});
test('anonymous paired endpoints keep attribution but discard provider contact details',async()=>{
  const mock=async (url,opts)=>{
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.referrerPolicy,'no-referrer');
    return Response.json(url.includes('/dataset?')?{total:1,results:[{title:'Example surveys',id:'abcd-1234',citation:'Example',intellectualrights:'CC BY',contacts:['discard']}]}:[{year:1980,records:7}]);
  };
  const data=await fetchCoast(123,coastalBox(0,0,50),1000,mock);
  assert.equal(data.datasets[0].rights,'CC BY');
  assert.equal(data.datasets[0].contacts,undefined);
  await assert.rejects(()=>fetchCoast(123,coastalBox(0,0,50),1000,async()=>new Response('',{status:429})),/429/);
});
test('location search handles disambiguation, bad coordinates and empty results',async()=>{
  const opts={limit:20,timeoutMs:1000};
  const data=await findPlaces(' Oban, Scotland ',opts,async(url,init)=>{
    assert.equal(new URL(url).searchParams.get('name'),'Oban, Scotland');
    assert.equal(init.credentials,'omit');
    return Response.json({results:[{name:'Oban',latitude:56.41535,longitude:-5.47184,admin1:'Scotland'},{name:'Oban'}]});
  });
  assert.equal(data.length,1);
  assert.equal(data[0].label,'Oban · Scotland');
  assert.deepEqual(await findPlaces('unmatched',opts,async()=>Response.json({})),[]);
});
