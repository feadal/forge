"""Local mobile layout regression; run from the project root after building.
Optional: pip install playwright; playwright install chromium webkit.
Use FORGE_WEBKIT_PATH for an already-installed compatible WebKit binary.
"""
import os
from threading import Thread
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
httpd=ThreadingHTTPServer(('127.0.0.1',0),Handler);Thread(target=httpd.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as pw:
  for browser_type in [pw.webkit,pw.chromium]:
   browser=browser_type.launch(headless=True,executable_path=os.environ.get('FORGE_WEBKIT_PATH') if browser_type.name=='webkit' else None)
   for width,height in [(320,568),(390,844),(430,932)]:
    context=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,color_scheme='light',reduced_motion='reduce',service_workers='block')
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
    page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.goto(base+'/index.html');page.evaluate('''() => {const s=FORGE_UI.state(), p={sex:'m',age:30,height:180,weight:80,bodyfat:null,level:'int',goal:'hyp',days:4,minutes:75,scheme:'auto',equipment:['bb','db','cable','machine','bw','kb'],limits:[],redflags:[],emphasis:[],activity:'light',nutgoal:'recomp',meals:4,restrictions:[]};s.profile=p;s.program=FORGE.generateProgram({...p,legs:true,split:'auto'});s.nutrition=FORGE.generateNutrition({...p,goal:p.nutgoal,trainingDays:p.days});s.step='app';s.theme='light';s.week=4;s.tab='train';s.day=0;s.focus=s.program.days[0].exercises[0].id;s.session={start:Date.now()-900000,week:4,day:0};FORGE_UI.render();}''')
    def geometry(name):
     g=page.evaluate('''() => {let a=document.querySelector('#app'),d=document.querySelector('#dock'),q=document.querySelector('.ask-bar'),c=document.querySelector('.chat'),b=document.body.getBoundingClientRect(),ar=a.getBoundingClientRect(),dr=d.getBoundingClientRect();return {appTop:ar.top,appBottom:ar.bottom,appHeight:ar.height,dockTop:dr.top,dockBottom:dr.bottom,bodyBottom:b.bottom,viewport:visualViewport.height,bodyScroll:document.scrollingElement.scrollTop,composer:q?.getBoundingClientRect().bottom,chat:c?.getBoundingClientRect().bottom,composerTop:q?.getBoundingClientRect().top,compact:d.classList.contains('is-compact'),ah:a.scrollHeight,ch:a.clientHeight,chatScroll:c?.scrollHeight,chatHeight:c?.clientHeight}}''')
     assert abs(g['dockBottom']-g['bodyBottom'])<2,(name,g);assert abs(g['appBottom']-g['dockTop'])<2,(name,g);assert g['appHeight']>0,(name,g);assert g['bodyScroll']==0,(name,g)
     if g['composer'] is not None:assert g['composer']<=g['dockTop']+.5 and g['chat']<=g['composerTop']+.5,(name,g)
     return g
    geometry('active session');page.evaluate('document.querySelector("#app").scrollTop=99999');page.wait_for_timeout(100);g=geometry('scrolled');assert g['ah']>g['ch']
    page.evaluate('''() => {const s=FORGE_UI.state(),e=s.program.days[0].exercises[0];s.rest={end:Date.now()+105000,total:150,key:`4|0|${e.id}|0`,next:{title:'Подход 2',w:32,r:6,bar:true,x:e}};FORGE_UI.render();}''');g=geometry('rest');assert g['compact']==(height<650),(g,height)
    t0=page.evaluate('FORGE_UI.state().rest.end');page.get_by_role('button',name='Добавить 30 секунд').click();assert page.evaluate('FORGE_UI.state().rest.end')==t0+30000
    page.evaluate('location.hash="program"');page.locator('.view-program').wait_for();g=geometry('program Rest');assert g['compact'];page.evaluate('document.querySelector("#app").scrollTop=99999');geometry('program scroll')
    page.evaluate('location.hash="ask"');page.locator('.view-ask').wait_for();g=geometry('ask Rest');assert g['compact'];assert g['chatHeight']>0;page.locator('.paper-idea').last.scroll_into_view_if_needed();geometry('ask scrolled');page.locator('.ask-input').fill('Проверочный вопрос');page.locator('.ask-input').focus();page.evaluate('''() => {const real = window.visualViewport; Object.defineProperty(real,'height',{configurable:true,value:350});window.dispatchEvent(new Event('resize'));}''');page.wait_for_timeout(100);g=geometry('visual viewport keyboard');assert abs(g['bodyBottom']-350)<2,g;assert page.locator('body').evaluate("e=>e.classList.contains('is-keyboard')");page.evaluate("delete window.visualViewport.height");page.set_viewport_size({'width':width,'height':max(300,height-360)});page.wait_for_timeout(200);geometry('keyboard shrink/ask');page.locator('.ask-input').blur();page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(200);geometry('keyboard restored');
    page.get_by_role('button',name='Пропустить').click();page.wait_for_timeout(100);geometry('ask skip');assert page.evaluate('FORGE_UI.state().rest') is None
    page.evaluate('location.hash=""');page.locator('.view-train').wait_for();geometry('train afterwards');
    for tab in ['Питание','Прогресс']:
     page.get_by_role('button',name=tab,exact=True).click();page.wait_for_timeout(70);geometry(tab)
    assert not errors,errors;print(browser_type.name,width,height,'PASS',flush=True);context.close()
   browser.close()
finally:httpd.shutdown()
