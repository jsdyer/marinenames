"""CI-only browser checks with saved real WoRMS fixtures; no live provider traffic."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):pass

def main():
    manifest=json.loads((ROOT/'web/data/index.json').read_text())
    capture=json.loads((ROOT/'web'/manifest['captures'][0]['file']).read_text())
    if capture['schemaVersion']==2:
        folder=(ROOT/'web'/manifest['captures'][0]['file']).with_suffix('')
        capture['records']=[json.loads((folder/f"{e['record']['AphiaID']}.json").read_text()) for e in capture['records']]
        capture['schemaVersion']=1
    example=capture['records'][0]
    shots=ROOT/'browser-checks';shots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT/'dist',Path(temporary)/'marinenames')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temporary))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.getenv("CHROME_BIN"));page=browser.new_page(viewport={'width':1280,'height':1000})
                errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
                page.route('**/assets/tool-metrics.js',lambda route:route.fulfill(status=200,body=''))
                page.goto(f'http://127.0.0.1:{server.server_port}/marinenames/')
                page.locator('#detail h2').wait_for()
                assert page.locator('.sides').evaluate("el=>getComputedStyle(el).display==='grid'")
                assert page.locator('#results .name-card').count()==len(capture['records'])
                assert page.locator('#detail h2').inner_text()==example['record']['scientificname']
                page.click('#branch-title')
                assert 'Mollusca' in page.inner_text('#branch-group option:checked')
                page.locator('#relatives button').filter(has_text='Blue mussel').first.click()
                assert page.inner_text('#second option:checked')=='Blue mussel'
                assert page.evaluate("document.activeElement.id==='comparison'")
                assert page.locator('#branch').evaluate('el=>el.open')
                pair=page.locator('#pair-link').get_attribute('href')
                page.reload()
                page.locator('#detail h2').wait_for()
                assert page.locator('#pair-link').get_attribute('href')==pair
                assert page.inner_text('#second option:checked')=='Blue mussel'
                page.locator('#tours button').last.click()
                shared=page.locator('#pair-link').get_attribute('href')
                page.reload()
                page.locator('#detail h2').wait_for()
                assert page.locator('#pair-link').get_attribute('href')==shared
                page.locator('.side button').last.click()
                page.wait_for_function("document.querySelector('#detail h2').textContent === document.querySelectorAll('.side em')[1].textContent")
                page.locator('#filter').fill(example['label'])
                assert page.locator('#results .name-card').count()>=1
                page.locator('#filter').fill('')
                if len(manifest['captures'])>1:
                    page.select_option('#capture',str(len(manifest['captures'])-1))
                    page.wait_for_function("document.querySelector('#capture').value!=='0' && !document.querySelector('#capture').disabled")
                    page.select_option('#capture','0')
                    page.wait_for_function("document.querySelector('#capture').value==='0' && !document.querySelector('#capture').disabled")
                page.locator('#results .name-card').nth(1).click()
                page.wait_for_function("name=>document.querySelector('#detail h2').textContent===name",arg=capture['records'][1]['record']['scientificname'])
                assert page.locator('#detail h2').inner_text()==capture['records'][1]['record']['scientificname']
                page.get_by_role('button',name='Use as first name',exact=True).click()
                assert page.input_value('#first')==str(capture['records'][1]['record']['AphiaID'])
                page.select_option('#first',str(example['record']['AphiaID']))
                with page.expect_download() as event:page.get_by_role('button',name='Save record JSON',exact=True).click()
                assert event.value.suggested_filename.endswith('.json')
                def api(route):
                    url=route.request.url
                    field=next((field for fragment,field in [('Classification','classification'),('Synonyms','synonyms'),('Distributions','distributions'),('Sources','sources')] if fragment in url),None)
                    payload=example[field] if field else example['record']
                    route.fulfill(status=200,content_type='application/json',body=json.dumps(payload),headers={'Access-Control-Allow-Origin':'*'})
                page.route('https://www.marinespecies.org/rest/**',api)
                page.locator('#query').fill(str(example['record']['AphiaID']));page.locator('#search').click()
                page.wait_for_function("document.querySelector('#status').textContent.includes('Live WoRMS record retrieved')")
                assert page.locator('#detail h2').inner_text()==example['record']['scientificname']
                page.unroute('https://www.marinespecies.org/rest/**')
                page.route('https://www.marinespecies.org/rest/**',lambda route:route.fulfill(status=503,content_type='application/json',body='{}',headers={'Access-Control-Allow-Origin':'*'}))
                page.locator('#query').fill('Unknown taxon');page.locator('#search').click()
                page.wait_for_function("document.querySelector('#status').textContent.includes('Previous results are unchanged')")
                assert page.locator('#detail h2').inner_text()==example['record']['scientificname']
                page.locator('#saved').click()
                page.wait_for_function("document.querySelector('#results-title').textContent === 'Saved names'")
                page.screenshot(path=str(shots/'desktop.png'),full_page=True)
                for width in [390, 320]:
                    page.set_viewport_size({'width':width,'height':844})
                    assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), f'Overflow at {width}px'
                    page.screenshot(path=str(shots/f'mobile-{width}.png'),full_page=True)
                calls=[]
                def obis(route):
                    calls.append(route.request.url)
                    data={'total':1,'results':[{'id':'1234-abcd','title':'Test survey','citation':'Credit','intellectualrights':'CC BY'}]} if '/dataset?' in route.request.url else [{'year':1980,'records':2},{'year':2025,'records':8}]
                    route.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'})
                page.route('https://api.obis.org/**',obis)
                page.route('https://geocoding-api.open-meteo.com/**',lambda route:route.fulfill(json={'results':[{'name':'Oban','admin1':'Scotland','latitude':56.41535,'longitude':-5.47184}]},headers={'Access-Control-Allow-Origin':'*'}))
                page.click('#coasts-tab')
                page.locator('#coast-name').wait_for()
                assert not calls
                page.click('#place-picker summary')
                page.fill('#place-query','Oban')
                page.click('#place-go')
                page.click('#place-1')
                assert 'Oban' in page.locator('#coast-1 option:checked').inner_text()
                page.click('#coasts-go')
                page.locator('#coast-plot table').wait_for()
                assert len(calls)==4 and page.locator('#coast-plot tbody tr').count()==2
                page.select_option('#coast-span','10')
                assert page.locator('#coast-plot tbody tr').count()==1 and len(calls)==4
                assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
                page.select_option('#coast-1','custom')
                page.locator('.coords:visible input').first.fill('90')
                page.locator('.coords:visible input').last.fill('0')
                page.click('#coasts-go')
                assert page.locator('#coast-plot table').is_visible() and 'previous' in page.locator('#coast-status').inner_text()
                page.click('#names-tab')
                page.locator('#detail button').filter(has_text='Compare coasts').click()
                assert page.input_value('#coast-name')==str(example['record'].get('valid_AphiaID') or example['record']['AphiaID'])
                page.click('#names-tab')
                page.click('#species-tab')
                page.locator('#species-rows a').first.wait_for(timeout=5000)
                assert '156 shared' in page.inner_text('#species-title')
                assert len(calls)==4
                page.click('#regions .left')
                assert page.locator('.marine-row').count()>0
                page.screenshot(path=str(shots/'checklist.png'),full_page=True)
                assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
                page.click('#regions .both')
                page.locator('.marine-row button').first.click()
                page.locator('#coast-name').wait_for()
                assert 'Halifax' in page.locator('#coast-1 option:checked').inner_text()
                page.click('#species-tab')
                page.unroute('https://api.obis.org/**')
                def species(route):
                    calls.append(route.request.url)
                    result={'taxonRank':'Species','is_marine':True,'taxonomicStatus':'accepted','taxonID':142,'acceptedNameUsageID':142,'scientificName':'Seal example','records':19}
                    item={'id':'1234-abcd','title':'Test survey','citation':'Credit','intellectualrights':'CC BY'} if '/dataset?' in route.request.url else result
                    route.fulfill(json={'total':1,'results':[item]},headers={'Access-Control-Allow-Origin':'*'})
                page.route('https://api.obis.org/**',species)
                page.fill('#species-start','2023-01-01')
                page.click('#coasts-go')
                page.wait_for_function("document.querySelector('#species-title').textContent.startsWith('1 shared')",timeout=4000)
                assert len(calls)==8 and all('startdate=2023-01-01' in i for i in calls[4:])
                page.click('#names-tab')
                hostile=json.loads(json.dumps(capture));hostile['records'][0]['record']['scientificname']='<img src=x onerror=alert(1)>'
                page.locator('#import').set_input_files({'name':'receipt.json','mimeType':'application/json','buffer':json.dumps(hostile).encode()})
                page.wait_for_function("document.querySelector('#results-title').textContent === 'Imported names'")
                assert page.locator('#detail img').count()==0
                assert '<img' in page.locator('#detail h2').inner_text()
                assert not errors,errors
                browser.close()
        finally:server.shutdown()
    print('Browser checks passed: saved and live records, error retention, export/import, safe text, mobile width')
if __name__=='__main__':main()
