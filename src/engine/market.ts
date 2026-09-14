import { B } from '../data/balance';
import { derivePerformance } from './design';
import { sale } from './finance';
import {osMetrics} from './software';
import { byId, clamp, type Cohort, type GameState, type Product, type Region,type SKU } from './model';
export function economicConditions(s:Pick<GameState,'day'|'regions'>,region:Region){const index=Math.max(0,s.regions.findIndex(r=>r.id===region.id)),cycle=Math.sin((s.day+index*71)*Math.PI*2/B.market.economicCycleDays);return{confidence:clamp(B.market.confidenceBase+cycle*B.market.confidenceAmplitude,.65,1.05),growth:1+cycle*B.market.growthAmplitude,premiumDemand:clamp(region.premium*(B.market.premiumCycleBase+cycle*B.market.premiumCycleAmplitude),.25,1.6),upgradeDelay:1+Math.max(0,-cycle)*B.market.recessionUpgradeDelay,cycle};}
export function updateEconomy(s:GameState){for(const region of s.regions){const conditions=economicConditions(s,region),previous=economicConditions({...s,day:Math.max(0,s.day-1)},region);region.confidence=conditions.confidence;region.growth=conditions.growth;if(s.day>1&&previous.cycle>=0&&conditions.cycle<0)s.news.push({id:`economy-${region.id}-${s.day}`,day:s.day,companyId:null,title:`${region.name} 消費市場進入收縮期`,body:'消費信心下降、換機週期拉長，入門需求相對增加，高階產品意願轉弱。名目售價與成本不會因此全面縮放。',kind:'市場',entityType:'market',entityId:region.id});}}
export function consumerUtility(s:GameState,c:Cohort,p:Product,sku:SKU){
 const a=derivePerformance(s,p,sku),company=byId(s.companies,p.companyId),line=byId(s.lines,p.lineId),region=byId(s.regions,c.regionId),w=c.weights;
 const owned=c.installed.reduce((n,x)=>n+x.units,0),same=c.installed.filter(x=>x.ecosystemId===(s.operatingSystems.find(os=>os.id===p.specs.osId)?.ecosystemId??line.ecosystemId)).reduce((n,x)=>n+x.units,0)/Math.max(1,owned);
 const platform=s.operatingSystems.find(o=>o.id===p.specs.osId),supportYears=Math.min(p.specs.supportYears,platform?osMetrics(platform,p.specs.osVersion).supportYears:p.specs.supportYears),qualities={performance:Math.log1p(a.sustained/3),camera:Math.log1p(a.camera),display:Math.log1p(a.display),battery:Math.log1p(a.batteryHours/4),design:clamp(1-Math.abs(p.design.thickness-c.thicknessPreference)/30)*Math.exp(-Math.max(0,a.weight-180)*c.weightSensitivity/500),ecosystem:same*B.market.loyaltyBonus+Math.log1p((platform?.apps??0)/10000),reliability:a.reliability*(0.5+supportYears/10)};
 const quality=Object.entries(w).reduce((n,[key,weight])=>n+qualities[key as keyof typeof qualities]*weight,0)/Object.values(w).reduce((n,v)=>n+v,0);
 const affordability=Math.log1p(sku.price/Math.max(1,c.income*region.confidence*0.4))*c.priceSensitivity;
 const priceBandPenalty=Math.max(0,sku.price-c.priceBand[1])/Math.max(1,c.priceBand[1])*c.priceSensitivity;
 const trust=(company.reputation+line.reputation+p.review)/3,conditions=economicConditions(s,region),economy=c.segment==='budget'?(1-conditions.confidence)*B.market.budgetCyclePreference:c.segment==='premium'?Math.log(conditions.premiumDemand)*B.market.premiumCyclePreference:0;
 return quality*2+Math.log1p(sku.storage/32)*0.05+trust+economy+(c.brandPreference[company.id]??0)*B.market.loyaltyBonus+(c.osPreference===p.specs.osId?0.2:0)-affordability-priceBandPenalty;
}
function fulfill(s:GameState,c:Cohort,p:Product,sku:SKU,requested:number){
 const units=Math.min(sku.inventory,Math.max(0,Math.floor(requested)));if(!units)return 0;
 const cost=sku.inventoryValue*units/sku.inventory;sku.inventory-=units;sku.inventoryValue-=cost;sku.sales+=units;p.totalSales+=units;c.sales+=units;
 sale(s,p.companyId,units*sku.price,cost);
 const line=byId(s.lines,p.lineId);line.cumulativeSales+=units;
 const ownedBefore=c.installed.reduce((n,x)=>n+x.units,0),newUnits=Math.min(units,Math.max(0,c.population-ownedBefore));let remaining=units-newUnits;for(const old of [...c.installed].sort((a,b)=>b.ageDays-a.ageDays)){const replace=Math.min(remaining,old.units);old.units-=replace;remaining-=replace;if(!remaining)break;}
 c.installed=c.installed.filter(x=>x.units>0);
 const installedUnits=units-remaining;let installed=c.installed.find(x=>x.productId===p.id);if(installedUnits&&!installed){installed={productId:p.id,units:0,ageDays:0,ecosystemId:s.operatingSystems.find(os=>os.id===p.specs.osId)?.ecosystemId??line.ecosystemId};c.installed.push(installed);}if(installed&&installedUnits){installed.ageDays=installed.ageDays*installed.units/(installed.units+installedUnits);installed.units+=installedUnits;}
 c.brandPreference[p.companyId]=clamp((c.brandPreference[p.companyId]??0)+units/c.population);
 const record=s.marketHistory.find(x=>x.day===s.day&&x.companyId===p.companyId);if(record){record.sales+=units;record.revenue+=units*sku.price;}
 for(const campaign of s.campaigns.filter(x=>x.companyId===p.companyId&&x.regionId===c.regionId&&x.segment===c.segment&&(!x.productId||x.productId===p.id)&&s.day>=x.start&&s.day<x.start+x.duration))campaign.conversions+=units;
 return units;
}
export function marketDay(s:GameState){
 updateEconomy(s);
 for(const company of s.companies)s.marketHistory.push({day:s.day,companyId:company.id,sales:0,demand:0,revenue:0});
 for(const p of s.products)p.shortage=0;
 for(const c of s.cohorts){
 const region=byId(s.regions,c.regionId);for(const installed of c.installed)installed.ageDays++;
 const owned=c.installed.reduce((n,x)=>n+x.units,0),unowned=Math.max(0,c.population-owned),due=c.installed.reduce((n,x)=>n+x.units*clamp(x.ageDays/c.upgradeDays)/c.upgradeDays,0);
 const conditions=economicConditions(s,region),newBuyers=(unowned/c.upgradeDays+due/conditions.upgradeDelay)*region.confidence*region.growth,candidates=s.products.filter(p=>p.stage==='launched'&&p.category===c.category&&p.brief.markets.includes(c.regionId));
 // Fractional pools preserve low-volume cohorts without creating per-person objects.
 const pool=newBuyers+c.waiting+c.delayed*0.1;c.delayed*=0.9;c.waiting=0;c.activeBuyers=pool;
 const choices=candidates.flatMap(p=>s.skus.filter(sku=>sku.productId===p.id).map(sku=>({p,sku,attraction:Math.exp(clamp(consumerUtility(s,c,p,sku),-12,8))*(0.1+byId(s.companies,p.companyId).awareness+byId(s.lines,p.lineId).awareness)})));
 const total=choices.reduce((n,x)=>n+x.attraction,Math.exp(B.market.outsideUtility));
 let sold=0,shortage=0,substitutionPool=0;
 for(const choice of choices){const demand=pool*choice.attraction/total,record=s.marketHistory.find(x=>x.day===s.day&&x.companyId===choice.p.companyId)!;record.demand+=demand;const bought=fulfill(s,c,choice.p,choice.sku,demand);sold+=bought;const unmet=Math.max(0,Math.floor(demand)-bought);choice.p.shortage+=unmet;shortage+=unmet;substitutionPool+=unmet*(1-B.market.waitRatio-B.market.delayRatio);}
 // A second allocation pass lets a stocked competitor or earlier generation receive substitutions.
 const available=choices.filter(x=>x.sku.inventory>0),subTotal=available.reduce((n,x)=>n+x.attraction,0);
 for(const choice of available)if(subTotal>0)sold+=fulfill(s,c,choice.p,choice.sku,substitutionPool*choice.attraction/subTotal);
 const unsold=Math.max(0,pool-sold);c.waiting=Math.min(unsold,shortage*B.market.waitRatio);c.delayed=Math.min(c.population,c.delayed+unsold-c.waiting);
 }
 for(const line of s.lines)line.installedBase=s.cohorts.reduce((n,c)=>n+c.installed.filter(x=>line.generations.includes(x.productId)).reduce((a,x)=>a+x.units,0),0);
 for(const os of s.operatingSystems)os.installedBase=s.cohorts.reduce((n,c)=>n+c.installed.filter(x=>s.products.find(p=>p.id===x.productId)?.specs.osId===os.id).reduce((a,x)=>a+x.units,0),0);
 s.marketHistory=s.marketHistory.filter(x=>x.day>s.day-B.market.maxHistory);
}
