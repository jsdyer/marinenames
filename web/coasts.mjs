import {readBox} from './checklist-model.mjs';
import {showChecklist} from './checklist.mjs';
import {coastalBox, compareYears, fetchCoast, findPlaces} from './coast-model.mjs';
import {recordURL} from './model.mjs';

const $=id=>document.getElementById(id);
const number=n=>n.toLocaleString('en-CA');
const node=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
function link(label,url){
  const a=node('a',label);
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  return a;
}
function status(message,failed=false){
  $('coast-status').textContent=message;
  $('coast-status').className=failed?'error':'';
}
function credits(group){
  const details=node('details');
  details.append(node('summary',group.label+' · '+group.datasets.length+' contributing datasets'));
  details.append(node('p',`Box centred at ${group.box.lat}, ${group.box.lon}. ${group.box.geometry}`),
    link(group.urls.checklist?'Checklist ↗':'Yearly counts ↗',group.urls.years||group.urls.checklist),' · ',link('Dataset metadata ↗',group.urls.datasets));
  const list=node('ol');
  for(const d of group.datasets){
    const item=node('li');
    item.append(link(d.title+' ↗',d.url),node('p',d.citation||'See source for citation.'),
      node('small',d.rights||'Check usage terms at the source.'));
    list.append(item);
  }
  details.append(list);
  return details;
}
function chart({groups}){
  const {start,end,rows,totals,max,overlap}=compareYears(...groups.map(g=>g.rows),Number($('coast-span').value));
  const plot=$('coast-plot');
  plot.replaceChildren();
  const caption=$('coast-caption');
  if(!rows.length){
    caption.textContent='Neither box returned dated records. Try another species, a wider square or a different coast.';
    return;
  }
  caption.textContent=`${start}–${end} · Both areas have records in ${overlap} of the ${rows.length} years with data on either coast. Bars share a scale up to ${number(max)} records.`;
  const table=node('table');
  const head=table.createTHead().insertRow();
  head.append(node('th','Year'));
  groups.forEach((g,i)=>{
    const header=node('th',g.label);
    header.append(node('strong',number(totals[i])+' records'));
    head.append(header);
  });
  const body=table.createTBody();
  for(const entry of rows){
    const row=body.insertRow();
    row.append(node('th',String(entry.year)));
    for(const count of entry.counts){
      const cell=row.insertCell();
      cell.append(node('span',count?number(count):'—'));
      if(count){
        const bar=node('i');
        bar.style.width=(100*count/max)+'%';
        cell.append(bar);
      }
    }
  }
  plot.append(table);
}
function showResult(result){
  const {name,id,groups,width,accessed,citation}=result;
  $('coast-title').replaceChildren(link(name,recordURL(id)),` · ${width} km squares`);
  chart(result);
  $('coast-span').onchange=()=>chart(result);
  const save=node('button','Save all years and credits as JSON');
  save.onclick=()=>{
    const file=new Blob([JSON.stringify(result,null,2)],{type:'application/json'});
    const a=node('a');a.href=URL.createObjectURL(file);
    a.download='obis-'+id+'-'+accessed.slice(0,10)+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('coast-sources').replaceChildren(node('p',citation+' Accessed '+new Date(accessed).toUTCString()+'.'),
    node('p','Credits cover the full search. Licence terms vary and some sources allow only noncommercial reuse.'),
    ...groups.map(credits),save);
  $('coast-result').hidden=false;
}

export function initCoasts({coasts,timeoutMs}){
  const species=$('coast-name');
  const places=[$('coast-0'),$('coast-1')];
  function add(record,label){
    const id=record.valid_AphiaID||record.AphiaID;
    if(!Number.isSafeInteger(id)||id<1)return;
    const name=record.valid_name||record.scientificname;
    if(![...species.options].some(o=>o.value===String(id))){
      const common=label && id===record.AphiaID ? label+' · ' : '';
      species.add(new Option(common+name+' · '+id,id));
    }
    return String(id);
  }
  function updateShelf(entries){
    const current=species.value;
    species.replaceChildren();
    let initial;
    for(const entry of entries){
      const value=add(entry.record,entry.label);
      if(entry.record.scientificname===coasts.initialName)initial=value;
    }
    if([...species.options].some(o=>o.value===current))species.value=current;
    else if(initial)species.value=initial;
  }
  function open(record,label){
    const value=add(record,label);
    if(!value)return;
    species.value=value;
    if(listing&&lastList)status('Choose Find species to apply these changes.');
    if(!$('coast-result').hidden)status('Choose Compare records to update the previous chart below.');
    location.hash='coasts';
    species.focus({preventScroll:true});
  }
  $('coast-width').value=coasts.widthKm;
  places.forEach((select,index)=>{
    coasts.centres.forEach((c,i)=>select.add(new Option(c.label,i)));
    select.add(new Option('Other location · enter coordinates','custom'));
    select.selectedIndex=index;
    select.onchange=()=>{
      const coords=select.parentElement.nextElementSibling;
      coords.hidden=select.value!=='custom';
      for(const input of coords.querySelectorAll('input')){
        input.disabled=coords.hidden;
        input.required=!coords.hidden;
      }
    };
    select.onchange();
  });
  const centres=[...coasts.centres];
  const form=$('coasts-form');
  const matches=$('place-match');
  const choices=$('place-choices');
  const placeStatus=$('place-status');
  $('place-query').oninput=()=>{
    choices.hidden=true;
    placeStatus.textContent='';
  };
  $('place-form').onsubmit=async event=>{
    event.preventDefault();
    choices.hidden=true;
    const query=$('place-query').value;
    $('place-go').disabled=true;
    placeStatus.textContent='Searching for places…';
    try {
      const found=await findPlaces(query,{limit:coasts.placeLimit,timeoutMs});
      if(query!==$('place-query').value)return;
      if(!found.length){
        placeStatus.textContent='No matches. Try a city name without the country, or enter coordinates below.';
        return;
      }
      matches.replaceChildren(...found.map((p,i)=>new Option(p.label+' ('+p.lat+', '+p.lon+')',i)));
      placeStatus.textContent='Choose a match and which coast to replace.';
      choices.hidden=false;
      places.forEach((select,index)=>{
        $('place-'+index).onclick=()=>{
          if(running){placeStatus.textContent='Please wait until the comparison finishes.';return;}
          const match=found[matches.selectedIndex];
          let key=centres.findIndex(c=>c.label===match.label && c.lat===match.lat && c.lon===match.lon);
          if(key<0){
            key=centres.push(match)-1;
            places.forEach(s=>s.add(new Option(match.label,key)));
          }
          select.value=String(key);
          select.onchange();
          form.oninput();
          $('place-picker').open=false;
          select.focus();
        };
      });
    } catch(error){
      placeStatus.textContent='Place search unavailable. Try again or use coordinates below.';
    } finally {
      $('place-go').disabled=false;
    }
  };
  form.oninput=()=>{
    if(listing&&lastList)status('Choose Find species to apply these changes.');
    if(!$('coast-result').hidden)status('Choose Compare records to update the previous chart below.');
  };
  let running=false,listing=false,lastList=null;
  const options=coasts.checklist;
  const original=['coasts-title','coast-tips','coast-privacy','coasts-go'].map(id=>$(id).textContent);
  function fillRegions({groups,width,start,end}){
    $('coast-width').value=width;
    $('species-start').value=start;$('species-end').value=end;
    places.forEach((s,i)=>{
      const {lat,lon}=groups[i].box;
      const index=centres.findIndex(c=>c.lat===lat&&c.lon===lon);
      s.value=index===-1?'custom':String(index);s.onchange();
      if(index===-1){
        const inputs=s.parentElement.nextElementSibling.querySelectorAll('input');
        inputs[0].value=lat;inputs[1].value=lon;
      }
    });
  }
  function renderChecklist(data){
    lastList=data;
    showChecklist(data,credits,(r,result)=>{
      fillRegions(result);
      open({AphiaID:r.id,scientificname:r.name},'');
    });
    $('species-result').hidden=!listing;
  }
  async function example(){
    try{
      const res=await fetch('./data/species.json');
      if(!res.ok)throw Error();
      const sample=await res.json();
      if(!listing||running)return;
      fillRegions(sample);
      renderChecklist({...sample,saved:true});
      status('Showing the saved comparison. Change the areas or dates and choose Find species to query OBIS.');
    } catch{if(listing)status('Example unavailable. Try the live search.',true)}
  }
  $('species-example').onclick=()=>{if(!running)example()};
  function switchView(){
    if(location.hash==='#method')return;
    listing=location.hash==='#species';
    const active=location.hash==='#coasts'||listing;
    $('names-view').hidden=active;
    $('coasts').hidden=!active;
    $('names-tab').setAttribute('aria-current',active?'false':'page');
    $('coasts-tab').setAttribute('aria-current',active&&!listing?'page':'false');
    $('species-tab').setAttribute('aria-current',listing?'page':'false');
    $('name-field').hidden=listing;
    species.required=!listing;
    if(!running)$('species-start').disabled=$('species-end').disabled=!listing;
    $('species-from').hidden=$('species-to').hidden=!listing;
    $('species-result').hidden=!listing||!lastList;
    $('coast-result').hidden=listing||!$('coast-title').textContent;
    ['coasts-title','coast-tips','coast-privacy','coasts-go'].forEach((id,i)=>$(id).textContent=listing?[
      'What lives here?',
      'Pick two coastal areas. Explore species recorded in both, or just one. Use dates to compare a season or leave both blank for all available years.',
      'Find species sends the two squares and date range to OBIS. Choose public locations. The saved Vancouver and Halifax example stays on this site.',
      'Find species ↗'][i]:original[i]);
    if(!running){
      status(listing&&lastList?'Last results below. Choose Find species to apply the settings above.':'');
      if(listing&&!lastList)example();
    }
    if(active || ['#lookup','#explore'].includes(location.hash))
      $(active?'coasts':location.hash.slice(1)).scrollIntoView({block:'start'});
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(running)return;
    running=true;
    const mode=listing;
    const width=Number($('coast-width').value);
    const id=Number(species.value);
    const name=species.selectedOptions[0]?.text;
    const controls=[...form.querySelectorAll('button,input,select')].filter(el=>!el.disabled);
    controls.forEach(el=>el.disabled=true);
    try {
      const regions=places.map(select=>{
        const preset=centres[select.value];
        const [lat,lon]=preset?[preset.lat,preset.lon]:[...select.parentElement.nextElementSibling.querySelectorAll('input')].map(el=>el.value);
        const box=coastalBox(lat,lon,width);
        return {box,source:preset?.source,label:preset?.label||`${box.lat}°, ${box.lon}°`};
      });
      if(regions[0].box.geometry===regions[1].box.geometry)throw Error('Choose two different locations.');
      const groups=[];
      if(mode){
        const start=$('species-start').value,end=$('species-end').value;
        for (const region of regions){
          status('Reading the species list for '+region.label+'…');
          groups.push(await readBox(region,start,end,options));
        }
        const accessed=new Date().toISOString();
        const citation='OBIS ('+accessed.slice(0,4)+') Ocean Biodiversity Information System. Intergovernmental Oceanographic Commission of UNESCO. https://obis.org';
        renderChecklist({groups,width,start,end,accessed,citation});
        status('Checklists updated. Filter, sort or explore a species by year below.');
        return;
      }
      for (const {box,label,source} of regions) {
        status(`Reading yearly records and credits for ${label} (${groups.length+1} of 2)…`);
        groups.push({label,source,...await fetchCoast(id,box,timeoutMs)});
      }
      const accessed=new Date().toISOString();
      const citation=`OBIS (${accessed.slice(0,4)}) Ocean Biodiversity Information System. Intergovernmental Oceanographic Commission of UNESCO. https://obis.org`;
      showResult({id,name,width,groups,accessed,citation});
      status('Comparison updated. Change the year range without another request.');
    } catch(error) {
      const retained=$(mode?'species-result':'coast-result').hidden?'':' The previous comparison is still shown.';
      status(error.message+' Comparison unavailable.'+retained,true);
    } finally {
      running=false;
      controls.forEach(el=>el.disabled=false);
      if(mode!==listing)switchView();
    }
  };
  window.addEventListener('hashchange',switchView);
  switchView();
  return {updateShelf,open};
}
