import asyncio, base64
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        # 1) Szene
        pg = await b.new_page(viewport={"width":267,"height":511}, device_scale_factor=2)
        await pg.goto("http://localhost:8092/wallpapers/torii/index.html?lang=de&p=%7B%22fontSize%22%3A8%7D")
        await pg.wait_for_timeout(4500)
        await pg.screenshot(path="scene.png")
        await pg.close()
        sc = base64.b64encode(open("scene.png","rb").read()).decode()
        font = "'DejaVu Sans Mono', monospace"
        # 2) Seitenbild mit Schriftzug
        pg = await b.new_page(viewport={"width":267,"height":511}, device_scale_factor=2)
        await pg.set_content(f"""<html><body style="margin:0;background:#0f0f10">
<div style="position:relative;width:267px;height:511px;overflow:hidden">
 <img src="data:image/png;base64,{sc}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
 <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,15,16,0) 52%,rgba(15,15,16,.85) 76%,#0f0f10 90%)"></div>
 <div style="position:absolute;left:26px;right:20px;bottom:38px;font-family:{font};color:#ececee">
   <div style="font-weight:700;font-size:25px;letter-spacing:.3px">ascii<span style="color:#e9be43">//</span>live</div>
   <div style="margin-top:8px;font-size:10.5px;color:#8c8c94;letter-spacing:.4px">live ascii wallpapers</div>
   <div style="margin-top:14px;width:28px;height:2px;background:#e9be43;border-radius:2px"></div>
 </div>
</div></body></html>""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path="side_534.png", clip={"x":0,"y":0,"width":267,"height":511})
        # 3) kleines Logo, transparent
        for px in (159, 58):
            pg2 = await b.new_page(viewport={"width":px,"height":px}, device_scale_factor=1)
            fs = px*0.34
            await pg2.set_content(f"""<html><body style="margin:0;background:transparent">
<div style="width:{px}px;height:{px}px;display:flex;align-items:center;justify-content:center;font-family:{font};font-weight:700;font-size:{fs}px;color:#ececee;letter-spacing:-.5px">a<span style="color:#e9be43">//</span></div></body></html>""")
            await pg2.screenshot(path=f"small_{px}.png", omit_background=True)
        await b.close()
asyncio.run(main())
