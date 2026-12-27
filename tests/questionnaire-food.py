"""Fresh questionnaire + component energy and food filters, in Chromium and WebKit."""
import os, re
from threading import Thread
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length",0)))
        self.send_response(200);self.send_header("Content-Type","application/json");self.end_headers();self.wfile.write(b'{"ok":true}')
httpd=ThreadingHTTPServer(("127.0.0.1",0),Handler)
Thread(target=httpd.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{httpd.server_port}"
try:
 with sync_playwright() as pw:
  for name in os.getenv("ENGINES","chromium webkit").split():
   browser=getattr(pw,name).launch(headless=True,executable_path=os.getenv("FORGE_WEBKIT_PATH") if name=="webkit" else None)
   ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,color_scheme="dark",reduced_motion="reduce")
   ctx.add_init_script('window.FORGE_ASK_URL=location.origin+"/mock";')
   page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
   page.goto(base+"/index.html")
   def click(t):page.get_by_role("button",name=t,exact=True).click()
   def radio(t):page.get_by_role("radio",name=re.compile(t)).click()
   def heading(t):assert page.locator(".wiz-title").inner_text()==t
   def next():click("Дальше")
   def shot(label,selector=None):
    if os.getenv("SHOTS"):
     path=os.path.join(os.environ["SHOTS"],name+"-"+label+".png")
     if selector:page.locator(selector).screenshot(path=path)
     else:page.screenshot(path=path)
   click("Пройти анкету");heading("О себе");radio("Мужской")
   page.locator("#f-age").fill("30");page.locator("#f-height").fill("180");page.locator("#f-weight").fill("80");next()
   heading("Опыт тренировок");radio("Средний")
   heading("Цель");page.locator('[data-fk="goal-hyp"]').click();page.locator('[data-fk="goal-str"]').click()
   assert page.evaluate("FORGE_UI.state().draft.goal")=="hybrid"
   assert page.locator('[data-fk="goal-hyp"]').get_attribute("aria-pressed")=="true"
   assert page.locator('[data-fk="goal-str"]').get_attribute("aria-pressed")=="true"
   page.locator('[data-fk="goal-cut"]').click();assert page.evaluate("FORGE_UI.state().draft.goal")=="cut"
   page.locator('[data-fk="goal-hyp"]').click();page.locator('[data-fk="goal-str"]').click()
   shot("goals");next()
   heading("Сколько тренируешься");radio("^4$");page.locator("#f-minutes").fill("50000");next()
   assert page.locator("#e-minutes").is_visible()
   page.locator("#f-minutes").fill("55");shot("duration");next()
   heading("Схема");radio("Подобрать за меня");next()
   heading("Что есть в зале");next()
   heading("Здоровье")
   assert page.evaluate('getComputedStyle(document.querySelector(".wiz-head"),"::after").content')=="none"
   # Header and heading never overlap in the initial layout.
   shot("health")
   assert page.evaluate('''()=>{const h=document.querySelector(".wiz-head").getBoundingClientRect(),t=document.querySelector(".wiz-title"),b=t.getBoundingClientRect();return h.bottom<=b.top+parseFloat(getComputedStyle(t).paddingTop)+1;}''')
   next();heading("Вне зала");radio("Много хожу")
   page.locator("#f-dailySteps").fill("11000");next()
   heading("Что нельзя в еде");click("Кунжут");click("Моллюски");click("Пшеница")
   page.get_by_text("Исключить конкретные продукты",exact=True).click()
   page.locator(".food-search").fill("банан");click("Банан")
   assert "no:banana" in page.evaluate("FORGE_UI.state().draft.restrictions")
   shot("restrictions")
   click("Собрать программу")
   page.get_by_role("button",name="Питание",exact=True).click()
   page.locator(".expense-card").wait_for()
   s=page.evaluate("FORGE_UI.state()")
   assert s["profile"]["goal"]=="hybrid" and s["profile"]["minutes"]==55 and s["profile"]["dailySteps"]==11000
   e=s["nutrition"]["energy"]
   assert e["neatSource"]=="steps" and sum(e["components"].values())==e["tdee"]
   assert e["trainingMinutes"]==55
   assert not any(i["id"]=="banana" for m in s["nutrition"]["day"].get("meals",[]) for i in m["items"])
   assert page.locator(".expense-line").count()==4
   shot("expense",".expense-card")
   page.get_by_text("Как рассчитано",exact=True).click()
   assert "не показания телефона" in page.locator(".expense-detail").inner_text().lower()
   click("Настроить")
   page.locator(".view-food-details").wait_for()
   assert page.locator(".expense-card").count()==1
   # Upgrade from a previous cached nutrition estimate without rewriting profile/history.
   page.evaluate('''() => {const s=FORGE_UI.state();delete s.nutrition.energy.components;s.log={"1|0|ohp|0":{done:true,w:30,r:8}};FORGE_UI.render();}''')
   assert page.evaluate("FORGE_UI.state().nutrition.energy.components!==undefined")
   assert page.evaluate('FORGE_UI.state().log["1|0|ohp|0"].w')==30
   # Under-18 display does not present an adult caloric goal.
   page.evaluate('''() => {const s=FORGE_UI.state();s.profile.age=16;delete s.nutrition.energy.components;FORGE_UI.render();}''')
   assert page.get_by_text("Питание в период роста",exact=True).is_visible()
   assert page.locator(".expense-card").count()==0
   assert not errors,errors
   print(name,"questionnaire, goals, custom time, header, restrictions, TDEE, legacy migration and minor-safe view PASS",flush=True)
   ctx.close();browser.close()
finally:httpd.shutdown()
