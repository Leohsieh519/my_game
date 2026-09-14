import { channels } from '../data/catalog';
import { B } from '../data/balance';
import { assertAmount, spend } from './finance';
import { byId, clamp, uid, type Campaign, type GameState } from './model';
export function startCampaign(s:GameState,companyId:string,input:Pick<Campaign,'productId'|'regionId'|'segment'|'channel'|'budget'|'duration'|'creative'>){
 byId(s.companies,companyId);byId(s.regions,input.regionId);assertAmount(input.budget,1);assertAmount(input.duration,1);if(!Number.isInteger(input.duration)||input.creative<0||input.creative>1||!Number.isFinite(input.creative)||!channels.includes(input.channel))throw new Error('行銷活動設定不合法。');if(input.productId&&byId(s.products,input.productId).companyId!==companyId)throw new Error('無法替其他公司建立產品行銷。');
 const campaign:Campaign={...input,id:uid(s,'campaign'),companyId,start:s.day+1,dailyBudget:input.budget/input.duration,reach:0,awareness:0,consideration:0,intent:0,conversions:0};s.campaigns.push(campaign);return campaign;
}
export function marketingDay(s:GameState){
 for(const c of s.companies)c.awareness*=B.marketing.brandDecay;
 for(const line of s.lines)line.awareness*=B.marketing.decay;
 for(const a of s.campaigns){if(s.day<a.start||s.day>=a.start+a.duration)continue;const company=byId(s.companies,a.companyId);if(company.cash<a.dailyBudget)continue;spend(s,company.id,a.dailyBudget,'marketing');
 const population=s.cohorts.filter(c=>c.regionId===a.regionId&&c.segment===a.segment).reduce((n,c)=>n+c.population,0);const affinity=(a.channel==='創作者與媒體'&&['gamer','enthusiast','early'].includes(a.segment))||(a.channel==='零售促銷'&&a.segment==='budget')?1.4:1;
 const reach=Math.min(Math.max(0,population-a.reach),Math.sqrt(a.dailyBudget)*B.marketing.reachPerDollar*affinity*(0.5+a.creative));a.reach+=reach;
 const awareness=reach*(1-clamp(a.reach/Math.max(1,population))*B.marketing.saturation);a.awareness+=awareness;const p=s.products.find(p=>p.id===a.productId),trust=p?(p.review+company.reputation)/2:company.reputation;a.consideration+=awareness*trust;a.intent+=awareness*trust*(p&&p.shortage>0?0.2:0.5);company.awareness=clamp(company.awareness+awareness/Math.max(1,population)*0.1);if(p){const line=byId(s.lines,p.lineId);line.awareness=clamp(line.awareness+awareness/Math.max(1,population));}
 }
}
