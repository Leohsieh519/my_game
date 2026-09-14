import {B} from '../data/balance';
import {capitalize,ledger} from './finance';
import {goodDies} from './manufacturing';
import {inventoryFor} from './procurement';
import {byId,type GameState} from './model';
export function fabDay(s:GameState){for(const a of s.assets.filter(a=>a.kind==='fab'&&a.setupDays===0)){
 const company=byId(s.companies,a.companyId);if(company.insolvent)continue;
 const workforce=s.teams.filter(t=>t.companyId===company.id&&['process','manufacturing'].includes(t.domain)).reduce((n,t)=>n+t.headcount*t.skill*t.morale,0);
 for(const [componentId,share]of Object.entries(a.allocation)){
 const c=s.components.find(c=>c.id===componentId&&c.companyId===company.id);if(!c||!['cpu','gpu','soc','npu','modem','ram','memory','storage','sensor'].includes(c.category)||(c.development??1)<1||a.node>c.node)continue;
 const wafers=Math.floor(Math.min(a.nominalCapacity*share*a.ramp*Math.min(1,workforce/a.employees),Math.max(0,company.cash)/B.components.waferCost));if(wafers<=0)continue;
 const cost=wafers*B.components.waferCost,yieldRate=a.yield*a.maintenance*c.maturity,units=goodDies(wafers,c.dieArea,yieldRate);capitalize(s,company.id,cost,'inventory');
 if(units===0){ledger(s,company.id).writeDown+=cost;continue;}
 const stock=inventoryFor(s,company.id,c.id);stock.quantity+=units;stock.value+=cost;a.utilization+=wafers/a.nominalCapacity;a.defects+=goodDies(wafers,c.dieArea,1)-units;company.knowhow.process+=wafers*0.001;
 }
}}
