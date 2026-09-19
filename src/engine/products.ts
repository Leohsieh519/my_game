import {freeTeamCapacity} from './research';
import { categories } from '../data/catalog';
import { B } from '../data/balance';
import { autoLayout, defaultDesign, defaultSpecs, engineeringIssues } from './design';
import {applyComponentSpecifications,componentDetails} from './hardware';
import { assertAmount, spend } from './finance';
import {multiSourceCount,setSourcing,sourcingUnitCost} from './sourcing';
import { byId, clamp, uid, type Category, type GameState, type Product, type ProductLine, type Segment, type SKU } from './model';
export function createLine(s:GameState,companyId:string,name:string,category:Category,segment:Segment):ProductLine{
 byId(s.companies,companyId);if(!name.trim()||!categories[category])throw new Error('產品線名稱或類型不合法。');
 const line:ProductLine={id:uid(s,'line'),companyId,name:name.trim(),category,positioning:segment,markets:s.regions.map(x=>x.id),priceBand:[5000,20000],designLanguage:'俐落簡約',cadence:365,osId:'open-os',ecosystemId:'open-ecosystem',generations:[],cumulativeSales:0,awareness:0.1,reputation:0.5,loyalty:0.1,installedBase:0,status:'active'};s.lines.push(line);return line;
}
export interface Inheritance {specs?:boolean;design?:boolean;components?:boolean;suppliers?:boolean;os?:boolean;positioning?:boolean;skus?:boolean}
export function createGeneration(s:GameState,companyId:string,lineId:string,name:string,inherit:Inheritance={}):Product{
 const line=byId(s.lines,lineId);if(line.companyId!==companyId||line.status!=='active')throw new Error('此產品線無法建立新世代。');if(!name.trim())throw new Error('請輸入產品名稱。');
 const previous=s.products.filter(p=>p.lineId===lineId).at(-1),generation=(previous?.generation??0)+1;
 const p:Product={id:uid(s,'product'),companyId,lineId,name:name.trim(),generation,category:line.category,brief:{segment:inherit.positioning&&previous?previous.brief.segment:line.positioning,markets:[...line.markets],releaseDay:s.day+60,priority:'平衡',targetPrice:[...line.priceBand]},design:inherit.design&&previous?structuredClone(previous.design):defaultDesign(line.category),specs:inherit.specs&&previous?structuredClone(previous.specs):defaultSpecs(),components:inherit.components&&previous?{...previous.components}:{},suppliers:inherit.suppliers&&previous?{...previous.suppliers}:{},technologyIds:[],engineering:0,validation:0,developmentCost:0,allocatedPayroll:0,plannedUnits:1000,stage:'design',launchDay:null,lifecycle:'上市前',review:0.5,reviewCount:0,returns:0,warrantyCost:0,recalled:false,productionPlan:{assetId:null,mode:'odm',dailyUnits:0,overtime:false},totalSales:0,shortage:0};
 p.specs.osId=inherit.os&&previous?previous.specs.osId:line.osId;
 if(inherit.positioning&&previous){p.brief.markets=[...previous.brief.markets];p.brief.priority=previous.brief.priority;p.brief.targetPrice=[...previous.brief.targetPrice];}
 s.products.push(p);line.generations.push(p.id);
 if(inherit.skus&&previous){for(const sku of s.skus.filter(x=>x.productId===previous.id))s.skus.push({...structuredClone(sku),id:uid(s,'sku'),productId:p.id,inventory:0,inventoryValue:0,sales:0,manufactured:0,allocationCredit:0,yieldRemainder:0});}
 return p;
}
export function addSKU(s:GameState,companyId:string,productId:string,input:Pick<SKU,'name'|'ram'|'storage'|'color'|'price'|'allocation'>):SKU{
 const p=byId(s.products,productId);if(p.companyId!==companyId)throw new Error('無法更動其他公司的 SKU。');if(!input.name.trim())throw new Error('請輸入 SKU 名稱。');for(const v of [input.ram,input.storage,input.price,input.allocation])assertAmount(v);if(input.allocation>1||s.skus.filter(x=>x.productId===p.id).reduce((n,x)=>n+x.allocation,0)+input.allocation>1+1e-9)throw new Error('SKU 生產分配超過 100%。');
 const sku:SKU={...input,id:uid(s,'sku'),productId,name:input.name.trim(),inventory:0,inventoryValue:0,sales:0,manufactured:0};s.skus.push(sku);return sku;
}
function clearSlot(s:GameState,p:Product,slot:Category){for(const id of Object.keys(p.suppliers))if(s.components.find(c=>c.id===id)?.category===slot)delete p.suppliers[id];delete p.components[slot];}
export function selectComponent(s:GameState,companyId:string,productId:string,slot:Category,componentId:string){
 const p=byId(s.products,productId),component=byId(s.components,componentId);setSourcing(s,companyId,productId,slot,{[componentId]:1});
 if(slot==='soc')for(const integrated of componentDetails(component).integrates??[])if(integrated!=='gpu'||!['laptop','desktop','miniPC','workstation','aio'].includes(p.category))clearSlot(s,p,integrated);
 if(slot==='cpu')clearSlot(s,p,'soc');
 applyComponentSpecifications(s,p,component);
 if(slot==='battery')p.design.parts=autoLayout(p.design,(componentDetails(component).energyDensity??700)/1_000_000);
}
export function configurationCost(p:Product,sku?:SKU){
 const sp=p.specs;
 const memory=Math.max(0,(sku?.ram??sp.ram)-2)*80+Math.max(0,(sku?.storage??sp.storage)-32)*2;
 const processor=Math.max(0,sp.cpuCores-2)*80+Math.max(0,sp.clock-1.2)*120;
 const display=Math.max(0,sp.refresh-60)*2+Math.max(0,sp.brightness-400)*0.1+Math.max(0,sp.resolution-1080)*0.1;
 const camera=Math.max(0,sp.sensorSize-0.35)*300+Math.max(0,sp.megapixels-12)*2+Math.max(0,2.2-sp.aperture)*80+(sp.ois?50:0)+Math.max(0,sp.isp-1)*100+Math.max(0,sp.photography-0.6)*60;
 return memory+processor+display+camera;
}
export function unitCosts(s:GameState,p:Product,sku?:SKU){
 const componentCost=sourcingUnitCost(s,p);
 const configuration=configurationCost(p,sku);
 const direct=componentCost+configuration+(p.productionPlan.mode==='odm'?B.manufacturing.odmCost:B.manufacturing.assemblyCost);
 const overhead=p.allocatedPayroll/Math.max(1,p.plannedUnits);const full=direct+overhead;
 const price=sku?.price??0;return {componentCost,direct,full,grossProfit:price-direct,grossMargin:price?1-direct/price:0,breakEven:price>direct?Math.ceil((p.developmentCost+p.allocatedPayroll)/(price-direct)):null};
}
export function pricingInsights(s:GameState,p:Product,sku:SKU){const company=byId(s.companies,p.companyId),line=byId(s.lines,p.lineId),cohorts=s.cohorts.filter(c=>c.category===p.category&&p.brief.markets.includes(c.regionId)),potential=cohorts.reduce((n,c)=>n+c.population/c.upgradeDays,0),affordability=cohorts.length?cohorts.reduce((n,c)=>n+clamp(1-sku.price/Math.max(1,c.priceBand[1]*1.5),0.03,1),0)/cohorts.length:0,appeal=clamp((company.awareness+line.awareness)/2,0.05,1)*clamp((company.reputation+line.reputation+p.review)/3,0.1,1),estimatedDailyDemand=Math.round(potential*affordability*appeal),competitors=s.products.filter(x=>x.id!==p.id&&x.companyId!==p.companyId&&x.category===p.category&&x.stage==='launched').flatMap(x=>s.skus.filter(sku=>sku.productId===x.id).map(sku=>sku.price)).sort((a,b)=>a-b),median=competitors[Math.floor(competitors.length/2)],competitorPosition=!competitors.length?'目前無上市競品':sku.price<median*0.85?'低於競品中位價':sku.price>median*1.15?'高於競品中位價':'接近競品中位價';return{estimatedDailyDemand,competitorPosition,competitorMedian:median??null};}
export function beginEngineering(s:GameState,companyId:string,productId:string){const p=byId(s.products,productId);if(p.companyId!==companyId||p.stage!=='design')throw new Error('產品目前無法進入工程階段。');if(!Object.keys(p.components).length)throw new Error('請先選擇元件。');const issues=engineeringIssues(s,p);if(issues.length)throw new Error(issues.join('；'));const integration=multiSourceCount(s,p)*B.engineering.multiSourceIntegrationCost;if(integration){spend(s,companyId,integration,'rd');p.developmentCost+=integration;}p.stage='engineering';}
export function productDevelopmentDay(s:GameState){
 const projects=s.products.filter(p=>p.stage==='engineering'||p.stage==='validation');
 for(const p of projects){
 const c=byId(s.companies,p.companyId),team=s.teams.filter(t=>t.companyId===c.id&&t.domain==='design'),active=projects.filter(x=>x.companyId===c.id).length,capacity=team.reduce((n,t)=>n+freeTeamCapacity(t),0)/active;
 if(!capacity||c.cash<B.engineering.dailyCost)continue;
 spend(s,c.id,B.engineering.dailyCost,'rd');p.developmentCost+=B.engineering.dailyCost;
 // Salary is already paid by the employee system; this is attribution, never a second cash charge.
 p.allocatedPayroll+=team.reduce((n,t)=>n+t.headcount*t.salary/30*Math.max(0,1-Object.values(t.allocations).reduce((a,b)=>a+b,0)),0)/active;
 if(p.stage==='engineering'){p.engineering=clamp(p.engineering+B.engineering.dailyWork*capacity);if(p.engineering===1)p.stage='validation';}
 else {p.validation=clamp(p.validation+B.engineering.validationWork*capacity);if(p.validation===1)p.stage='ready';}
}}
export function launch(s:GameState,companyId:string,productId:string){const p=byId(s.products,productId);if(p.companyId!==companyId||p.stage!=='ready')throw new Error('產品尚未完成驗證。');if(!s.skus.some(x=>x.productId===p.id))throw new Error('請先建立 SKU 及售價。');p.stage='launched';p.launchDay=s.day;p.lifecycle='上市';s.news.push({id:uid(s,'news'),day:s.day,companyId,title:`${byId(s.companies,companyId).brand} 發表 ${p.name}`,body:'新產品公開規格與售價已公布。',kind:'產品上市',entityType:'product',entityId:p.id});}
