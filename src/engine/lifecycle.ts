import { B } from '../data/balance';
import { derivePerformance } from './design';
import {osMetrics} from './software';
import {ledger,spend} from './finance';
import {sourcingForSlot} from './sourcing';
import { byId, clamp, uid, type Category,type GameState,type Product } from './model';
function consumeRepairStock(s:GameState,p:Product,requested:number){const slots=(Object.keys(p.components) as Category[]).map(slot=>sourcingForSlot(s,p,slot).map(source=>s.inventory.find(i=>i.companyId===p.companyId&&i.componentId===source.component.id)).filter(item=>!!item));if(!slots.length||requested<=0)return{units:0,cost:0};const units=Math.min(requested,...slots.map(items=>items.reduce((n,item)=>n+item.reservedRepair,0)));let cost=0;for(const items of slots){let remaining=units;for(const item of items.sort((a,b)=>b.reservedRepair-a.reservedRepair)){const take=Math.min(remaining,item.reservedRepair),value=item.quantity?item.value*take/item.quantity:0;item.quantity-=take;item.reservedRepair-=take;item.value-=value;cost+=value;remaining-=take;if(!remaining)break;}}if(cost)ledger(s,p.companyId).warranty+=cost;return{units,cost};}
export function lifecycleDay(s:GameState){for(const p of s.products){if(p.launchDay===null)continue;const age=s.day-p.launchDay,line=byId(s.lines,p.lineId),company=byId(s.companies,p.companyId),a=derivePerformance(s,p);
 p.lifecycle=p.stage==='ended'?'生命週期結束':age<30?'上市':age<180?'成長':age<450?'成熟':'衰退';
 const installed=s.cohorts.reduce((n,c)=>n+c.installed.filter(x=>x.productId===p.id).reduce((v,x)=>v+x.units,0),0);
 if(installed<=0)continue;
 const platform=s.operatingSystems.find(o=>o.id===p.specs.osId),experience=clamp(a.reliability*0.4+a.thermal*0.2+clamp(a.batteryHours/10)*0.2+(platform?osMetrics(platform,p.specs.osVersion).stability:0.5)*0.2);
 const sample=Math.max(0,p.totalSales-p.reviewCount);if(sample>0){p.review+= (experience-p.review)*B.market.reviewSpeed*Math.min(1,sample/10);p.reviewCount+=Math.min(sample,Math.max(1,Math.floor(sample*0.2)));}
 const supportYears=Math.min(p.specs.supportYears,platform?osMetrics(platform,p.specs.osVersion).supportYears:p.specs.supportYears),supported=age<supportYears*365,failure=installed*(1-a.reliability)*B.market.warrantyRate;
 const price=s.skus.filter(x=>x.productId===p.id).reduce((n,x)=>n+x.price,0)/Math.max(1,s.skus.filter(x=>x.productId===p.id).length);
 if(supported){const repairs=Math.floor(p.returns+failure)-Math.floor(p.returns),stock=consumeRepairStock(s,p,repairs),cashCost=Math.max(0,failure*price*B.market.warrantyCost-stock.units*price*B.market.warrantyCost*.5);spend(s,p.companyId,cashCost,'warranty',true);p.warrantyCost+=cashCost+stock.cost;p.returns+=failure;const coverage=repairs?stock.units/repairs:1;p.review=clamp(p.review+coverage*.0005);}
 const trust=clamp(p.review-(supported?0:0.15));line.reputation+=(trust-line.reputation)*0.003;company.reputation+=(trust-company.reputation)*0.001;line.loyalty=clamp(line.loyalty+(trust-0.5)*0.001);
 if(!p.recalled&&a.reliability<0.45&&p.totalSales>=100){p.recalled=true;company.reputation=clamp(company.reputation-0.1);line.reputation=clamp(line.reputation-0.15);spend(s,p.companyId,installed*price*0.1,'warranty',true);s.news.push({id:uid(s,'news'),day:s.day,companyId:p.companyId,title:`${p.name} 啟動召回`,body:'可靠度問題引發售後處理，保固成本增加並影響品牌信任。',kind:'召回',entityType:'product',entityId:p.id});}
 }}
export function endProduct(s:GameState,companyId:string,productId:string){const p=byId(s.products,productId);if(p.companyId!==companyId||p.stage!=='launched')throw new Error('此產品目前無法停產。');p.stage='ended';p.lifecycle='生命週期結束';p.productionPlan.dailyUnits=0;}
export function extendSupport(s:GameState,companyId:string,productId:string,years:number){if(!Number.isInteger(years)||years<1||years>10)throw new Error('延長支援年數不合法。');const p=byId(s.products,productId);if(p.companyId!==companyId)throw new Error('無法修改其他公司的產品。');spend(s,companyId,years*10000,'rd');p.specs.supportYears+=years;}
