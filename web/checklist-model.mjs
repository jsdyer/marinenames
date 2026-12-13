import {validateSeries} from './coast-model.mjs';

export function urlsFor(box,start,end,limit){
  const params=new URLSearchParams({geometry:box.geometry});
  if(start&&end&&start>end)throw Error('Choose an end date after the start date.');
  if(start)params.set('startdate',start);
  if(end)params.set('enddate',end);
  return {checklist:'https://api.obis.org/v3/checklist?'+params+'&size='+limit,
    datasets:'https://api.obis.org/v3/dataset?'+params};
}
export function extractSpecies(checklist,metadata,limit){
  const {results,total}=checklist;
  if(!Array.isArray(results)||!Number.isSafeInteger(total)||total<0)
    throw Error('Invalid OBIS checklist.');
  // OBIS reports approximate cardinality and may return slightly more or fewer taxa.
  if(results.length>=limit || total>=limit || (total>0&&!results.length))
    throw Error('The list may be truncated. Narrow the dates or choose a smaller square.');
  const {datasets}=validateSeries([],metadata);
  if(!datasets.length&&results.length)throw Error('Checklist credits missing.');
  const species=[];
  const ids=new Set();
  for(const t of results){
    if(t.taxonRank!=='Species'||t.taxonomicStatus!=='accepted'||t.is_marine!==true)continue;
    const id=t.acceptedNameUsageID;
    if(!Number.isSafeInteger(id)||id<=0||id!==t.taxonID||!t.scientificName||
      !Number.isSafeInteger(t.records)||t.records<1||ids.has(id))throw Error('Unexpected marine species row.');
    ids.add(id);
    species.push({id,name:t.scientificName,phylum:t.phylum||'Unclassified',family:t.family||'',
      group:t.class||'',records:t.records});
  }
  return {species,datasets};
}
export function joinSpecies(groups){
  const byId=new Map();
  groups.forEach(({species},i)=>species.forEach(({records,...s})=>{
    if(!byId.has(s.id))byId.set(s.id,{...s,counts:[0,0]});
    byId.get(s.id).counts[i]=records;
  }));
  return Array.from(byId.values(),r=>({...r,side:r.counts.every(Boolean)?'both':r.counts[0]?'left':'right'}));
}
export async function readBox(region,start,end,{limit,timeoutMs},fetcher=fetch){
  const urls=urlsFor(region.box,start,end,limit);
  const get=async url=>{
    const res=await fetcher(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(timeoutMs)});
    if(!res.ok)throw Error('OBIS responded with '+res.status+'.');
    return res.json();
  };
  const [rows,meta]=await Promise.all([get(urls.checklist),get(urls.datasets)]);
  return {...region,...extractSpecies(rows,meta,limit),urls};
}
