"""Regression coverage for bounded entry, persistent keypad drafts, and warm-up skip.
Run from the project directory after building, or set FORGE_TEST_ROOT to a built tree.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        self.rfile.read(int(self.headers.get("content-length", 0)))
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"ok":true}')


directory = Path(os.environ.get("FORGE_TEST_ROOT", Path(__file__).resolve().parents[1]))
httpd = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=directory))
Thread(target=httpd.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{httpd.server_port}/"

try:
    with sync_playwright() as pw:
        for engine in os.getenv("ENGINES", "chromium webkit").split():
            executable = os.getenv("FORGE_WEBKIT_PATH" if engine == "webkit" else "FORGE_CHROME_PATH")
            browser = getattr(pw, engine).launch(headless=True, executable_path=executable)
            ctx = browser.new_context(viewport={"width": 390, "height": 844},
                                      is_mobile=True, has_touch=True, color_scheme="dark", reduced_motion="reduce")
            ctx.add_init_script('window.FORGE_ASK_URL=location.origin+"/mock";')
            page = ctx.new_page()
            page.set_default_timeout(10000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(base, wait_until="load")
            page.evaluate("""() => {
                const s=FORGE_UI.state(), p={sex:'m',age:30,height:180,weight:80,bodyfat:null,level:'int',goal:'hyp',
                    days:4,minutes:75,scheme:'auto',equipment:['bb','db','cable','machine','bw','kb'],limits:[],
                    redflags:[],emphasis:[],activity:'light',nutgoal:'recomp',meals:4,restrictions:[]};
                s.profile=p;s.program=FORGE.generateProgram({...p,legs:true,split:'auto'});
                s.nutrition=FORGE.generateNutrition({...p,goal:p.nutgoal,trainingDays:p.days});
                s.step='app';s.theme='dark';s.week=1;s.day=0;s.focus='ohp';s.askOk=3;
                s.program.days[0].exercises[0]={...s.program.days[0].exercises[0],id:"ohp",name:"Жим штанги стоя",
                    eq:["bb"],type:"comp",sets:3,reps:"6–10",cue:"Кор в напряжении"};
                localStorage.setItem('forge_v2',JSON.stringify(s));FORGE_UI.render();
            }""")

            if os.getenv("SHOTS"):
                page.locator(".cur").screenshot(path=os.path.join(os.environ["SHOTS"],engine+"-training.png"))
            def state():
                return page.evaluate("()=>FORGE_UI.state()")

            def warm():
                return state()["log"].get("1|0|ohp|w", {})

            def field(name):
                return page.locator(f'[data-fk="act-ohp-{name}"]')

            def press(value):
                page.locator(f'[data-fk="key-{value}"]').click()

            def value(name):
                return page.locator(f'[data-fk="slot-{name}"] .disp').inner_text()

            def dismiss():
                page.keyboard.press("Escape")
                page.wait_for_function("()=>!document.querySelector('.pad')")

            # A user-entered number appends when re-opening; previously suggested 20 is replaced.
            field("w").click()
            press(3); press(0)
            assert value("w") == "30"
            dismiss()
            assert warm()["w"] == 30
            field("w").click()
            press(2)
            assert value("w") == "302"
            press(5)
            assert value("w") == "302" and "500" in page.locator(".sheet-err").inner_text()
            press("clear"); press(5); press(0); press(0); press(0)
            assert value("w") == "500"
            page.get_by_role("button", name="Плюс 2,5").click()
            assert value("w") == "500"
            dismiss()
            assert warm()["w"] == 500
            page.locator('[data-fk="paper-w+"]').click()
            assert warm()["w"] == 500

            field("r").click()
            press("clear"); press(2); press(0); press(0); press(0)
            assert value("r") == "200"
            page.get_by_role("button", name="Плюс 1", exact=True).click()
            assert value("r") == "200"
            dismiss()
            page.locator('[data-fk="paper-r+"]').click()
            assert warm()["r"] == 200

            # Directly visible 3D action opens the guide without visiting details.
            page.locator(".cur-guide .guide-open").click()
            page.wait_for_function("()=>document.querySelector('.cur-guide video')?.readyState>=2")
            page.locator(".cur-guide .guide-hide").click()
            assert page.locator(".cur-guide .guide-open").is_visible()
            assert page.locator(".cur-guide video").count() == 0

            # Skipping the warm-up is not a recorded or resting set, including after reload.
            page.get_by_role("button", name="Пропустить разминку", exact=True).click()
            assert warm()["skipped"] and not warm()["done"]
            assert state()["session"] is None and state()["rest"] is None
            assert "подход 1" in page.locator('[data-fk="go-ohp"]').get_attribute("aria-label")
            assert "Пропущена" in page.locator(".set.skipped").inner_text()
            page.reload(wait_until="domcontentloaded")
            page.wait_for_function("()=>typeof FORGE_UI==='object'")
            assert warm()["skipped"]
            page.get_by_role("button", name="Восстановить разминку").click()
            assert not warm().get("skipped") and "разминку" in page.locator('[data-fk="go-ohp"]').get_attribute("aria-label")
            page.get_by_role("button", name="Пропустить разминку", exact=True).click()

            # A subsequent actual working set counts normally, the skip remains excluded.
            field("w").click()
            press("clear"); press(5); press(0)
            press("ret")
            press("clear"); press(1); press(0)
            press("ret")
            page.wait_for_function("()=>FORGE_UI.state().log['1|0|ohp|0']?.done")
            logged = state()
            assert logged["log"]["1|0|ohp|0"]["w"] == 50 and logged["log"]["1|0|ohp|0"]["r"] == 10
            assert logged["log"]["1|0|ohp|w"]["skipped"] and not logged["log"]["1|0|ohp|w"]["done"]
            assert logged["session"] and logged["rest"]
            assert logged["rest"]["next"]["title"] == "Подход 2"
            assert not errors, errors
            print(f"{engine}: bounded keypad and counters, append/clear, 3D action, warm-up skip/restore/reload PASS", flush=True)
            ctx.close()
            browser.close()
finally:
    httpd.shutdown()
