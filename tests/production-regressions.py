"""Regressions for cross-window saves, profile resets, guide variants and legacy plans."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os, json
from playwright.sync_api import sync_playwright


requests=[]
class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        data=json.loads(self.rfile.read(int(self.headers['content-length'])))
        body={"ok":True}
        if self.path=="/mock":
            requests.append(data)
            body={"a":"Тестовый ответ", "guides":[{"id":"close_grip_bench","focus":"elbow"}]}
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def log_message(self, *_):
        pass


def profile(page):
    page.evaluate("""() => {
        const s=FORGE_UI.state(), p={sex:'m',age:30,height:180,weight:80,level:'int',goal:'hyp',
            days:4,minutes:75,scheme:'auto',equipment:['bb','db','cable','machine','bw','kb'],limits:[],
            redflags:[],emphasis:[],activity:'light',nutgoal:'recomp',meals:4,restrictions:[]};
        s.profile=p; s.program=FORGE.generateProgram(p);
        s.program.days[0].exercises[0]=FORGE.exerciseById('ohp');
        s.nutrition=FORGE.generateNutrition({...p,goal:p.nutgoal,trainingDays:p.days});
        s.step='app'; s.askOk=3; s.restCfg={comp:0,iso:0,warm:0};
        s.seen=new Date(Date.now()+10800000).toISOString().slice(0,10)+'+';
        localStorage.setItem('forge_v2',JSON.stringify(s)); FORGE_UI.render();
    }""")


def test(browser, base):
    ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,reduced_motion="reduce")
    ctx.set_default_timeout(9000)
    ctx.add_init_script('window.FORGE_ASK_URL=location.origin+"/mock";')
    requests.clear()
    errors=[]
    def open_page():
        p=ctx.new_page()
        p.on("pageerror",lambda e: errors.append(str(e)))
        p.goto(base)
        return p
    page=open_page()
    page.wait_for_function("()=>JSON.parse(localStorage.forge_v2||'{}').seen")
    profile(page)
    other=open_page()
    other.locator(".cur").wait_for()
    page.get_by_role("button",name="Пропустить разминку",exact=True).click()
    page.locator('[data-fk="act-ohp-w"]').click()
    for k in ["clear",5,0,"ret","clear",1,0,"ret"]:
        page.locator(f'[data-fk="key-{k}"]').click()
    other.get_by_role("button",name="Питание",exact=True).click()
    other.wait_for_function("()=>FORGE_UI.state().log['1|0|ohp|0']?.done")
    assert other.locator(".view-food").count()==1
    page.reload()
    page.wait_for_function("()=>FORGE_UI.state().session && FORGE_UI.state().log['1|0|ohp|0']?.w===50")
    assert page.locator(".view-train").count()==1

    # Hold the write lock until both tabs have queued changes based on the same revision.
    page.evaluate("""()=>{navigator.locks.request("forge_v2",()=>new Promise(r=>window.releaseWrite=r))}""")
    page.wait_for_function("()=>!!window.releaseWrite")
    page.locator("#exercise-picker").select_option(index=1)
    other.get_by_role("button",name="Другое меню",exact=True).click()
    page.evaluate("window.releaseWrite()")
    other.wait_for_function("()=>document.querySelector('#toast').textContent.includes('другом окне')")
    assert other.evaluate("()=>FORGE_UI.state().nutI===0 && FORGE_UI.state().log['1|0|ohp|0'].done")
    assert page.evaluate("()=>JSON.parse(localStorage.forge_v2).focus===FORGE_UI.state().focus")

    def ask(p):
        p.evaluate("location.hash='ask'")
        p.locator(".ask-input").wait_for()
    ask(other)
    other.locator(".ask-input").fill("second window draft")
    ask(page)
    page.locator(".ask-input").fill("Как делать жим лёжа узким хватом? Покажи технику.")
    page.locator(".send").click()
    page.locator(".guide-title").wait_for()
    assert "Жим узким хватом" in page.locator(".guide-title").inner_text()
    assert "Локт" in page.locator(".guide-tabs [aria-pressed=true]").inner_text()
    page.locator(".ask-input").fill("unsent")
    def attach():
        page.evaluate("""async()=>{
            const file=new File([await(await fetch("icon-192.png")).blob()],"test.png",{type:"image/png"});
            const click=HTMLInputElement.prototype.click;
            HTMLInputElement.prototype.click=function(){
                if(this.type!=="file")return click.call(this);
                HTMLInputElement.prototype.click=click;
                const dt=new DataTransfer(); dt.items.add(file); this.files=dt.files;
                this.dispatchEvent(new Event('change'));
            };
        }""")
        page.get_by_role("button",name="Заменить фото" if page.locator(".att img").count() else "Добавить фото").click()
    attach()
    page.locator(".att img").wait_for()
    page.evaluate("""()=>{const Native=Image;window.Image=function(){
        const img=new Native();
        img.addEventListener("load",e=>{e.stopImmediatePropagation(); window.finishPhoto=()=>img.onload()});
        return img;
    }}""")
    attach()
    page.wait_for_function("()=>!!window.finishPhoto")
    page.evaluate("location.hash='settings'")
    page.get_by_role("button",name="Удалить все данные",exact=True).click()
    page.locator(".confirm .btn-primary").click()
    for p in (page,other):
        p.wait_for_function("()=>FORGE_UI.state().step==='welcome' && !!FORGE_UI.state().resetId")
    page.wait_for_function("()=>JSON.parse(localStorage.forge_v2).seen")
    page.evaluate("window.finishPhoto()")
    for p in (page,other):
        profile(p)
        ask(p)
        assert not p.locator(".ask-input").input_value() and not p.locator(".att img").count()
        assert not p.locator(".paper-answer").count()
    assert len(requests)==1

    page.evaluate("""()=>{const s=FORGE_UI.state();s.profile.limits=['knee'];s.profile.equipment=['bb'];
        s.program=FORGE.generateProgram(s.profile);s.day=1;s.week=3;s.focus='back_squat';location.hash='';FORGE_UI.render()}""")
    page.locator(".cur-title").wait_for()
    assert "на ящик" in page.locator(".cur-title").inner_text()
    assert not page.locator(".guide-open").count() and "пока нет видео" in page.locator(".cur").inner_text()
    page.locator(".cur-title").click()
    page.get_by_text("Спросить про упражнение").click()
    page.get_by_text("Как делать правильно?").click()
    page.locator(".paper-answer").wait_for()
    assert requests[-1]["ctx"]["exercise"]=="Присед со штангой на ящик" and not requests[-1]["ctx"]["guides"]
    assert not page.locator(".guide-host").count()
    ctx.set_offline(True)
    page.locator(".ask-input").fill("Как делать правильно?")
    page.locator(".send").click()
    page.locator(".paper-answer").nth(1).wait_for()
    assert "на ящик" in page.locator(".paper-answer").last.inner_text() and not page.locator(".guide-host").count()
    ctx.set_offline(False)

    page.evaluate("""()=>{const s=FORGE_UI.state(); location.hash='';
        for(const i of [1,3])s.program.days[i].exercises=[];
        s.week=7; s.day=1; s.sessions=[{week:7,day:0}];FORGE_UI.render();
    }""")
    page.locator(".cur-title").wait_for()
    assert page.evaluate("FORGE_UI.state().day")==2
    page.locator(".title-btn").click()
    assert page.locator(".picker [role=radio]").count()==2
    page.keyboard.press("Escape")
    page.evaluate("""()=>{const s=FORGE_UI.state();s.day=1;s.sessions.push({week:7,day:2});FORGE_UI.render()}""")
    assert page.evaluate("[FORGE_UI.state().week,FORGE_UI.state().day]")==[8,0]
    page.evaluate("""()=>{const s=FORGE_UI.state();s.day=1;s.sessions.push({week:8,day:0},{week:8,day:2});FORGE_UI.render()}""")
    assert "Цикл пройден" in page.locator("#app").inner_text()
    assert not errors,errors
    ctx.close()


server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        for engine in os.getenv("ENGINES","chromium webkit").split():
            path=os.getenv("FORGE_WEBKIT_PATH" if engine=="webkit" else "FORGE_CHROME_PATH")
            browser=getattr(pw,engine).launch(headless=True,executable_path=path)
            test(browser,f"http://127.0.0.1:{server.server_port}/")
            browser.close()
            print(engine,"tabs, stale writes, draft/photo wipe, guide selection, adjusted squat and legacy days PASS")
finally:
    server.shutdown()
