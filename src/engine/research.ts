import { B } from '../data/balance';
import { assertAmount, spend, capitalize } from './finance';
import { byId, clamp, uid, yearOf, type Domain, type GameState, type Research, type Team } from './model';
export function teamCapacity(t:Team){return Math.pow(t.headcount,B.research.coordination)*t.skill*t.experience*t.morale;}
export function freeTeamCapacity(t:Team){return teamCapacity(t)*Math.max(0,1-Object.values(t.allocations).reduce((sum,value)=>sum+value,0));}
export function researchRate(s:GameState,p:Research){
 const c=byId(s.companies,p.companyId),tech=byId(s.technologies,p.technologyId),teams=s.teams.filter(t=>t.companyId===c.id);
 const capacity=teams.reduce((sum,t)=>sum+teamCapacity(t)*(t.allocations[p.id]??0)*(t.domain===tech.domain?1:0.4)*(1+Math.log1p(t.equipment)/B.research.equipmentScale),0);
 const frontier=Math.max(0,tech.frontierYear-yearOf(s));
 const equipment=teams.reduce((n,t)=>n+t.equipment*(t.allocations[p.id]??0),0);
 const adjusted=tech.workload*tech.difficulty*(1+frontier*B.research.frontierPenalty)**2;
 const acceleration=1+Math.min(B.research.maxBudgetAcceleration,Math.sqrt(p.budget/B.research.budgetScale));
 return capacity*(1+Math.log1p(c.knowhow[tech.domain])/5)*acceleration*Math.min(1,equipment/tech.equipment)/adjusted;
}
export function startResearch(s:GameState,companyId:string,technologyId:string,budget:number):Research {
 assertAmount(budget,1);const c=byId(s.companies,companyId),t=byId(s.technologies,technologyId);
 if(t.prerequisites.some(id=>!c.technologies[id]))throw new Error('請先完成前置科技。');
 if(s.research.some(p=>p.companyId===companyId&&p.technologyId===technologyId&&!p.complete))throw new Error('這項科技已在研發中。');
 if(c.cash<budget)throw new Error('現金不足以支付一天研發預算。');
 const p:Research={id:uid(s,'rd'),companyId,technologyId,name:t.name,budget,spent:0,progress:0,stage:'概念',capability:0,maturity:0,reliability:0,readiness:0,complete:false};s.research.push(p);return p;
}
export function allocateTeam(s:GameState,companyId:string,teamId:string,allocations:Record<string,number>){const t=byId(s.teams,teamId);if(t.companyId!==companyId)throw new Error('無法指派其他公司的團隊。');let sum=0;for(const [id,value] of Object.entries(allocations)){assertAmount(value);if(value>1)throw new Error('分配比例不可超過 100%。');const p=byId(s.research,id);if(p.companyId!==companyId||p.complete)throw new Error('研發專案無效。');sum+=value;}if(sum>1+1e-9)throw new Error('總分配不可超過 100%。');t.allocations={...allocations};}
export function investEquipment(s:GameState,companyId:string,teamId:string,amount:number){assertAmount(amount,1);const team=byId(s.teams,teamId);if(team.companyId!==companyId)throw new Error('無法投資其他公司的設備。');capitalize(s,companyId,amount,'capex');team.equipment=Math.sqrt(team.equipment**2+amount/B.research.equipmentUnitCost);team.equipmentCapex=(team.equipmentCapex??0)+amount;team.equipmentBookValue=(team.equipmentBookValue??0)+amount;}
export function hire(s:GameState,companyId:string,teamId:string,count:number){assertAmount(count,1);if(!Number.isInteger(count))throw new Error('人數必須是整數。');const t=byId(s.teams,teamId);if(t.companyId!==companyId)throw new Error('團隊不屬於這家公司。');spend(s,companyId,count*B.employees.hireFee,'operating');t.recruits.push({count,due:s.day+B.employees.hireDays});}
export function layoff(s:GameState,companyId:string,teamId:string,count:number){assertAmount(count,1);if(!Number.isInteger(count))throw new Error('人數必須是整數。');const team=byId(s.teams,teamId);if(team.companyId!==companyId)throw new Error('團隊不屬於這家公司。');if(count>team.headcount)throw new Error('裁員人數超過目前員工數。');spend(s,companyId,count*team.salary/4,'operating',true);team.headcount-=count;team.morale=clamp(team.morale-0.08);}
export function addTeam(s:GameState,companyId:string,name:string,domain:Domain):Team{byId(s.companies,companyId);if(!name.trim())throw new Error('請輸入團隊名稱。');const t:Team={id:uid(s,'team'),companyId,name:name.trim(),domain,headcount:0,skill:1,experience:1,morale:0.85,salary:B.employees.salary,equipment:1,training:0,allocations:{},recruits:[]};s.teams.push(t);return t;}
export function researchDay(s:GameState){
 for(const t of s.teams){for(const r of t.recruits.filter(r=>r.due<=s.day))t.headcount+=r.count;t.recruits=t.recruits.filter(r=>r.due>s.day);spend(s,t.companyId,t.headcount*t.salary/30,'payroll',true);
 const c=byId(s.companies,t.companyId);if(t.training>0&&c.cash>=t.headcount*t.training){spend(s,t.companyId,t.headcount*t.training,'operating');t.skill+=B.employees.trainingGain*Math.sqrt(t.training/B.employees.trainingCost);}
 t.morale=clamp(t.morale+(t.salary/B.employees.salary-1)*0.002+(c.cash<0?-0.008:0.001),0.1,1);t.experience+=0.0002;
 }
 for(const p of s.research.filter(p=>!p.complete)){const c=byId(s.companies,p.companyId);if(c.cash<p.budget)continue;const rate=researchRate(s,p);if(rate<=0)continue;spend(s,c.id,p.budget,'rd');p.spent+=p.budget;p.progress=clamp(p.progress+rate);const t=byId(s.technologies,p.technologyId);p.capability=clamp(p.progress*1.5)*100;p.maturity=clamp((p.progress-0.2)/0.8)*100;p.reliability=clamp((p.progress-0.3)/0.7)*100;p.readiness=clamp((p.progress-0.5)/0.5)*100;p.stage=p.progress<0.2?'概念':p.progress<0.45?'原型':p.progress<0.65?'工程驗證':p.progress<0.85?'成熟度提升':'製造就緒';c.knowhow[t.domain]+=rate*B.research.knowhowGain*100;
 if(p.progress>=0.45)c.technologies[t.id]={level:t.level,maturity:p.maturity,reliability:p.reliability,readiness:p.readiness};
 if(p.progress===1){p.complete=true;for(const team of s.teams)delete team.allocations[p.id];s.news.push({id:uid(s,'news'),day:s.day,companyId:c.id,title:`${c.brand} 完成 ${t.name}`,body:'技術通過製造就緒驗證，可導入產品與元件。',kind:'研發',entityType:'company',entityId:c.id});}
 }
}
