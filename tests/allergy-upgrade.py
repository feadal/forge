"""Existing-install regression: old shellfish setting, guide cache and training history."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory
import shutil
import os, subprocess, re
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
new_cache=int(re.search(r":v(\d+)",(root/"sw.js").read_text()).group(1))
old_commit=os.getenv("FORGE_OLD_COMMIT","f102ace")
old = {path: subprocess.check_output(["git", "show", old_commit+":"+path], cwd=root)
       for path in ("index.html", "sw.js")}
old_cache=int(re.search(rb":v(\d+)",old["sw.js"]).group(1))
temporary=TemporaryDirectory(prefix="forge-upgrade-")
stage=Path(temporary.name)
for name in ("manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","apple-touch-icon-180.png","favicon.svg","favicon-64.png"):
    shutil.copyfile(root/name,stage/name)
shutil.copytree(root/"guides",stage/"guides")
def stage_version(legacy):
    for name in old:
        (stage/name).write_bytes(old[name] if legacy else (root/name).read_bytes())
        if legacy: os.utime(stage/name,(1700000000,1700000000))

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
    def do_POST(self):
        self.rfile.read(int(self.headers.get("content-length",0)))
        self.send_response(200);self.send_header("Content-Type","application/json")
        self.end_headers();self.wfile.write(b'{"ok":true}')

class Server(ThreadingHTTPServer):
    request_queue_size=64

httpd = Server(("127.0.0.1",0),partial(Handler,directory=stage))
Thread(target=httpd.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{httpd.server_port}/"
history_keys=["log","past","sessions","week","day","program"]
fish_ids={"cod","salmon","mackerel","tuna_can","shrimp"}
try:
    with sync_playwright() as pw:
        for engine in os.getenv("ENGINES","chromium webkit").split():
            stage_version(True)
            browser=getattr(pw,engine).launch(headless=True,executable_path=os.getenv("FORGE_WEBKIT_PATH" if engine=="webkit" else "FORGE_CHROME_PATH"))
            ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,color_scheme="dark",reduced_motion="reduce")
            ctx.add_init_script('window.FORGE_ASK_URL=location.origin+"mock";')
            page=ctx.new_page();page.set_default_timeout(30000)
            errors=[];page.on("pageerror",lambda e: errors.append(str(e)))
            page.goto(base)
            page.wait_for_function("()=>navigator.serviceWorker.controller!==null")
            page.evaluate("""() => {
                const s=FORGE_UI.state(), p={sex:'m',age:30,height:180,weight:80,bodyfat:null,level:'int',goal:'maintain',
                    days:4,minutes:75,scheme:'auto',equipment:['bb','db','cable','machine','bw','kb'],limits:[],
                    redflags:[],emphasis:[],activity:'light',nutgoal:'maintain',meals:4,restrictions:['shellfish']};
                s.profile=p;s.program=FORGE.generateProgram({...p,legs:true,split:'auto'});
                s.nutrition=FORGE.generateNutrition({...p,goal:p.nutgoal,trainingDays:p.days,trainingMinutes:p.minutes});
                s.step='app';s.theme='dark';s.week=1;s.day=0;s.focus='ohp';s.askOk=3;s.restCfg={comp:0,iso:0,warm:0};
                s.program.days[0].exercises[0]={...s.program.days[0].exercises[0],id:"ohp",name:"Жим штанги стоя",
                    eq:["bb"],type:"comp",sets:3,reps:"6–10",cue:"Кор в напряжении"};
                localStorage.setItem('forge_v2',JSON.stringify(s));FORGE_UI.render();
            }""")
            def state():return page.evaluate("()=>FORGE_UI.state()")
            def click(t):page.get_by_role("button",name=t,exact=True).click()
            def food():
                page.evaluate("location.hash=''")
                click("Питание")
                page.locator(".view-food").wait_for()
            def cache_v(v):
                page.wait_for_function("async v=>(await caches.keys()).includes('forge-shell:/:v'+v)",arg=v)
            cache_v(old_cache)
            page.get_by_role("button",name="Пропустить разминку",exact=True).click()
            page.locator('[data-fk="act-ohp-w"]').click()
            def press(value):page.locator(f'[data-fk="key-{value}"]').click()
            press("clear");press(5);press(0);press("ret");press("clear");press(1);press(0);press("ret")
            page.wait_for_function("()=>FORGE_UI.state().log['1|0|ohp|0']?.done")
            page.evaluate("location.hash='settings'");page.locator(".guide-settings").wait_for()
            page.get_by_text("Скачать мою программу",exact=False).click()
            page.wait_for_function("()=>document.querySelector('.guide-settings [role=status]').textContent.includes('Готово')",timeout=30000)
            assert page.evaluate("async()=>!!(await (await caches.open('forge-guides-v32')).match(location.origin+'/guides/v32/ohp.mp4'))")
            food()
            assert ("без морепродуктов" if old_cache==30 else "без ракообразных и моллюсков") in page.locator(".head-sub").inner_text()
            for _ in range(2):click("Другое меню")
            assert state()["nutI"]==2
            assert any(i["id"]=="tuna_can" for m in state()["nutrition"]["day"]["meals"] for i in m["items"])
            before={k:state()[k] for k in history_keys}

            stage_version(False)
            page.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)")
            cache_v(new_cache)
            page.wait_for_function("async v=>!(await caches.keys()).includes('forge-shell:/:v'+v)",arg=old_cache)
            page.wait_for_function("async()=>{const r=await navigator.serviceWorker.getRegistration();return r?.active?.state==='activated'&&!r.installing&&!r.waiting;}")
            page.wait_for_function("""async v=>{const n='forge-shell:/:v'+v; if(!(await caches.keys()).includes(n))return false; const c=await caches.open(n);const r=await c.match(location.origin+'/index.html');return r&&(await r.text()).includes(v>=32?'exercise-constructor':'allergy-clarification')}""",arg=new_cache)
            # Open a new page under the same browser storage; leave the previous
            # page intact until the context closes to avoid WebKit runner hangs.
            page=ctx.new_page();page.set_default_timeout(12000);page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(base,wait_until="domcontentloaded")
            page.locator(".allergy-clarification").wait_for()
            assert "без ракообразных и моллюсков" in page.locator(".head-sub").inner_text()
            assert state()["profile"]["restrictions"]==["shellfish"]
            if new_cache>=32: assert state()["swaps"]=={}
            for width in (320,390):
                page.set_viewport_size({"width":width,"height":844})
                assert page.locator(".allergy-clarification").is_visible()
                assert page.locator(".allergy-clarification").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            # Verify same installation can reopen offline before changing its choices.
            ctx.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            page.locator(".allergy-clarification").wait_for()
            page.evaluate("location.hash='ex/ohp'")
            page.locator(".guide-open").click()
            page.wait_for_function("()=>document.querySelector('.guide-stage video')?.readyState>=2")
            food()
            click("Проверить ограничения")
            assert page.get_by_text("Рыба исключается отдельно.",exact=True).is_visible()
            assert page.get_by_role("button",name="Ракообразные и моллюски",exact=True).get_attribute("aria-pressed")=="true"
            assert page.get_by_role("button",name="Рыба",exact=True).get_attribute("aria-pressed")=="false"
            click("Отмена");page.locator(".view-settings").wait_for()
            food();assert state()["profile"]["restrictions"]==["shellfish"]
            click("Проверить ограничения");click("Рыба");click("Сохранить");page.locator(".view-settings").wait_for()
            food();assert set(state()["profile"]["restrictions"])=={"shellfish","fish"}
            assert page.locator(".allergy-clarification").count()==0
            for _ in range(5):
                assert not any(i["id"] in fish_ids for m in state()["nutrition"]["day"]["meals"] for i in m["items"])
                click("Другое меню")
            assert {k:state()[k] for k in history_keys}==before
            assert not errors,errors
            print(engine,f"shell v{old_cache} -> v{new_cache}, same install, history, offline guide and independent fish exclusion PASS",flush=True)
            ctx.close();browser.close()
finally:
    httpd.shutdown();temporary.cleanup()
