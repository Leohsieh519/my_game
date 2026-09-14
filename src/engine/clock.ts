import { B } from '../data/balance';
import type { GameState } from './model';
/** Advance whole simulation days; render frame rate never changes the simulation. */
export function advanceClock(s:GameState,elapsedMs:number,tick:(state:GameState)=>void){
 if(!Number.isFinite(elapsedMs)||elapsedMs<0)throw new Error('經過時間不合法。');
 if(!s.clock.running)return 0;
 s.clock.remainderMs+=elapsedMs*s.clock.speed;
 const days=Math.floor(s.clock.remainderMs/B.realMsPerDay);
 for(let i=0;i<days;i++){tick(s);s.clock.remainderMs-=B.realMsPerDay;}
 return days;
}
export function offlineDays(s:GameState,now=Date.now()){
 return Math.min(s.settings.offlineCapDays,Math.max(0,(now-s.savedAt)/B.realMsPerDay));
}
export async function catchUp(s:GameState,days:number,tick:(state:GameState)=>void,onProgress?:(done:number,total:number)=>void){
 if(!Number.isFinite(days)||days<0||days>s.settings.offlineCapDays)throw new Error('離線推進超出上限。');
 const total=Math.floor(days);for(let done=0;done<total;done++){tick(s);onProgress?.(done+1,total);if(done%16===15)await new Promise(resolve=>setTimeout(resolve,0));}
 s.clock.remainderMs+=(days-total)*B.realMsPerDay;
 if(s.clock.remainderMs>=B.realMsPerDay){tick(s);s.clock.remainderMs-=B.realMsPerDay;}
 s.savedAt=Date.now();s.clock.running=false;
}
export function daysToNextEvent(s:GameState){const candidates:number[]=[];for(const team of s.teams)for(const recruit of team.recruits)candidates.push(recruit.due-s.day);for(const order of s.orders)if(!['已交貨','已取消'].includes(order.status))candidates.push(order.due-s.day);for(const order of s.foundryOrders)if(order.status!=='已交貨')candidates.push(order.due-s.day);for(const order of s.b2b)if(!['已交付','取消'].includes(order.status))candidates.push(order.due-s.day);for(const campaign of s.campaigns)candidates.push(campaign.start+campaign.duration-s.day);for(const asset of s.assets)if(asset.setupDays>0)candidates.push(asset.setupDays);for(const product of s.products)if(product.stage==='design')candidates.push(product.brief.releaseDay-s.day);candidates.push(B.ai.strategicDays-s.day%B.ai.strategicDays);return Math.min(365,...candidates.filter(days=>Number.isFinite(days)&&days>0).map(Math.ceil));}
