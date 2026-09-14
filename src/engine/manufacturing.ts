import {configurationCost} from './products';
import { B } from '../data/balance';
import { assertAmount, capitalize, ledger, spend } from './finance';
import {consumeSourcing,maxSourcingUnits} from './sourcing';
import { byId, clamp, uid, type Domain, type GameState, type ManufacturingAsset } from './model';
export function buildAsset(s:GameState,companyId:string,name:string,kind:ManufacturingAsset['kind'],domain:Domain):ManufacturingAsset{
 if(!name.trim()||!['factory','fab'].includes(kind))throw new Error('製造資產設定不合法。');
 const capex=kind==='fab'?B.manufacturing.fabCost:B.manufacturing.factoryCost;capitalize(s,companyId,capex,'capex');
 const asset:ManufacturingAsset={id:uid(s,'asset'),companyId,name:name.trim(),kind,domain,node:65,...(kind==='fab'?{processLevel:1}:{}),nominalCapacity:kind==='fab'?B.manufacturing.fabCapacity:B.manufacturing.factoryCapacity,allocation:{},yield:0.85,ramp:B.manufacturing.rampStart,maintenance:1,setupDays:7,age:0,capex,bookValue:capex,operatingCost:kind==='fab'?3000:600,employees:4,rework:0,defects:0,utilization:0,overtime:false};s.assets.push(asset);
 s.capabilities.push({id:uid(s,'capability'),companyId,domain,level:1,maturity:0.5});return asset;
}
export function allocateAsset(s:GameState,companyId:string,assetId:string,allocations:Record<string,number>){const a=byId(s.assets,assetId);if(a.companyId!==companyId)throw new Error('無法分配其他公司的產能。');let total=0;for(const[id,value]of Object.entries(allocations)){assertAmount(value);total+=value;const p=s.products.find(x=>x.id===id&&x.companyId===companyId),b=s.b2b.find(x=>x.id===id&&x.sellerId===companyId),c=s.components.find(x=>x.id===id&&x.companyId===companyId);if(!p&&!b&&!c)throw new Error('找不到可分配的產品、元件或 B2B 訂單。');if(p&&a.kind!=='factory')throw new Error('裝置產品須分配至組裝工廠。');if(c&&a.kind!=='fab')throw new Error('晶片元件須分配至晶圓廠。');if(b&&(a.kind!=='fab'||b.assetId!==a.id))throw new Error('代工訂單必須分配至合約指定的晶圓廠。');}if(total>1+1e-9)throw new Error('產能分配總和不可超過 100%。');a.allocation={...allocations};a.setupDays=Math.max(a.setupDays,2);}
export function maintainAsset(s:GameState,companyId:string,assetId:string){const a=byId(s.assets,assetId);if(a.companyId!==companyId)throw new Error('無法維護其他公司的資產。');spend(s,companyId,B.manufacturing.maintenanceCost,'operating');a.maintenance=1;a.setupDays=Math.max(a.setupDays,1);}
export function sellAsset(s:GameState,companyId:string,assetId:string){const asset=byId(s.assets,assetId);if(asset.companyId!==companyId)throw new Error('無法出售其他公司的資產。');if(s.products.some(p=>p.productionPlan.assetId===asset.id&&p.stage!=='ended'))throw new Error('請先將使用此設施的產品改為外包或其他工廠。');if(s.b2b.some(o=>o.assetId===asset.id&&['待履約','逾期'].includes(o.status)))throw new Error('此晶圓廠仍有待履約的 B2B 訂單。');const proceeds=Math.round(asset.bookValue*(0.45+asset.maintenance*0.25)),record=ledger(s,companyId);byId(s.companies,companyId).cash+=proceeds;record.cashFlow+=proceeds;record.writeDown+=Math.max(0,asset.bookValue-proceeds);s.assets=s.assets.filter(a=>a.id!==asset.id);return proceeds;}
export function upgradeFab(s:GameState,companyId:string,assetId:string,technologyId:string){const asset=byId(s.assets,assetId),technology=byId(s.technologies,technologyId),company=byId(s.companies,companyId);if(asset.companyId!==companyId||asset.kind!=='fab')throw new Error('只能升級自有晶圓廠。');if(!technology.id.startsWith('tech-process-0-')||!company.technologies[technology.id])throw new Error('尚未取得對應製程節點技術。');const node=65/Math.pow(2,technology.level-1);if(node>=asset.node-1e-9)throw new Error('此製程不比晶圓廠目前節點先進。');const cost=Math.round(B.manufacturing.processUpgradeBase*Math.pow(technology.level,1.5));capitalize(s,companyId,cost,'capex');asset.capex+=cost;asset.bookValue+=cost;asset.node=node;asset.processLevel=technology.level;asset.yield=Math.max(0.55,asset.yield-0.08);asset.ramp=B.manufacturing.rampStart;asset.setupDays=Math.max(asset.setupDays,14);let capability=s.capabilities.find(c=>c.companyId===companyId&&c.domain==='process');if(!capability){capability={id:uid(s,'capability'),companyId,domain:'process',level:technology.level,maturity:0.3};s.capabilities.push(capability);}else{capability.level=Math.max(capability.level,technology.level);capability.maturity=Math.max(0.3,capability.maturity-0.1);}return cost;}
export function goodDies(waferCount:number,dieArea:number,yieldRate:number){return Math.floor(waferCount*Math.max(0,Math.PI*150**2/dieArea-Math.PI*300/Math.sqrt(2*dieArea))*clamp(yieldRate));}
export function manufacturingDay(s:GameState){
 for(const a of s.assets){a.age++;spend(s,a.companyId,a.operatingCost,'operating',true);a.maintenance=clamp(a.maintenance-B.manufacturing.maintenanceDecay*(a.overtime?1.5:1));a.ramp=clamp(a.ramp+B.manufacturing.rampDaily*(1+byId(s.companies,a.companyId).knowhow.manufacturing/100));a.utilization=0;if(a.setupDays>0)a.setupDays--;}
 for(const p of s.products.filter(p=>['ready','launched'].includes(p.stage))){
 const plan=p.productionPlan,c=byId(s.companies,p.companyId);if(plan.dailyUnits<=0||c.insolvent)continue;
 const a=plan.mode==='own'?s.assets.find(a=>a.id===plan.assetId&&a.companyId===c.id&&a.kind==='factory'):undefined;
 if(plan.mode==='own'&&(!a||a.setupDays>0))continue;
 const workforce=s.teams.filter(t=>t.companyId===c.id&&t.domain==='manufacturing').reduce((n,t)=>n+t.headcount*t.skill*t.morale,0);
 const capacity=a?a.nominalCapacity*(a.allocation[p.id]??0)*a.ramp*Math.min(1,workforce/a.employees)*(plan.overtime?B.manufacturing.overtimeMultiplier:1):plan.dailyUnits;
 const yieldRate=clamp((a?a.yield*a.maintenance:0.94)-(plan.overtime?B.manufacturing.overtimeDefects:0),0.1,1);
 if(!Object.keys(p.components).length)continue;
 const assembly=(a?B.manufacturing.assemblyCost:B.manufacturing.odmCost)*(plan.overtime?1.2:1);
 const limit=Math.floor(Math.min(plan.dailyUnits,capacity,Math.max(0,c.cash)/assembly)),units=maxSourcingUnits(s,p,c.id,limit);if(units<=0)continue;
 const skus=s.skus.filter(x=>x.productId===p.id&&x.allocation>0);if(!skus.length)continue;
 const shareTotal=skus.reduce((n,x)=>n+x.allocation,0);let produced=0,good=0;
 const targets=skus.map(sku=>{const exact=units*sku.allocation/shareTotal,target=Math.floor(exact);sku.allocationCredit=(sku.allocationCredit??0)+exact-target;return {sku,target};});
 const remainder=units-targets.reduce((n,x)=>n+x.target,0);
 for(const entry of [...targets].sort((a,b)=>(b.sku.allocationCredit??0)-(a.sku.allocationCredit??0)).slice(0,remainder)){entry.target++;entry.sku.allocationCredit=(entry.sku.allocationCredit??0)-1;}
 for(const {sku,target} of targets){
  const cashPerUnit=assembly+configurationCost(p,sku),attempts=Math.min(target,Math.floor(Math.max(0,c.cash)/cashPerUnit));if(attempts<=0)continue;
  const cost=consumeSourcing(s,p,c.id,attempts);capitalize(s,c.id,attempts*cashPerUnit,'inventory');
  const expected=attempts*yieldRate+(sku.yieldRemainder??0),count=Math.floor(expected+1e-10);sku.yieldRemainder=Math.max(0,expected-count);const totalCost=cost+attempts*cashPerUnit;produced+=attempts;good+=count;
  if(count===0)ledger(s,c.id).writeDown+=totalCost;
  else {sku.inventory+=count;sku.manufactured+=count;sku.inventoryValue+=totalCost;}
 }
 if(!produced)continue;const loss=produced-good;
 if(a){a.defects+=loss;a.rework+=Math.floor(loss*0.2);a.utilization+=produced/a.nominalCapacity;a.overtime=plan.overtime;}
 c.knowhow.manufacturing+=good*0.0001;
 if(plan.overtime)for(const t of s.teams.filter(t=>t.companyId===c.id&&t.domain==='manufacturing')){t.morale=clamp(t.morale-0.005,0.1,1);spend(s,c.id,t.headcount*t.salary/30*0.2,'payroll',true);}
 }
}
