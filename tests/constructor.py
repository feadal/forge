"""Mobile constructor: once, cycle, restore, immutable logged sets and offline."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from functools import partial
import os
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_POST(self):
        self.rfile.read(int(self.headers.get("content-length",0)))
        self.send_response(200);self.send_header("Content-Type","application/json")
        self.end_headers();self.wfile.write(b'{"ok":true}')
root=Path(os.environ.get("FORGE_TEST_ROOT",Path(__file__).resolve().parents[1]))
httpd=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=root))
Thread(target=httpd.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{httpd.server_port}/"
try:
    with sync_playwright() as pw:
        for engine in os.getenv("ENGINES","chromium webkit").split():
            browser=getattr(pw,engine).launch(headless=True,executable_path=os.getenv("FORGE_WEBKIT_PATH" if engine=="webkit" else "FORGE_CHROME_PATH"))
            ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,color_scheme="light",reduced_motion="reduce")
            ctx.add_init_script('window.FORGE_ASK_URL=location.origin+"mock";')
            page=ctx.new_page();page.set_default_timeout(12000)
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(base)
            page.evaluate("""() => {
                const s=FORGE_UI.state(), p={sex:'m',age:30,height:180,weight:80,bodyfat:null,level:'int',goal:'hyp',
                    days:4,minutes:75,scheme:'auto',equipment:['bb','db','cable','machine','bw','kb'],limits:['knee'],
                    redflags:[],emphasis:[],activity:'light',nutgoal:'recomp',meals:4,restrictions:[]};
                s.profile=p;s.program=FORGE.generateProgram({...p,legs:true,split:'auto'});
                s.program.days[0].name='Низ А';s.program.days[0].exercises=['hip_thrust','leg_press','standing_calf'].map(FORGE.exerciseById);
                s.nutrition=FORGE.generateNutrition({...p,goal:p.nutgoal,trainingDays:p.days});
                s.step='app';s.theme='light';s.week=3;s.day=0;s.focus='hip_thrust';s.askOk=3;
                s.restCfg={comp:0,iso:0,warm:0};
                s.log={'2|0|hip_thrust|0':{done:true,w:60,r:10,at:1},'4|0|hip_thrust|0':{done:true,w:70,r:10,at:2}};
                localStorage.setItem('forge_v2',JSON.stringify(s));FORGE_UI.render();
            }""")
            def click(t):page.get_by_role("button",name=t,exact=True).click()
            def state():return page.evaluate("()=>FORGE_UI.state()")
            def pick(id):page.locator('[data-fk="swap-option-'+id+'"]').click()
            def apply():page.locator('[data-fk="swap-apply"]').click()
            def open_swap():page.locator('[data-fk="swap-current"]').click()
            def press(v):page.locator(f'[data-fk="key-{v}"]').click()
            def shot(n):
                if os.getenv("SHOTS"):page.screenshot(path=os.path.join(os.environ["SHOTS"],engine+"-"+n+".png"))
            original=state()["program"];history=state()["log"]
            open_swap()
            assert page.locator('[data-fk="swap-option-rdl"]').count()==1
            assert not page.locator('[data-fk="swap-option-kb_reverse_lunge"]').count()
            assert not page.locator('[data-fk="swap-option-leg_press"]').count()
            assert not page.locator('[data-fk="swap-option-hack_squat"]').count()
            shot("alternatives")
            page.locator('[data-fk="swap-scope-once"]').click();pick("rdl")
            assert "3 × 6–10 → 4 × 6–10" in page.locator(".swap-preview").inner_text()
            shot("selected");page.locator(".swap-preview").scroll_into_view_if_needed();shot("preview")
            apply()
            assert list(state()["swaps"])==["3|0|0"]
            assert state()["swaps"]["3|0|0"]["x"]["sets"]==4
            assert "Румынская тяга" in page.locator(".cur-title").inner_text()
            assert state()["log"]==history and state()["program"]==original
            # The replacement has its own guide, rest and weight; no old exercise records are copied.
            page.locator(".cur-guide .guide-open").click()
            page.wait_for_function("()=>document.querySelector('.cur-guide video')?.readyState>=2")
            page.locator(".cur-guide .guide-hide").click()
            page.reload(wait_until="domcontentloaded")
            assert "Румынская тяга" in page.locator(".cur-title").inner_text()
            open_swap();page.locator('[data-fk="swap-scope-once"]').click();pick("hip_thrust");apply()
            assert not state()["swaps"] and "Ягодичный мост" in page.locator(".cur-title").inner_text()
            # Constructor is also accessible directly from the program cards.
            page.evaluate("location.hash='program'");page.locator('[data-fk="swap-0-0"]').click()
            pick("rdl");assert "Неделя 4" not in page.locator(".swap-preview").inner_text()
            apply()
            assert set(state()["swaps"])=={f"{w}|0|0" for w in [3,5,6,7,8]}
            assert state()["program"]==original and state()["log"]==history
            assert "Румынская тяга" in page.locator('[data-fk="swap-0-0"]').inner_text()
            page.locator(".view-program .head-nav button").click()
            page.locator(".cur-title").wait_for()
            # Complete a real set on the replacement, then try changing it again.
            page.evaluate("FORGE_UI.state().restCfg.comp=90")
            click("Пропустить разминку")
            page.locator('[data-fk="act-rdl-w"]').click()
            press("clear");press(4);press(0);press("ret");press("clear");press(1);press(0);press("ret")
            page.wait_for_function("()=>FORGE_UI.state().log['3|0|rdl|0']?.done")
            logged=state()["log"];rest_before=state()["rest"];session_before=state()["session"]
            assert rest_before and rest_before["key"]=="3|0|rdl|0"
            assert logged["3|0|rdl|0"]["w"]==40
            open_swap()
            assert page.locator('[data-fk="swap-scope-once"]').is_disabled()
            pick("kb_bridge")
            assert all("Неделя 3" not in t for t in page.locator(".swap-preview-row").all_inner_texts())
            apply()
            assert state()["swaps"]["3|0|0"]["x"]["id"]=="rdl"
            assert state()["swaps"]["5|0|0"]["x"]["id"]=="kb_bridge"
            assert state()["log"]==logged
            # Replacing an unstarted different exercise during rest cannot
            # cancel the rest countdown or mutate the active session.
            page.locator("#exercise-picker").select_option("leg_press")
            open_swap();page.locator('[data-fk="swap-scope-once"]').click();pick("back_squat");apply()
            assert state()["rest"]["key"]==rest_before["key"] and state()["rest"]["end"]==rest_before["end"]
            assert state()["session"]==session_before and state()["log"]==logged
            assert "на ящик" in page.locator(".cur-title").inner_text()
            page.locator("#exercise-picker").select_option("rdl")
            page.set_viewport_size({"width":320,"height":568})
            open_swap();assert page.locator(".exercise-constructor").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            assert page.locator(".constructor-scroll").bounding_box()["y"]+page.locator(".constructor-scroll").bounding_box()["height"]<=page.locator(".swap-actions").bounding_box()["y"]+1
            click("Отмена")
            # After offline reopen the existing history and all stored choices remain.
            page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            ctx.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            assert state()["log"]==logged and state()["swaps"]["5|0|0"]["x"]["id"]=="kb_bridge"
            assert "Румынская тяга" in page.locator(".cur-title").inner_text()
            open_swap();assert page.locator(".swap-options").count()==1
            assert not errors,errors
            print(engine,"constructor once/cycle/restore, restrictions, historical records, 3D, mobile and offline PASS",flush=True)
            ctx.close();browser.close()
finally:httpd.shutdown()
