"""Exercise player, Ask and offline replay. Run from the project root with Playwright."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
import os,json
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def do_POST(self):
  data=json.loads(self.rfile.read(int(self.headers['content-length'])))
  q=data.get('q','')
  body={'a':'На старте держи локти чуть впереди грифа. Веди их вверх вместе со штангой.'}
  if q=='malformed':body={'a':{'bad':True}}
  if q=='proto':body={'err':'__proto__'}
  if 'подход' in q:body={'a':'Смотри число подходов в своей программе.'}
  if 'заменить' in q:body={'a':'Жим гантелей сидя или жим гири стоя одной рукой.', 'guides':[{'id':'db_shoulder_press'},{'id':'kb_press'}]}
  if 'хват' in q:body={'a':'Следи за кистями.', 'guides':[{'id':'ohp','focus':'wrist'}]}
  self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers()
  self.wfile.write(json.dumps(body).encode())
httpd=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=httpd.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{httpd.server_port}/'
try:
 with sync_playwright() as pw:
  for engine in os.getenv('ENGINES','chromium webkit').split():
   browser=getattr(pw,engine).launch(headless=True,executable_path=os.getenv('FORGE_WEBKIT_PATH') if engine=='webkit' else os.getenv('FORGE_CHROME_PATH'))
   ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,color_scheme='light')
   ctx.add_init_script('window.FORGE_ASK_URL=location.origin+"/mock";')
   page=ctx.new_page();page.set_default_timeout(7000)
   errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
   page.goto(base)
   # A script added to the DOM without a build-time hash must not execute.
   page.evaluate('''() => { const s=document.createElement("script");s.textContent="window.__cspProbe=1";document.head.appendChild(s); }''')
   assert page.evaluate("window.__cspProbe===undefined")

   page.evaluate('''() => {
    const s=FORGE_UI.state(), p={sex:'m',age:30,height:180,weight:80,bodyfat:null,level:'int',goal:'hyp',days:4,minutes:75,scheme:'auto',equipment:['bb','db','cable','machine','bw','kb'],limits:[],redflags:[],emphasis:[],activity:'light',nutgoal:'recomp',meals:4,restrictions:[]};
    s.profile=p;s.program=FORGE.generateProgram({...p,legs:true,split:'auto'});
    s.nutrition=FORGE.generateNutrition({...p,goal:p.nutgoal,trainingDays:p.days});
    s.step='app';s.theme='light';s.askOk=3;
    s.program.days[0].exercises[0]={...s.program.days[0].exercises[0],id:"ohp",name:"Жим штанги стоя",cue:"Кор в напряжении"};
    localStorage.setItem('forge_v2',JSON.stringify(s));FORGE_UI.render();
   }''')
   def ask(q):
    page.locator('.ask-input').fill(q)
    page.locator('.send').click()
    page.wait_for_function("()=>!document.querySelector('.msg-wait')")
   def ready():
    page.wait_for_function("()=>document.querySelector('.guide-stage video')?.readyState >= 2")
    assert page.locator('.guide-stage video').count()==1
   def shot(name):
    if os.getenv('SHOTS'):page.screenshot(path=os.path.join(os.environ['SHOTS'],engine+'-'+name+'.png'))
   page.evaluate("location.hash='ex/ohp'");page.locator('.guide-open').click()
   ready();page.locator('.guide-tabs button').nth(1).click()
   assert page.locator('.guide-hint').inner_text().startswith('Держи кисти')
   page.locator('.guide-controls button').nth(1).click()
   assert page.locator('video').evaluate("v=>v.playbackRate")==.5
   page.locator('.guide-expand').click();shot('large')
   assert page.locator('.guide-large').is_visible()
   page.locator('.guide-expand').click()
   page.get_by_text('Спросить про упражнение').click()
   page.get_by_text('Как делать правильно?').click()
   ready();page.wait_for_timeout(450);shot('ask')
   assert page.locator('.msg-u').first.bounding_box()['y']>=page.locator('.chat').bounding_box()['y']-1
   assert 'Жим штанги стоя' in page.locator('.guide-title').inner_text()
   page.locator('.guide-tabs button').nth(1).click()
   assert 'кисти' in page.locator('.paper-answer .msg-m').inner_text().lower()
   page.locator('.guide-expand').click()
   assert page.locator('.guide-large').bounding_box()['height']>=840
   page.locator('.guide-expand').click()
   ask('А как держать хват?');ready()
   assert page.locator('.guide-tabs [aria-pressed=true]').inner_text()=='Кисти'
   ask('Сколько подходов?')
   assert not page.locator('.paper-answer').last.locator('.guide-host').count()
   ask('Чем заменить?')
   assert page.locator('.paper-answer').last.locator('.guide-open').count()==2
   page.locator('.paper-answer').last.locator('.guide-open').first.click();ready()
   for bad in ['malformed','proto']:
    ask(bad)
    assert 'Не получилось' in page.locator('.msg-err').inner_text()
    assert page.locator('.ask-input').input_value()==bad

   page.evaluate("location.hash='settings'");page.locator('.guide-settings').wait_for()
   page.get_by_text('Скачать мою программу',exact=False).click()
   page.wait_for_function("()=>document.querySelector('.guide-settings [role=status]').textContent.includes('Готово')")
   page.get_by_text('Удалить скачанные ролики').click()
   page.wait_for_function("()=>document.querySelector('.guide-settings [role=status]').textContent.includes('0 из 58')")
   page.get_by_text('Скачать все',exact=False).click()
   page.wait_for_function("()=>document.querySelector('.guide-settings [role=status]').textContent.includes('58 из 58')",timeout=30000)
   page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
   ctx.set_offline(True)
   page.reload(wait_until='domcontentloaded');page.locator('.view-settings').wait_for()
   decoded=page.evaluate('''async () => {
    const cache=await caches.open("forge-guides-v32");
    const videos=(await cache.keys()).filter(req=>req.url.endsWith(".mp4"));
    const v=document.createElement("video");v.muted=true;v.playsInline=true;
    for(const req of videos){
      const src=URL.createObjectURL(await (await cache.match(req)).blob());
      await new Promise((ok,fail)=>{
        v.onloadeddata=()=>ok();
        v.onerror=()=>fail(new Error(req.url));
        v.src=src;v.load();
      });
      if(v.videoWidth!==600 || v.videoHeight!==720 || Math.abs(v.duration-4)>.01)throw Error(req.url);
      v.removeAttribute("src");v.load();URL.revokeObjectURL(src);
    }
    return videos.length;
   }''')
   assert decoded==58
   page.evaluate("location.hash='ask'");ask('Как правильно делать жим лёжа?');ready()
   assert 'Жим штанги лёжа' in page.locator('.guide-title').inner_text()
   page.set_viewport_size({'width':320,'height':568});page.wait_for_timeout(180);shot('small')
   assert page.locator('.chat').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   page.evaluate("FORGE_UI.state().ask='off';location.hash='ex/ohp'")
   page.locator('.guide-open').click();ready()
   assert not page.locator('.ask-link').count()
   assert not errors,errors
   print(engine,'guide chat, player, alternatives, all downloads and offline reload PASS',flush=True)
   ctx.close();browser.close()
finally:httpd.shutdown()
