// Keep the original Pages worker and its save fingerprint isolated from the new chapter.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root='.pages-dist/', out=root+'night/';
await mkdir(out+'art',{recursive:true});
const result=await build({entryPoints:{night:'src/night/client.ts',engine:'src/night/worker.ts'},
 outdir:out,bundle:true,platform:'browser',target:'es2022',format:'esm',minify:true,metafile:true,
 plugins:[{name:'night-worker',setup(builder){builder.onResolve({filter:/(^|\/)proxy-detection\.js$/},()=>({path:process.cwd()+'/src/web/browser-proxy-detection.ts'}))}}]});
if(Object.keys(result.metafile.inputs).some(k=>/src\/(cli\/|web\/(server|checkpoints)\.ts)/.test(k)))throw Error('Unexpected Node dependency');
const hash=createHash('sha256');
for(const name of (await readdir('src/night/art')).sort()){
 if(!/^[a-z-]+\.webp$/.test(name))throw Error('Unexpected asset');
 await copyFile('src/night/art/'+name,out+'art/'+name);
 hash.update(name).update(await readFile(out+'art/'+name));
}
await writeFile(out+'night.css',(await readFile('src/night/night.css','utf8'))+'\n'+await readFile('src/night/felt.css','utf8'));
const template=await readFile('src/night/index.html','utf8');
hash.update(template);
for(const file of ['night.css','night.js','engine.js'])hash.update(await readFile(out+file));
const version=hash.digest('hex').slice(0,16);
await writeFile(out+'index.html',template.replace('./night.js','./night.js?v='+version).replace('./night.css','./night.css?v='+version));
await writeFile(out+'build.json',JSON.stringify({version,save:'white-shirt/1'}));
// Discoverable from both layouts of the classic lobby. No changes to a live table.
const legacy=await readFile(root+'index.html','utf8');
if(!legacy.includes('id="new-story"')){
 await writeFile(root+'index.html',legacy.replace('</body>','<a id="new-story" href="./night/">♦　新章 · 白衬衫　›</a></body>'));
 await writeFile(root+'pixel-table.css','\n#new-story{display:none}body:has(.mobile-home,.lobby):not(.at-table):not(:has(dialog[open])) #new-story{display:inline-flex;align-items:center;justify-content:center;min-height:44px;font-size:14px;text-decoration:none;color:#ffdc9e;border:1px solid #dcb784;background:#211a31f5;padding:0 12px;box-shadow:3px 3px #150f20;position:fixed;z-index:5;bottom:20px;right:18px}.mobile-ui:has(.mobile-home) #new-story{top:calc(env(safe-area-inset-top) + 8px)!important;bottom:auto!important;left:10px;right:auto!important;font-size:13px!important;padding:0 8px!important}\n',{flag:'a'});
}
console.log('Night • '+version);
