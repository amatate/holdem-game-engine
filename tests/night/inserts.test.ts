import { describe, expect, it } from 'vitest';
import { insert } from '../../src/night/inserts.js';
import type { Direction } from '../../src/night/model.js';

const text = (cut: Direction) => insert(cut).replace(/<[^>]*>/g, '');

describe('剧情道具', () => {
 it('没有道具就留给场景。剪辑文字不当成道具内容', () => {
  expect(insert({focus:'ledger'})).toBe('');
  expect(insert({prop:'card',parts:['<script>','背面']})).not.toMatch(/script|背面/);
 });
 it('名片正面不透出背面，改字与划掉整行是不同的选择', () => {
  expect(text({prop:'card'})).toBe('车行阿凯');
  expect(text({prop:'card-back'})).toBe('找不到门，请交小满酒店早班。');
  expect(insert({prop:'card-back'})).toContain('<strong>交</strong>');
  expect(text({prop:'map',focus:'ledger'})).toBe('公厕');
  expect(insert({prop:'map',focus:'hands'})).toContain('<s>早班</s>');
  expect(text({prop:'map',focus:'hands'})).toContain('厕 →');
  expect(insert({prop:'cross'})).toContain('<s>找不到门，请<strong>交</strong>小满酒店早班。</s>');
  expect(text({prop:'number'})).toBe('只给号码');
 });
 it('送达前只在左栏签名。两处均不捏造姓名', () => {
  const left=insert({prop:'signature',focus:'ledger'});
  const both=insert({prop:'signature',focus:'hands'});
  expect(left.match(/ws-scrawl/g)).toHaveLength(1);
  expect(both.match(/ws-scrawl/g)).toHaveLength(2);
  expect(text({prop:'signature',focus:'hands'})).toBe('签收送达');
 });
 it('猜之前只画格子。玩家落一笔，沈霁的实际行动不写进票上', () => {
  expect(text({prop:'ticket'})).toBe('接扔往上加');
  expect(insert({prop:'ticket'})).not.toMatch(/ws-(call|fold|raise)/);
  for(const [mark,label] of [['call','接'],['fold','扔'],['raise','往上加']] as const){
   const page=insert({prop:'ticket',mark});
   expect(page.match(/ws-(call|fold|raise)/g)).toHaveLength(1);
   expect(page).toContain('ws-'+mark+'">'+label+'</span>');
   expect(page).not.toContain('西裤熨烫');
  }
  expect(insert({prop:'ticket',mark:'blank'})).toBe('');
  expect(insert({prop:'ticket-back',mark:'blank'})).toBe('');
  expect(text({prop:'ticket-back'})).toBe('西裤熨烫');
  expect(insert({prop:'sleeve'})).toContain('<s>58</s> 59');
 });
 it('交接簿 709 留空，签字前的说明只有原句，欠条不写分支金额', () => {
  expect(insert({prop:'call-slip'})).toContain('<span>709</span><span></span>');
  expect(text({prop:'statement'})).toBe('情况说明因工作疏忽，未按时提供叫醒服务。');
  expect(insert({prop:'statement'})).not.toContain('scrawl');
  expect(text({prop:'memo'})).toBe('欠条');
 });
 it('门头和手机壁纸上的同一个字，票据、演出与闹钟各有自己的时点', () => {
  expect(text({prop:'shop'})).toBe('凯');
  expect(text({prop:'sign'})).toBe('凯');
  expect(text({prop:'alarm'})).toBe('07:00');
  expect(text({prop:'case'})).toBe('16:53');
  expect(text({prop:'order'})).toBe('行李托运60 元');
  expect(text({prop:'music'})).toBe('等它离地');
 });
});
