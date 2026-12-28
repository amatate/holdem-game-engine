import { expect, it } from 'vitest';
import { paragraphs, transcript } from '../../src/night/direction.js';
import { accepts, type Scene } from '../../src/night/model.js';
import { open, type SaveSchema } from '../../src/night/session.js';

// Fixed inputs through Saturday. The short path skips the practice tables
// and declines the buy-in, so nobody has prior evidence for the room game.
type Route={
 schema?:SaveSchema;
 search?:'hat'|'bride'|'bird';
 shift?:boolean;
 booked?:boolean;
 trust?:'meeting'|'hint'|'hide';
 girl?:'face'|'promise';
 room?:'pass'|'ahead'|'won';
};
async function read({schema='white-shirt/2',search='bride',shift=false,booked=true,
 trust='hide',girl='promise',room='pass'}:Route){
 const seed=room==='won'?'rent-duel-8':'rent-duel-0';
 const keys=[
  'go go go run go go go go go fair deal fold leave go bed go',
  'go go go go go old go go go offer go go go go tie go go skip go ask go',
  'go go go go go go',search,'go go go go go tell go go',shift?'shift go go':'trick go go go save',
  'me go go',booked?'yes':'no','go',
  'go go go go go go go lin go go go watch go go go why go go',
  'go go go pay go go go go ask go go follow go go go go out go go go go go go show go go go go go go no go keep',
  'go go go go go go go',trust,'go go',girl,'go go go go go go go go back go go go go',
  room==='pass'?'pass go':room==='won'?'duel call check check check leave go go':'duel raise:100 leave go go',
  'wait go go',...(booked?['go go']:[]),
 ].join(' ').split(' ');
 const pages:{day:number;page:Scene}[]=[];
 const game=await open({schema,seed,keys,label:'第六把椅子'},undefined,({book,page})=>{
  if(page.kind==='scene')pages.push({day:book.night,page});
 });
 const {book}=game.snapshot();
 expect(book.night).toBe(7);
 const day=(n:number)=>pages.filter(x=>x.day===n).map(x=>x.page);
 const lines=(n:number)=>day(n).map(transcript).join('\n');
 const speakers=(p:Scene)=>paragraphs(p).map(r=>r.speaker);
 return {book,day,lines,speakers};
}

it.each([
 {search:'hat',roles:['祝铃','','祝铃']},
 {search:'bird',roles:['祝铃','']},
 {search:'bride',roles:['祝铃','','新娘']},
] as const)('喜宴选 $search 后直接去加班，仍能认出毛豆和各段说话的人',async({search,roles})=>{
 const {day,lines,speakers}=await read({search,shift:true});
 const wedding=day(3),choice=wedding.findIndex(p=>accepts(p,search));
 expect(choice).toBeGreaterThan(0);
 expect(wedding.slice(0,choice).map(transcript).join('')).toMatch(/祝铃　“毛豆.+白鸽/s);
 expect(speakers(wedding[choice+1]!)).toEqual(roles);
 expect(lines(3)).toContain('新娘妈妈 · 电话　');
 expect(lines(3)).toContain('伴郎　“师傅');
 expect(lines(3)).toContain('祝铃　帮毛豆');
 expect(lines(4)).toContain('阿凯 · 语音　“南桥，明晚，带三百');
});

it.each(['white-shirt/1','white-shirt/2'] as const)('原输入仍能走到周日，六个人挤一桌和错过演出的来由都可回读 · %s',async schema=>{
 const {book,day,lines,speakers}=await read({schema});
 expect(lines(2)).toContain('正好坐四个');
 expect(lines(4)).toContain('六个人的包间');
 const sat=day(6),text=lines(6);
 expect(text).toContain('苏蔓跟我要了那张回执');
 expect(text).toContain('七〇九的姑娘　“不好。”');
 expect(text).toMatch(/林岚　“苏蔓在楼下等我。.+苏蔓上楼.+停车券/s);
 expect(text).not.toContain('订金');
 expect(text).toMatch(/白水一壶八十.+两把折椅.+林岚送来的.+第六把.+膝盖/s);
 const fork=sat.find(p=>accepts(p,'wait'))!;
 expect(speakers(fork)).toEqual(['','沈霁']);
 expect(fork.choices[1]![1]).toContain('会错过开场');
 expect(text).toMatch(/你 · 未发送.+七条未接来电.+祝铃 · 语音/s);
 expect(book.games).toHaveLength(1);
 expect(book).toMatchObject({cash:515,debt:0,gifts:2,used:0});
});

it('没答应演出且电话已说开，不扮演失约或隔门谈话',async()=>{
 const {day,lines}=await read({booked:false,trust:'meeting',girl:'face'});
 const text=lines(6);
 expect(text).toContain('你约的苏蔓在楼下');
 expect(text).not.toMatch(/隔着门|未发送|七条未接来电|祝铃 · 语音/);
 expect(day(6).find(p=>accepts(p,'wait'))!.choices[1]![1]).toContain('第六把椅子');
});

it('首手只拿盲注则借折椅，摊牌领先拿到包间才搬桌量墙',async()=>{
 const ahead=await read({room:'ahead',trust:'hint'});
 const won=await read({room:'won'});
 expect(ahead.book.games.at(-1)).toMatchObject({hands:1,net:3,roomWon:false});
 expect(won.book.games.at(-1)).toMatchObject({hands:1,net:4,roomWon:true});
 expect(ahead.lines(6)).toMatch(/两把折椅.+挪了四回缝纫机/s);
 expect(ahead.lines(6)).not.toContain('卷尺');
 expect(won.lines(6)).toMatch(/六把椅子.+把桌子抬到门口.+卷尺/s);
 expect(won.lines(6)).not.toContain('折椅');
 for(const route of [ahead,won])expect(route.lines(6)).toContain('七条未接来电');
});
