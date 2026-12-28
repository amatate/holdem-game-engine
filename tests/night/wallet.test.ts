import { expect, it } from 'vitest';
import { accepts } from '../../src/night/model.js';
import { open, valid, type Save } from '../../src/night/session.js';
import { decodeSave, encodeSave } from '../../src/night/storage.js';

async function journey(keys:string[],seed='reader11-2',schema:Save['schema']='white-shirt/2'){
  const save:Save={schema,seed,keys:[],label:'零钱'};
  const game=await open(save);
  expect(game.snapshot().book).toMatchObject({cash:600,wallet:[]});
  const choices=[...keys,'go','fair','deal','skip','watch','pass','wait','alone','after-alone'];
  for(let i=0;i<300;i++){
    const {book,page}=game.snapshot();
    expect(book.cash).toBe(book.wallet!.at(-1)?.balance??600);
    if(page.kind==='scene'&&page.end&&!accepts(page,'after-alone')){
      const copy=decodeSave(encodeSave(save))!;
      expect(copy).toEqual(save);
      expect(valid({...copy,wallet:book.wallet})).toBe(false);
      expect((await open(copy)).snapshot()).toEqual(game.snapshot());
      return {save,book};
    }
    const options=page.kind==='table'?(page.cash?keys.concat(['leave','fold','check']):['leave','fold','check']):choices;
    const key=options.find(k=>accepts(page,k))??page.choices[0]![0];
    await game.step(key);
    save.keys.push(key);
  }
  throw Error('未到结尾');
}

it('从招牌到豆花逐笔核对，收盒子前读档仍有带入，实收和报销仅入账一次',async()=>{
  const {save,book}=await journey(['eat','buy','old','veto','shift','pay','in','box','press','cash-out','take','report','bowl']);
  expect(book).toMatchObject({cash:603,debt:2850,epilogue:'睡到自然醒'});
  expect(book.wallet).toEqual([
    {day:1,label:'买回「凯」字',delta:-8,balance:592},
    {day:2,label:'赎回白衬衫',delta:-25,balance:567},
    {day:2,label:'预付沈霁改衣费',delta:-200,balance:367},
    {day:3,label:'收桌加班费',delta:90,balance:457},
    {day:5,label:'垫付行李托运费',delta:-60,balance:397},
    {day:5,label:'南桥 · 换筹码',delta:-300,balance:97,type:'buyin'},
    {day:5,label:'南桥 · 收回余筹',delta:300,balance:397,type:'cashout'},
    {day:5,label:'阿凯还款',delta:150,balance:547},
    {day:7,label:'报销行李托运费',delta:60,balance:607},
    {day:8,label:'豆花一碗',delta:-4,balance:603},
  ]);
  const prior=await open({...save,keys:save.keys.slice(0,save.keys.indexOf('cash-out'))});
  expect(prior.snapshot().book.wallet).toEqual(book.wallet!.slice(0,6));
  await prior.step('cash-out');
  await expect(prior.step('cash-out')).rejects.toThrow();
  expect(prior.snapshot().book.wallet).toEqual(book.wallet!.slice(0,7));
  const meal=await open({...save,keys:save.keys.slice(0,save.keys.lastIndexOf('bowl'))});
  await meal.step('noodles');
  expect(meal.snapshot().book.wallet).toEqual(book.wallet!.slice(0,-1));
});

it('不够带入、没报销、自己煮面，练习分和响纸不记现金',async()=>{
  const {book}=await journey(['bed','new','veto','trick','save','pay','out','quiet','noodles']);
  expect(book).toMatchObject({cash:260,debt:0,gifts:2});
  expect(book.wallet).toEqual([
    {day:2,label:'买新衬衫',delta:-80,balance:520},
    {day:2,label:'预付沈霁改衣费',delta:-200,balance:320},
    {day:5,label:'垫付行李托运费',delta:-60,balance:260},
  ]);
});

it.each([
  {schema:'white-shirt/1',seed:'cash-5',stack:0},
  {schema:'white-shirt/2',seed:'cash-1',stack:602},
] as const)('$schema · 离桌确实收回 $stack，也记录输光时的零，欠条不算现金',async({schema,seed,stack})=>{
  const {book}=await journey(['bed','fix','shift','ride','in','allIn','owe','quiet','noodles'],seed,schema);
  expect(book.debt).toBe(3000);
  expect(book.games.find(g=>g.cash)?.net).toBe(stack-300);
  expect(book.wallet).toEqual([
    {day:2,label:'拼改旧衬衫',delta:-10,balance:590},
    {day:3,label:'收桌加班费',delta:90,balance:680},
    {day:5,label:'南桥 · 换筹码',delta:-300,balance:380,type:'buyin'},
    {day:5,label:'南桥 · 收回余筹',delta:stack,balance:380+stack,type:'cashout'},
  ]);
});
