import {joinSpecies} from './checklist-model.mjs';
import {recordURL} from './model.mjs';
const $=id=>document.getElementById(id);
const node=(tag,t='',cls='')=>{const el=document.createElement(tag);el.textContent=t;el.className=cls;return el};
const fmt=n=>n.toLocaleString('en-CA');
// Familiar English labels help readers explore the dated example. Only IDs determine overlap.
const common = {148791:'Mallard',148797:'Ring-billed gull',137187:'Common loon',159374:'Bald eagle',
  159098:'Red-breasted merganser',158967:'Greater yellowlegs',159377:'Osprey',140480:'Blue mussel',
  140482:'Bay mussel',159179:'Bufflehead',124321:'Green sea urchin',159097:'Common merganser',
  159137:'Black-bellied plover',140430:'Soft-shell clam',159172:'Greater scaup',159001:'Belted kingfisher',
  137084:'Harbour seal',234483:'Sugar kelp',159054:'Least sandpiper',159030:'Lesser yellowlegs'};
const names={Chordata:'Chordates, including fish and mammals',Mollusca:'Molluscs',Arthropoda:'Arthropods, including crustaceans',
  Rhodophyta:'Red algae',Annelida:'Segmented worms',Cnidaria:'Jellyfish, anemones and relatives',
  Porifera:'Sponges',Echinodermata:'Sea stars, urchins and relatives',Bryozoa:'Moss animals',
  Ochrophyta:'Brown algae, diatoms and relatives'};
export function showChecklist(result,credits,follow){
  const {groups,width,start,end,citation,accessed}=result;
  const [a,b]=groups.map(g=>g.label.split(' · ')[0]);
  const rows=joinSpecies(groups);
  const sides=['left','both','right'];
  const labels=[a+' only','Both coasts',b+' only'];
  const quantities=sides.map(v=>rows.filter(r=>r.side===v).length);
  const count=quantities[1];
  $('species-title').textContent=fmt(count)+' shared species · '+a+' and '+b;
  $('species-legend').textContent=(start||'Earliest')+' to '+(end||'latest')+' · '+width+' km squares · '+
    groups.map(g=>g.label+' ('+fmt(g.species.length)+' species)').join(' and ')+'. '+(result.saved?'Saved example':'Live search')+' · '+accessed.slice(0,10)+'.';
  const regions=$('regions');
  regions.replaceChildren();
  $('distribution').replaceChildren();
  const phyla=[...new Set(rows.map(r=>r.phylum))].sort();
  $('phylum').replaceChildren(new Option('All groups',''),...phyla.map(p=>new Option(names[p]?names[p]+' · '+p:p,p)));
  $('species-query').value='';
  let side=count?'both':quantities[0]?'left':'right',offset=0;
  sides.forEach((s,i)=>{
    const button=node('button',labels[i]+' · '+fmt(quantities[i]),s);
    button.onclick=()=>{side=s;offset=0;display()};
    regions.append(button);
    const segment=node('i','',s);
    segment.style.width=(100*quantities[i]/Math.max(rows.length,1))+'%';
    $('distribution').append(segment);
  });
  const quick=$('species-quick');
  quick.replaceChildren();
  const classes=[['All groups',''],['Mammals','Mammalia'],['Birds','Aves'],['Bivalves','Bivalvia'],['Sea stars','Asteroidea'],['Snails','Gastropoda']];
  for(const [label,k] of classes){
    if(k&&!rows.some(r=>r.group===k))continue;
    const btn=node('button',label);
    btn.onclick=()=>{$('phylum').value='';$('species-query').value=k;offset=0;display()};
    quick.append(btn);
  }
  const maxRows=15;
  function display(){
    for(const btn of regions.children)btn.setAttribute('aria-pressed',String(btn.className===side));
    const q=$('species-query').value.trim().toLowerCase(),phy=$('phylum').value;
    const filtered=rows.filter(r=>r.side===side&&(!phy||r.phylum===phy)&&
      [r.name,r.family,r.phylum,r.group,r.id,common[r.id]||'',names[r.phylum]||''].join(' ').toLowerCase().includes(q));
    function score(r){
      if($('species-sort').value==='name')return 0;
      if($('species-sort').value==='both'&&side==='both')return Math.min(...r.counts);
      return r.counts[0]+r.counts[1];
    }
    filtered.sort((x,y)=>score(y)-score(x)||x.name.localeCompare(y.name));
    const list=$('species-rows');list.replaceChildren();
    const page=filtered.slice(offset,offset+maxRows);
    $('species-count').textContent=filtered.length?(offset+1)+'–'+(offset+page.length)+' of '+fmt(filtered.length)+' species':'No matches. Try another group, place or date range.';
    for(const r of page){
      const card=node('div','','marine-row');
      const title=node('div');
      const link=node('a',r.name+' ↗');link.href=recordURL(r.id);link.target='_blank';link.rel='noreferrer';
      if(common[r.id])title.append(node('strong',common[r.id]),node('br'));
      title.append(link,node('small',[r.family,r.group,r.phylum].filter(Boolean).join(' · ')));
      card.append(title);
      r.counts.forEach((n,i)=>{
        const box=node('div','','coast-value');
        box.append(node('small',i?b:a),node('strong',n?fmt(n):'—'));
        card.append(box);
      });
      const go=node('button','By year');go.setAttribute('aria-label','Explore '+r.name+' by year');
      go.onclick=()=>follow(r,result);card.append(go);
      list.append(card);
    }
    $('species-back').disabled=!offset;
    $('species-next').disabled=offset+maxRows>=filtered.length;
  }
  for(const id of ['species-query','phylum','species-sort'])$(id).oninput=()=>{offset=0;display()};
  $('species-back').onclick=()=>{offset=Math.max(0,offset-maxRows);display();regions.scrollIntoView()};
  $('species-next').onclick=()=>{offset+=maxRows;display();regions.scrollIntoView()};
  $('species-credits').replaceChildren(node('p',citation+' Accessed '+accessed.slice(0,10)+'. We combined the checklists by accepted WoRMS ID. Open each list for contributing datasets and licence terms.'),...groups.map(credits));
  display();
  $('species-result').hidden=false;
}
