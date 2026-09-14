import {freeTeamCapacity} from './research';
import {B} from '../data/balance';
import {domainFor} from '../data/catalog';
import {spend} from './finance';
import {byId,clamp,uid,yearOf,type Category,type Component,type GameState} from './model';
export const componentCategories:Category[]=['cpu','gpu','graphics','soc','npu','modem','ram','memory','storage','display','sensor','battery','mainboard'];
export function designComponent(s:GameState,companyId:string,name:string,category:Category,technologyId:string,budget:number):Component{
 const company=byId(s.companies,companyId),tech=byId(s.technologies,technologyId),knowledge=company.technologies[tech.id];
 if(!name.trim()||!componentCategories.includes(category)||tech.domain!==domainFor(category))throw new Error('元件名稱、類型或科技領域不相符。');
 if(!knowledge)throw new Error('尚未取得此元件所需的技術。');
 if(!Number.isFinite(budget)||budget<=0)throw new Error('每日開發預算必須大於零。');
 spend(s,companyId,B.components.designFee,'rd');
 const c:Component={id:uid(s,'component'),companyId,name:name.trim(),category,domain:tech.domain,year:yearOf(s),level:tech.level,technologyId,performance:Math.pow(1.8,tech.level-1),power:5/Math.sqrt(tech.level),size:[12,12,1],unitCost:B.components.baseUnitCost*tech.level,quality:knowledge.maturity/100,reliability:knowledge.reliability/100,maturity:knowledge.maturity/100,node:65/Math.pow(2,tech.level-1),dieArea:100+tech.level*20,source:'自研',development:0,developmentBudget:budget};s.components.push(c);return c;
}
export function componentDevelopmentDay(s:GameState){
 const projects=s.components.filter(c=>c.companyId&&c.development!==undefined&&c.development<1&&(c.developmentBudget??0)>0);
 for(const c of projects){
 const company=byId(s.companies,c.companyId!),budget=c.developmentBudget??0;
 const parallel=projects.filter(x=>x.companyId===company.id&&x.domain===c.domain).length;
 const capacity=s.teams.filter(t=>t.companyId===company.id&&t.domain===c.domain).reduce((n,t)=>n+freeTeamCapacity(t),0)/Math.max(1,parallel);
 if(capacity<=0||company.cash<budget)continue;spend(s,company.id,budget,'rd');c.development=clamp(c.development!+B.components.dailyWork*capacity*Math.sqrt(budget/1000)/c.level);
 if(c.technologyId){const k=company.technologies[c.technologyId];if(k){c.maturity=k.maturity/100;c.reliability=k.reliability/100;c.quality=k.maturity/100;}}
 company.knowhow[c.domain]+=0.01*capacity;
 if(c.development===1)s.news.push({id:uid(s,'news'),day:s.day,companyId:company.id,title:`${company.brand} 完成 ${c.name} 元件開發`,body:'元件已通過工程整合，可規劃製造或設定 B2B 報價。',kind:'元件',entityType:'component',entityId:c.id});
 }
}
