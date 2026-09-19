import {designComponent,componentCategories} from './components';
import {setB2BPrice,purchaseB2B,cancelB2B,purchaseFabB2B,setFabB2BPrice} from './b2b';
import { z } from 'zod';
import { categories, domains, segments } from '../data/catalog';
import { B } from '../data/balance';
import { byId, type GameState, type Category, type Domain, type Segment } from './model';
import { autoLayout,editableSpecificationSchema } from './design';
import { createLine,createGeneration,addSKU,beginEngineering,launch,selectComponent } from './products';
import { startResearch,allocateTeam,hire,layoff,addTeam,investEquipment } from './research';
import { orderComponent,orderProductComponents,cancelOrder,clearInventory,reserveRepairInventory } from './procurement';
import { buildAsset,allocateAsset,maintainAsset,sellAsset,upgradeFab } from './manufacturing';
import { borrow,repay,raiseEquity,updateFinancialProfit } from './finance';
import { startCampaign } from './marketing';
import { createOS,createService,latestOSRelease,releaseOS,serviceKinds,startOSVersion } from './software';
import { endProduct,extendSupport } from './lifecycle';
import {setSourcing} from './sourcing';
import {orderFoundry} from './foundry';
import {componentDetails} from './hardware';
const id=z.string().min(1).max(120),name=z.string().trim().min(1).max(100),money=z.number().finite().min(0).max(1e12),ratio=z.number().min(0).max(1),count=z.number().int().min(0).max(1e7);
const category=z.enum(Object.keys(categories) as [Category,...Category[]]),domain=z.enum(Object.keys(domains) as [Domain,...Domain[]]),segment=z.enum(Object.keys(segments) as [Segment,...Segment[]]);
const allocations=z.record(id,ratio).refine(x=>Object.values(x).reduce((a,b)=>a+b,0)<=1+1e-9,'分配總和不可超過 100%。');
const sourcingAllocations=z.record(id,ratio.positive()).refine(x=>Object.keys(x).length>=1&&Object.keys(x).length<=4&&Math.abs(Object.values(x).reduce((a,b)=>a+b,0)-1)<1e-6,'供應比例必須由一至四個來源組成，且合計 100%。');
const color=z.string().regex(/^#[0-9a-f]{6}$/i);
export const actionSchema=z.discriminatedUnion('type',[
 z.strictObject({type:z.literal('settings'),offline:z.enum(['off','ask','auto']),offlineCapDays:z.number().int().min(0).max(365),autosave:z.boolean(),quality:z.enum(['low','high']).optional(),tutorial:z.boolean().optional()}),
 z.strictObject({type:z.literal('componentBudget'),componentId:id,budget:money}),
 z.strictObject({type:z.literal('designComponent'),name,category:category.refine(c=>componentCategories.includes(c)),technologyId:id,budget:money.positive()}),
 z.strictObject({type:z.literal('b2bPrice'),componentId:id,price:money.positive().nullable()}),
 z.strictObject({type:z.literal('purchaseB2B'),componentId:id,quantity:count.positive()}),
 z.strictObject({type:z.literal('fabB2BPrice'),assetId:id,price:money.positive().nullable()}),
 z.strictObject({type:z.literal('purchaseFabB2B'),assetId:id,componentId:id,wafers:count.positive()}),
 z.strictObject({type:z.literal('cancelB2B'),orderId:id}),
 z.strictObject({type:z.literal('createLine'),name,category,segment}),
 z.strictObject({type:z.literal('createGeneration'),lineId:id,name,inherit:z.strictObject({specs:z.boolean().optional(),design:z.boolean().optional(),components:z.boolean().optional(),suppliers:z.boolean().optional(),os:z.boolean().optional(),positioning:z.boolean().optional(),skus:z.boolean().optional()}).default({})}),
 z.strictObject({type:z.literal('line'),lineId:id,name:name.optional(),status:z.enum(['active','paused','ended']).optional(),segment:segment.optional()}),
 z.strictObject({type:z.literal('sku'),productId:id,name,ram:count,storage:count,color,price:money,allocation:ratio}),
 z.strictObject({type:z.literal('price'),skuId:id,price:money}),
 z.strictObject({type:z.literal('skuAllocation'),productId:id,allocations}),
 z.strictObject({type:z.literal('component'),productId:id,slot:z.enum(['soc','cpu','gpu','ram','storage','display','sensor','battery','modem','mainboard']),componentId:id}),
 z.strictObject({type:z.literal('sourcing'),productId:id,slot:z.enum(['soc','cpu','gpu','ram','storage','display','sensor','battery','modem','mainboard']),allocations:sourcingAllocations}),
 z.strictObject({type:z.literal('design'),productId:id,patch:z.strictObject({height:z.number().min(20).max(1000).optional(),width:z.number().min(20).max(1000).optional(),thickness:z.number().min(3).max(600).optional(),displaySize:z.number().min(0.5).max(60).optional(),screenAspect:z.number().min(1).max(3).optional(),bezel:z.number().min(0.5).max(30).optional(),forehead:z.number().min(0).max(80).optional(),chin:z.number().min(0).max(80).optional(),homeButton:z.boolean().optional(),frontCamera:z.enum(['無','上邊框','瀏海','挖孔']).optional(),radius:z.number().min(0.5).max(30).optional(),color:color.optional(),batteryWh:z.number().min(0.1).max(300).optional(),cooling:z.number().min(0.1).max(500).optional(),cameraIsland:z.enum(['方形','圓形','直列']).optional(),cameraCount:z.number().int().min(0).max(6).optional(),cameraX:ratio.optional(),cameraY:ratio.optional(),buttonY:ratio.optional(),ports:z.number().int().min(0).max(8).optional(),foldAngle:z.number().min(0).max(180).optional(),foldDirection:z.enum(['vertical','horizontal']).optional(),form:name.optional(),frame:z.enum(['鋁合金','鈦合金','塑膠']).optional(),back:z.enum(['玻璃','金屬','複合材料']).optional()}),autoLayout:z.boolean()}),
 z.strictObject({type:z.literal('specifications'),productId:id,patch:editableSpecificationSchema.partial().strict()}),
 z.strictObject({type:z.literal('productBrief'),productId:id,segment,markets:z.array(id).min(1).max(50).refine(ids=>new Set(ids).size===ids.length),releaseDay:count,priority:name,targetPrice:z.tuple([money,money]).refine(([low,high])=>low<=high)}),
 z.strictObject({type:z.literal('productOS'),productId:id,osId:id}),
 z.strictObject({type:z.literal('engineering'),productId:id}),z.strictObject({type:z.literal('launch'),productId:id}),z.strictObject({type:z.literal('endProduct'),productId:id}),
 z.strictObject({type:z.literal('support'),productId:id,years:z.number().int().min(1).max(10)}),
 z.strictObject({type:z.literal('production'),productId:id,mode:z.enum(['own','odm']),assetId:id.nullable(),dailyUnits:count,overtime:z.boolean()}),
 z.strictObject({type:z.literal('research'),technologyId:id,budget:money.positive()}),
 z.strictObject({type:z.literal('researchBudget'),researchId:id,budget:money.positive()}),
 z.strictObject({type:z.literal('allocateTeam'),teamId:id,allocations}),
 z.strictObject({type:z.literal('equipment'),teamId:id,amount:money.positive()}),
 z.strictObject({type:z.literal('hire'),teamId:id,count:count.positive()}),
 z.strictObject({type:z.literal('layoff'),teamId:id,count:count.positive()}),
 z.strictObject({type:z.literal('addTeam'),name,domain}),
 z.strictObject({type:z.literal('team'),teamId:id,salary:money.max(B.maxSalary),training:money.max(10000)}),
 z.strictObject({type:z.literal('order'),supplierId:id,offerId:id,quantity:count.positive(),mode:z.enum(['spot','contract','reserved'])}),
 z.strictObject({type:z.literal('batchOrder'),productId:id,units:count.positive(),mode:z.enum(['spot','contract','reserved'])}),
 z.strictObject({type:z.literal('foundryOrder'),supplierId:id,offerId:id,componentId:id,wafers:count.positive()}),
 z.strictObject({type:z.literal('cancelOrder'),orderId:id}),
 z.strictObject({type:z.literal('clearInventory'),inventoryId:id,quantity:count.positive(),unitPrice:money}),
 z.strictObject({type:z.literal('reserveInventory'),inventoryId:id,quantity:count}),
 z.strictObject({type:z.literal('buildAsset'),name,kind:z.enum(['factory','fab']),domain}),
 z.strictObject({type:z.literal('allocateAsset'),assetId:id,allocations}),
 z.strictObject({type:z.literal('maintainAsset'),assetId:id}),
 z.strictObject({type:z.literal('sellAsset'),assetId:id}),
 z.strictObject({type:z.literal('upgradeFab'),assetId:id,technologyId:id}),
 z.strictObject({type:z.literal('companyProfile'),name,brand:name}),
 z.strictObject({type:z.literal('loan'),amount:money.positive()}),z.strictObject({type:z.literal('repay'),amount:money.positive()}),
 z.strictObject({type:z.literal('equity'),amount:money.positive(),ipo:z.boolean()}),
 z.strictObject({type:z.literal('campaign'),productId:id.nullable(),regionId:id,segment,channel:name,budget:money.positive(),duration:count.positive(),creative:ratio}),
 z.strictObject({type:z.literal('osBudget'),osId:id,budget:money,supportYears:z.number().int().min(1).max(10).optional()}),
 z.strictObject({type:z.literal('releaseOS'),osId:id}),
 z.strictObject({type:z.literal('startOSVersion'),osId:id,budget:money.positive()}),
 z.strictObject({type:z.literal('servicePlan'),serviceId:id,budget:money,monthlyPrice:money}),
 z.strictObject({type:z.literal('createOS'),name,budget:money.positive()}),
 z.strictObject({type:z.literal('createService'),osId:id,name,kind:z.enum(serviceKinds),monthlyPrice:money,budget:money}),
]);
export type GameAction=z.infer<typeof actionSchema>;
function owned<T extends {id:string;companyId:string|null}>(rows:T[],entityId:string,companyId:string){const entity=byId(rows,entityId);if(entity.companyId!==companyId)throw new Error('無權操作其他公司的資料。');return entity;}
function apply(s:GameState,companyId:string,a:GameAction):string|undefined{
 switch(a.type){
 case 'settings':if(companyId!==s.playerId)throw new Error('只有玩家能更改遊戲設定。');s.settings.offline=a.offline;s.settings.offlineCapDays=a.offlineCapDays;s.settings.autosave=a.autosave;if(a.quality)s.settings.quality=a.quality;if(a.tutorial!==undefined)s.settings.tutorial=a.tutorial;break;
 case 'componentBudget':{const c=owned(s.components,a.componentId,companyId);if(c.development===undefined||c.development>=1)throw new Error('此元件沒有進行中的開發專案。');c.developmentBudget=a.budget;break;}
 case 'designComponent':return designComponent(s,companyId,a.name,a.category,a.technologyId,a.budget).id;
 case 'b2bPrice':setB2BPrice(s,companyId,a.componentId,a.price);break;
 case 'purchaseB2B':return purchaseB2B(s,companyId,a.componentId,a.quantity).id;
 case 'fabB2BPrice':setFabB2BPrice(s,companyId,a.assetId,a.price);break;
 case 'purchaseFabB2B':return purchaseFabB2B(s,companyId,a.assetId,a.componentId,a.wafers).id;
 case 'cancelB2B':cancelB2B(s,companyId,a.orderId);break;
 case 'createLine':return createLine(s,companyId,a.name,a.category,a.segment).id;
 case 'createGeneration':return createGeneration(s,companyId,a.lineId,a.name,a.inherit).id;
 case 'line':{const line=owned(s.lines,a.lineId,companyId);if(line.status==='ended')throw new Error('已結束的產品線不能再修改。');if(a.status==='ended'&&s.products.some(p=>p.lineId===line.id&&p.stage!=='ended'))throw new Error('請先結束此產品線仍在進行的產品。');if(a.name)line.name=a.name;if(a.status)line.status=a.status;if(a.segment)line.positioning=a.segment;break;}
 case 'sku':return addSKU(s,companyId,a.productId,a).id;
 case 'price':{const sku=byId(s.skus,a.skuId);owned(s.products,sku.productId,companyId);sku.price=a.price;break;}
 case 'skuAllocation':{owned(s.products,a.productId,companyId);for(const key of Object.keys(a.allocations))if(byId(s.skus,key).productId!==a.productId)throw new Error('SKU 不屬於指定產品。');for(const sku of s.skus.filter(x=>x.productId===a.productId))sku.allocation=a.allocations[sku.id]??0;break;}
 case 'component':selectComponent(s,companyId,a.productId,a.slot,a.componentId);break;
 case 'sourcing':setSourcing(s,companyId,a.productId,a.slot,a.allocations);break;
 case 'design':{const p=owned(s.products,a.productId,companyId);if(p.stage!=='design')throw new Error('硬體設計已進入工程流程，請建立新世代。');Object.assign(p.design,a.patch);p.design.aspect=p.design.height/p.design.width;if(a.autoLayout){const battery=s.components.find(c=>c.id===p.components.battery),density=battery?(componentDetails(battery).energyDensity??700)/1_000_000:undefined;p.design.parts=autoLayout(p.design,density);}break;}
 case 'specifications':{const p=owned(s.products,a.productId,companyId);if(p.stage!=='design')throw new Error('工程開始後請建立新世代以變更產品規格。');Object.assign(p.specs,a.patch);break;}
 case 'productBrief':{const p=owned(s.products,a.productId,companyId);if(p.stage!=='design')throw new Error('工程開始後請建立新世代以變更產品定位。');if(a.releaseDay<s.day)throw new Error('目標上市日不可早於目前日期。');for(const regionId of a.markets)byId(s.regions,regionId);p.brief.segment=a.segment;p.brief.markets=[...a.markets];p.brief.releaseDay=a.releaseDay;p.brief.priority=a.priority;p.brief.targetPrice=[...a.targetPrice];break;}
 case 'productOS':{const p=owned(s.products,a.productId,companyId),os=byId(s.operatingSystems,a.osId),release=latestOSRelease(os);if(p.stage!=='design')throw new Error('工程開始後請建立新世代以變更作業系統。');if(os.companyId&&os.companyId!==companyId)throw new Error('尚未取得此作業系統的使用授權。');if(!release)throw new Error('此作業系統尚未發布。');p.specs.osId=os.id;p.specs.osVersion=release.version;break;}
 case 'engineering':beginEngineering(s,companyId,a.productId);break;
 case 'launch':launch(s,companyId,a.productId);break;
 case 'endProduct':endProduct(s,companyId,a.productId);break;
 case 'support':extendSupport(s,companyId,a.productId,a.years);break;
 case 'production':{const p=owned(s.products,a.productId,companyId);if(a.mode==='own'){if(!a.assetId)throw new Error('請選擇工廠。');const asset=owned(s.assets,a.assetId,companyId);if(asset.kind!=='factory')throw new Error('消費裝置需使用組裝工廠。');}p.productionPlan={mode:a.mode,assetId:a.mode==='odm'?null:a.assetId,dailyUnits:a.dailyUnits,overtime:a.overtime};break;}
 case 'research':return startResearch(s,companyId,a.technologyId,a.budget).id;
 case 'researchBudget':{const p=owned(s.research,a.researchId,companyId);if(p.complete)throw new Error('此研究已完成。');p.budget=a.budget;break;}
 case 'allocateTeam':allocateTeam(s,companyId,a.teamId,a.allocations);break;
 case 'equipment':investEquipment(s,companyId,a.teamId,a.amount);break;
 case 'hire':hire(s,companyId,a.teamId,a.count);break;
 case 'layoff':layoff(s,companyId,a.teamId,a.count);break;
 case 'addTeam':return addTeam(s,companyId,a.name,a.domain).id;
 case 'team':{const t=owned(s.teams,a.teamId,companyId);t.salary=a.salary;t.training=a.training;break;}
 case 'order':return orderComponent(s,companyId,a.supplierId,a.offerId,a.quantity,a.mode).id;
 case 'batchOrder':return orderProductComponents(s,companyId,a.productId,a.units,a.mode).map(order=>order.id).join(',');
 case 'foundryOrder':return orderFoundry(s,companyId,a.supplierId,a.offerId,a.componentId,a.wafers).id;
 case 'cancelOrder':cancelOrder(s,companyId,a.orderId);break;
 case 'clearInventory':clearInventory(s,companyId,a.inventoryId,a.quantity,a.unitPrice);break;
 case 'reserveInventory':reserveRepairInventory(s,companyId,a.inventoryId,a.quantity);break;
 case 'buildAsset':return buildAsset(s,companyId,a.name,a.kind,a.domain).id;
 case 'allocateAsset':allocateAsset(s,companyId,a.assetId,a.allocations);break;
 case 'maintainAsset':maintainAsset(s,companyId,a.assetId);break;
 case 'sellAsset':sellAsset(s,companyId,a.assetId);break;
 case 'upgradeFab':upgradeFab(s,companyId,a.assetId,a.technologyId);break;
 case 'companyProfile':{const company=byId(s.companies,companyId);company.name=a.name;company.brand=a.brand;break;}
 case 'loan':borrow(s,companyId,a.amount);break;
 case 'repay':repay(s,companyId,a.amount);break;
 case 'equity':raiseEquity(s,companyId,a.amount,a.ipo);break;
 case 'campaign':return startCampaign(s,companyId,a).id;
 case 'osBudget':{const os=owned(s.operatingSystems,a.osId,companyId);os.budget=a.budget;if(a.supportYears!==undefined)os.supportYears=a.supportYears;break;}
 case 'releaseOS':releaseOS(s,companyId,a.osId);break;
 case 'startOSVersion':startOSVersion(s,companyId,a.osId,a.budget);break;
 case 'servicePlan':{const service=owned(s.services,a.serviceId,companyId);service.budget=a.budget;service.monthlyPrice=a.monthlyPrice;break;}
 case 'createOS':return createOS(s,companyId,a.name,a.budget).id;
 case 'createService':return createService(s,companyId,a.osId,a.name,a.kind,a.monthlyPrice,a.budget).id;
 }
}
/** UI and AI both submit data here; a rejected action never partially mutates authoritative state. */
export function executeAction(state:GameState,companyId:string,input:unknown):{state:GameState;entityId?:string}{
 const parsed=actionSchema.safeParse(input);if(!parsed.success)throw new Error('操作資料不合法：請檢查欄位、數量與分配比例。');
 const company=byId(state.companies,companyId);if(company.insolvent)throw new Error('公司已無法持續營運。');
 // ponytail: clone per user/strategic action; switch to structural sharing if measured large-save latency warrants it.
 const next=structuredClone(state);const entityId=apply(next,companyId,parsed.data);updateFinancialProfit(next,companyId);return{state:next,entityId};
}
export function executeActionBatch(state:GameState,companyId:string,inputs:unknown[]){if(inputs.length>50)throw new Error('單次策略最多 50 個動作。');let next=state;for(const input of inputs)next=executeAction(next,companyId,input).state;return next;}
