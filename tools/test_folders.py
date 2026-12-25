import asyncio
from playwright.async_api import async_playwright
INIT="""
window.showDirectoryPicker = async function(o){ var r = await navigator.storage.getDirectory(); return await r.getDirectoryHandle('dir-'+(o.id||'x'), {create:true}); };
"""
async def listdir(pg):
    return await pg.evaluate("""async()=>{var r=await navigator.storage.getDirectory();var out={};for await (const [n,h] of r.entries()){ if(h.kind==='directory'){out[n]=[];for await (const [m,g] of h.entries()) out[n].push(m);} } return out;}""")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':1300,'height':760})
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/FluidPlayer.html'); await pg.wait_for_timeout(800)
        await pg.click('#bset'); await pg.wait_for_timeout(900)
        await pg.click('.ni[data-pg=files]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/f0.png')
        await pg.click('#fl-tk [data-a=pick]'); await pg.wait_for_timeout(300)
        await pg.click('#fl-cv [data-a=pick]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/f1.png')
        await pg.click('#sclose'); await pg.wait_for_timeout(600)
        await pg.click('#blib'); await pg.wait_for_timeout(900)
        await pg.set_input_files('#lfile', ['/tmp/Krótki.wav']); await pg.wait_for_selector('#tks .tk'); await pg.wait_for_timeout(600)
        await pg.click('#tks .tk >> nth=0 >> .tkm'); await pg.click('#cm [data-a=edit]'); await pg.wait_for_timeout(300)
        await pg.set_input_files('#ffile','/tmp/cover1.png'); await pg.wait_for_selector('#wdlg:not([hidden])'); await pg.click('#wok'); await pg.wait_for_timeout(300); await pg.click('#fok'); await pg.wait_for_timeout(800)
        print('after import+cover', await listdir(pg))
        # reload: handles persist?
        await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.click('#bset'); await pg.wait_for_timeout(900); await pg.click('.ni[data-pg=files]'); await pg.wait_for_timeout(300)
        print('after reload:', await pg.inner_text('#fl-tk-d'), '|', await pg.inner_text('#fl-cv-d'))
        # scan: add a file straight into the folder, then scan
        await pg.evaluate("""async()=>{var r=await navigator.storage.getDirectory();var d=await r.getDirectoryHandle('dir-plr-tk');var f=await d.getFileHandle('Zespol - Z folderu.wav',{create:true});var w=await f.createWritable();var bl=await (await fetch('/../../tmp/x')).blob().catch(()=>null);await w.write(new Uint8Array(44+8000));await w.close();}""")
        await pg.click('#fl-tk [data-a=scan]'); await pg.wait_for_timeout(1200)
        print('scan toast:', await pg.inner_text('#toast'))
        await pg.screenshot(path='/tmp/f2.png')
        print('errors',errs); await b.close()
asyncio.run(main())
