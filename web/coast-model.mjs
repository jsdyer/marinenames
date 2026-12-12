// Polygon vertices are WKT longitude first. Both sides use the same approximate
// ground distance at the centre latitude, rather than equal degrees of longitude.
const ROOT = 'https://api.obis.org/v3/';
export function coastalBox(latitude,longitude,widthKm) {
  const [lat,lon,width] = [latitude,longitude,widthKm].map(v =>
    String(v??'').trim()==='' ? NaN : Number(v));
  if (![lat,lon,width].every(Number.isFinite) || Math.abs(lat)>=90 || Math.abs(lon)>180 || width<=0)
    throw Error('Enter latitude, longitude and a positive width in kilometres.');
  const dy=width/222.4, dx=dy/Math.cos(lat*Math.PI/180);
  if (Math.abs(lat)+dy>90 || Math.abs(lon)+dx>180)
    throw Error('This box crosses a pole or the date line. Move the centre or try a smaller width.');
  const [w,e,s,n] = [lon-dx,lon+dx,lat-dy,lat+dy].map(v=>+v.toFixed(5));
  if (w===e || s===n) throw Error('Choose a wider box.');
  return {lat,lon,west:w,east:e,south:s,north:n,geometry:`POLYGON((${w} ${s},${e} ${s},${e} ${n},${w} ${n},${w} ${s}))`};
}

export function sources(id,box) {
  if (!Number.isSafeInteger(id) || id<1) throw Error('Choose a marine name with a valid AphiaID.');
  const args = new URLSearchParams({taxonid:id,geometry:box.geometry});
  return {years:ROOT+'statistics/years?'+args, datasets:ROOT+'dataset?'+args};
}

export function validateSeries(rows,credits) {
  if (!Array.isArray(rows) || !rows.every(r=> Number.isInteger(r?.year) && r.year>0 &&
      Number.isSafeInteger(r.records) && r.records>=0) || new Set(rows.map(r=>r.year)).size!==rows.length)
    throw Error('OBIS returned unexpected yearly counts.');
  if (!Array.isArray(credits?.results) || credits.total!==credits.results.length ||
      (rows.some(r=>r.records>0) && !credits.total) ||
      !credits.results.every(r=>typeof r?.id==='string' && /^[a-zA-Z0-9-]+$/.test(r.id) && typeof r.title==='string'))
    throw Error('Could not verify the contributing datasets.');
  return {
    rows:rows.filter(r=>r.records>0).sort((a,b)=>a.year-b.year),
    datasets:credits.results.map(({id,title,citation,intellectualrights})=>({
      url:'https://obis.org/dataset/'+id,title,citation,rights:intellectualrights
    }))
  };
}

export function compareYears(left,right,span) {
  const end=Math.max(0,...[...left,...right].map(r=>r.year));
  const start=span?end-span+1:0;
  const counts=[left,right].map(rows=>new Map(rows.filter(r=>r.year>=start).map(r=>[r.year,r.records])));
  const years=[...new Set(counts.flatMap(group=>[...group.keys()]))].sort((a,b)=>b-a);
  const rows=years.map(year=>({year,counts:counts.map(group=>group.get(year)||0)}));
  const totals=counts.map(group=>[...group.values()].reduce((sum,num)=>sum+num,0));
  const max=Math.max(1,...rows.flatMap(r=>r.counts));
  const overlap=rows.filter(r=>r.counts.every(n=>n>0)).length;
  return {start:span?start:years.at(-1),end,rows,totals,max,overlap};
}

export async function fetchCoast(id,box,timeoutMs,fetcher=fetch) {
  const urls=sources(id,box);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  async function get(url) {
    const response=await fetcher(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('OBIS returned HTTP '+response.status+'.');
    return response.json();
  }
  try {
    const [counts,datasets]=await Promise.all([get(urls.years),get(urls.datasets)]);
    return {...validateSeries(counts,datasets),urls,box};
  } catch(error) {
    if (error.name==='AbortError') throw Error('OBIS took too long to respond.');
    throw error;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export async function findPlaces(query,{limit,timeoutMs},fetcher=fetch) {
  const name=query.trim();
  if(name.length<2)throw Error('Enter at least two characters.');
  const params=new URLSearchParams({name,language:'en',count:limit});
  const response=await fetcher('https://geocoding-api.open-meteo.com/v1/search?'+params,
    {credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(timeoutMs)});
  if(!response.ok)throw Error('Open-Meteo returned HTTP '+response.status+'.');
  const {results=[]}=await response.json();
  if(!Array.isArray(results))throw Error('Unexpected place results.');
  return results.filter(r=>r?.name && Number.isFinite(r.latitude) && Number.isFinite(r.longitude))
    .map(r=>({label:[r.name,r.admin1,r.country].filter(Boolean).join(' · '),lat:r.latitude,
      lon:r.longitude,source:'GeoNames via Open-Meteo https://open-meteo.com/en/docs/geocoding-api CC BY 4.0'}));
}
