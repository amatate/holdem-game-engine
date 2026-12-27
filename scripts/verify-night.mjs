// Replay the public Worker and an otherwise identical, unspecialized bundle
// side by side. Both the private evaluator's isolation and the exact command
// trace matter: a save consists of the seed and the decisions, no snapshots.
import { build } from 'esbuild';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const {version}=JSON.parse(await readFile('.pages-dist/night/build.json','utf8'));
assert.match(version,/^[0-9a-f]{16}$/);
const reference = await build({
  entryPoints:['src/night/worker.ts'], bundle:true, write:false, format:'esm',
  target:'es2022', platform:'browser', minify:true, metafile:true, define:{__NIGHT_BUILD__:JSON.stringify(version)},
  plugins:[{name:'public-proxy',setup(b){
    b.onResolve({filter:/(^|\/)proxy-detection\.js$/},()=>({path:resolve('src/web/browser-proxy-detection.ts')}));
  }}],
});
assert.ok(!reference.metafile.inputs['src/night/sample-rank.ts']);

async function bind(source){
  let last;
  globalThis.self={postMessage(output){last=output;}};
  await import(source);
  const port=globalThis.self;
  return async data=>{
    globalThis.self=port;
    last=undefined;
    await port.onmessage({data});
    return last;
  };
}
const original=await bind('data:text/javascript;base64,'+Buffer.from(reference.outputFiles[0].contents).toString('base64'));
const optimized=await bind(new URL('../.pages-dist/night/engine.js',import.meta.url));
const fixture=JSON.parse(await readFile('tests/fixtures/white-shirt-v1.json','utf8'));
const saves=fixture.cases.map(c=>c.save);
for(const path of process.argv.slice(2))saves.push(JSON.parse(await readFile(path,'utf8')));
// A stale open tab must not be able to commit with an engine that
// belongs to a different deployment. Legacy tabs send no version.
for(const wrong of [undefined,'previous']){
 const refused=await optimized({version:wrong,save:saves[0]});
 assert.deepEqual(refused,{version,error:true});
}
let count=0;
for(const save of saves){
  const commands=[{version,save:{...save,keys:[]}},...save.keys.map((key,count)=>({key,count}))];
  for(const [index,data] of commands.entries()){
    const a=structuredClone(await original(data));
    const b=await optimized(data);
    const label=save.label+' / decision '+index;
    assert.equal(a?.version,version,label);
    assert.equal(a?.count,index,label);
    assert.ok(isDeepStrictEqual(a,b),label+' differs between Workers');
    count++;
  }
}
console.log('Night • '+saves.length+' replays • '+count+' matching Worker responses');
