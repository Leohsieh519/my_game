import {assertAmount} from './finance';
import {byId,clamp,type Category,type Component,type GameState,type Product} from './model';
import {effectiveComponentSlots} from './hardware';

export interface Source {component:Component;share:number}

export function sourcingForSlot(s:GameState,p:Product,slot:Category):Source[]{
 const configured=Object.entries(p.suppliers).flatMap(([id,share])=>{const component=s.components.find(c=>c.id===id);return component?.category===slot&&share>0?[{component,share}]:[];});
 const total=configured.reduce((n,x)=>n+x.share,0);if(configured.length&&Math.abs(total-1)<1e-6)return configured;
 const primary=p.components[slot],component=primary?s.components.find(c=>c.id===primary):undefined;return component?[{component,share:1}]:[];
}

export function setSourcing(s:GameState,companyId:string,productId:string,slot:Category,allocations:Record<string,number>){
 const p=byId(s.products,productId);if(p.companyId!==companyId)throw new Error('無權操作其他公司的資料。');if(p.stage!=='design')throw new Error('工程開始後請建立新世代以修改供應來源。');
 const entries=Object.entries(allocations);if(entries.length<1||entries.length>4)throw new Error('每個插槽需設定一至四個供應來源。');
 let total=0;for(const [id,share] of entries){assertAmount(share);if(share<=0)throw new Error('供應比例必須大於零。');total+=share;const c=byId(s.components,id);if(c.category!==slot||(c.development??1)<1)throw new Error('供應元件類型或開發狀態不符。');if(c.companyId&&c.companyId!==companyId&&!s.inventory.some(x=>x.companyId===companyId&&x.componentId===id&&x.quantity>0))throw new Error('尚未取得此公司的元件。');if(c.companyId===companyId&&c.technologyId&&!byId(s.companies,companyId).technologies[c.technologyId])throw new Error('尚未取得元件所需科技。');}
 if(Math.abs(total-1)>1e-6)throw new Error('同一插槽的供應比例必須合計 100%。');
 for(const id of Object.keys(p.suppliers)){const c=s.components.find(x=>x.id===id);if(c?.category===slot)delete p.suppliers[id];}
 Object.assign(p.suppliers,allocations);p.components[slot]=entries.sort((a,b)=>b[1]-a[1])[0][0];p.sourcingCredit={};
}

export function sourcingUnitCost(s:GameState,p:Product){let total=0;for(const slot of effectiveComponentSlots(s,p))for(const source of sourcingForSlot(s,p,slot))total+=source.component.unitCost*source.share;return total;}

export function sourcingReliability(s:GameState,p:Product){
 const slots=effectiveComponentSlots(s,p).map(slot=>sourcingForSlot(s,p,slot)).filter(x=>x.length);if(!slots.length)return 0.6;
 return slots.reduce((sum,sources)=>{const base=sources.reduce((n,x)=>n+x.component.reliability*x.share,0),largest=Math.max(...sources.map(x=>x.share)),diversity=Math.min(0.06,(sources.length-1)*0.08*(1-largest));return sum+clamp(base+diversity);},0)/slots.length;
}

export function multiSourceCount(s:GameState,p:Product){return effectiveComponentSlots(s,p).reduce((n,slot)=>n+Math.max(0,sourcingForSlot(s,p,slot).length-1),0);}

export function sourcingRequirements(s:GameState,p:Product,units:number){
 if(!Number.isInteger(units)||units<0)throw new Error('生產數量必須為非負整數。');const counts:Record<string,number>={},nextCredit={...(p.sourcingCredit??{})};
 for(const slot of effectiveComponentSlots(s,p)){const sources=sourcingForSlot(s,p,slot);if(!sources.length)continue;const rows=sources.map(({component,share})=>{const raw=units*share+(nextCredit[component.id]??0),count=Math.max(0,Math.floor(raw));return {id:component.id,raw,count};});let assigned=rows.reduce((n,x)=>n+x.count,0);
  while(assigned<units){rows.sort((a,b)=>(b.raw-b.count)-(a.raw-a.count));rows[0].count++;assigned++;}
  while(assigned>units){rows.filter(x=>x.count>0).sort((a,b)=>(a.raw-a.count)-(b.raw-b.count))[0].count--;assigned--;}
  for(const row of rows){counts[row.id]=(counts[row.id]??0)+row.count;nextCredit[row.id]=row.raw-row.count;}
 }
 return {counts,nextCredit};
}

function requirementsAvailable(s:GameState,p:Product,companyId:string,units:number){const {counts}=sourcingRequirements(s,p,units);return Object.entries(counts).every(([id,count])=>{const item=s.inventory.find(x=>x.companyId===companyId&&x.componentId===id);return (item?.quantity??0)-(item?.reservedRepair??0)>=count;});}
export function maxSourcingUnits(s:GameState,p:Product,companyId:string,limit:number){let low=0,high=Math.max(0,Math.floor(limit));while(low<high){const mid=Math.ceil((low+high)/2);if(requirementsAvailable(s,p,companyId,mid))low=mid;else high=mid-1;}return low;}

export function consumeSourcing(s:GameState,p:Product,companyId:string,units:number){
 const {counts,nextCredit}=sourcingRequirements(s,p,units);if(!requirementsAvailable(s,p,companyId,units))throw new Error('零件庫存不足。');let cost=0;
 for(const [id,count] of Object.entries(counts)){if(!count)continue;const item=byId(s.inventory,s.inventory.find(x=>x.companyId===companyId&&x.componentId===id)!.id),value=item.quantity?item.value*count/item.quantity:0;item.quantity-=count;item.value-=value;cost+=value;}
 p.sourcingCredit=nextCredit;return cost;
}
