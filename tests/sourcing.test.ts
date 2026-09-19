import {test} from 'node:test';import assert from 'node:assert/strict';
import {newGame} from '../src/engine/newGame';import {executeAction} from '../src/engine/actions';import {createGeneration,createLine,addSKU,beginEngineering,unitCosts} from '../src/engine/products';import {derivePerformance} from '../src/engine/design';import {inventoryFor,productProcurementPlan} from '../src/engine/procurement';import {manufacturingDay} from '../src/engine/manufacturing';import {sourcingForSlot,sourcingRequirements} from '../src/engine/sourcing';import {B} from '../src/data/balance';import {exportSave,importSave} from '../src/services/persistence';import {activeSupplierOffers} from '../src/data/suppliers';import {componentDetails,effectiveComponentSlots,missingHardware} from '../src/engine/hardware';

function setup(){const s=newGame({companyName:'多來源',brandName:'多來源',year:2007,capital:9_000_000,aiCount:0,difficulty:1}),line=createLine(s,'player','S','phone','mainstream'),p=createGeneration(s,'player',line.id,'S1');for(const [id,name,cost,performance,reliability] of [['a','A',100,1,0.8],['b','B',200,2,0.9]] as const)s.components.push({id,companyId:null,name,category:'soc',domain:'semiconductor',year:2007,level:1,technologyId:null,performance,power:5,size:[10,10,1],unitCost:cost,quality:reliability,reliability,maturity:1,node:65,dieArea:100,source:'外購'});return {s,p};}

test('雙來源比例影響成本與性能，分散來源提高可靠度並收取整合成本',()=>{let {s,p}=setup();s=executeAction(s,'player',{type:'sourcing',productId:p.id,slot:'soc',allocations:{a:0.7,b:0.3}}).state;p=s.products[0];assert.deepEqual(sourcingForSlot(s,p,'soc').map(x=>[x.component.id,x.share]),[['a',0.7],['b',0.3]]);assert.equal(unitCosts(s,p).componentCost,130);assert.ok(Math.abs(derivePerformance(s,p).peak-3.12)<1e-9);assert.ok(derivePerformance(s,p).reliability>0.83);const cash=s.companies[0].cash;beginEngineering(s,'player',p.id);assert.equal(cash-s.companies[0].cash,B.engineering.multiSourceIntegrationCost);assert.equal(p.developmentCost,B.engineering.multiSourceIntegrationCost);});

test('多來源量產跨日精確維持 70/30，任何來源短缺都會限制產量',()=>{let {s,p}=setup();s=executeAction(s,'player',{type:'sourcing',productId:p.id,slot:'soc',allocations:{a:0.7,b:0.3}}).state;p=s.products[0];for(const id of ['a','b']){const item=inventoryFor(s,'player',id);item.quantity=10;item.value=item.quantity*(id==='a'?100:200);}p.stage='ready';p.productionPlan.dailyUnits=1;addSKU(s,'player',p.id,{name:'標準',ram:2,storage:32,color:'#ffffff',price:3000,allocation:1});for(let i=0;i<10;i++)manufacturingDay(s);assert.equal(inventoryFor(s,'player','a').quantity,3);assert.equal(inventoryFor(s,'player','b').quantity,7);const firstBatch=s.skus[0].manufactured;for(let i=0;i<10;i++)manufacturingDay(s);assert.ok(s.skus[0].manufactured>firstBatch&&s.skus[0].manufactured<19);assert.equal(inventoryFor(s,'player','a').quantity,0);assert.ok(inventoryFor(s,'player','b').quantity>0);const restored=importSave(exportSave(s));assert.deepEqual(restored.products[0].sourcingCredit,s.products[0].sourcingCredit);});

test('供應分配必須同類、合計 100%，失敗不改動原狀態',()=>{const {s,p}=setup(),snapshot=structuredClone(s);assert.throws(()=>executeAction(s,'player',{type:'sourcing',productId:p.id,slot:'soc',allocations:{a:0.7,b:0.2}}));assert.deepEqual(s,snapshot);const bad=structuredClone(s);bad.products[0].components.soc='a';bad.products[0].suppliers={a:0.7,b:0.2};assert.throws(()=>importSave(JSON.stringify({format:'DeviceTycoon',state:bad})));});

test('整合式 SoC 取代離散 CPU、GPU 與基帶，BOM 不會重複消耗',()=>{
 let s=newGame({companyName:'整合',brandName:'整合',year:2007,capital:9_000_000,aiCount:0,difficulty:1}),line=createLine(s,'player','S','phone','mainstream'),product=createGeneration(s,'player',line.id,'S1'),offers=activeSupplierOffers(s),cpu=offers.find(x=>x.component.category==='cpu')!.component,gpu=offers.find(x=>x.component.category==='gpu')!.component,modem=offers.find(x=>x.component.category==='modem')!.component,soc=offers.find(x=>x.component.category==='soc')!.component;
 for(const [slot,component] of [['cpu',cpu],['gpu',gpu],['modem',modem]] as const)s=executeAction(s,'player',{type:'component',productId:product.id,slot,componentId:component.id}).state;
 s=executeAction(s,'player',{type:'component',productId:product.id,slot:'soc',componentId:soc.id}).state;product=s.products.find(x=>x.id===product.id)!;
 assert.equal(componentDetails(soc).architecture,'ARM');assert.deepEqual(Object.keys(product.components),['soc']);assert.deepEqual(Object.keys(sourcingRequirements(s,product,10).counts),[soc.id]);
});

test('電腦可改用 ARM SoC 並保留獨立 GPU',()=>{
 for(const category of ['laptop','desktop'] as const){
  let s=newGame({companyName:'多架構',brandName:'多架構',year:2026,capital:9_000_000,aiCount:0,difficulty:1}),line=createLine(s,'player','電腦',category,'mainstream'),product=createGeneration(s,'player',line.id,'電腦一代'),offers=activeSupplierOffers(s),cpu=offers.find(x=>x.component.category==='cpu')!.component,soc=offers.find(x=>x.component.category==='soc')!.component,gpu=offers.find(x=>x.component.category==='gpu')!.component;
  for(const [slot,component] of [['cpu',cpu],['gpu',gpu],['soc',soc]] as const)s=executeAction(s,'player',{type:'component',productId:product.id,slot,componentId:component.id}).state;
  for(const slot of ['ram','storage',...(category==='laptop'?['display','battery'] as const:[])] as const){const component=offers.find(x=>x.component.category===slot)!.component;s=executeAction(s,'player',{type:'component',productId:product.id,slot,componentId:component.id}).state;}
  product=s.products.find(x=>x.id===product.id)!;
  assert.equal(product.components.cpu,undefined);assert.equal(product.components.soc,soc.id);assert.equal(product.components.gpu,gpu.id);assert.deepEqual(missingHardware(s,product),[]);assert.ok(effectiveComponentSlots(s,product).includes('gpu'));
  const counts=sourcingRequirements(s,product,10).counts;assert.equal(counts[soc.id],10);assert.equal(counts[gpu.id],10);assert.equal(counts[cpu.id],undefined);
 }
});

test('產品設計可一次計算並下單整批缺料',()=>{
 let s=newGame({companyName:'整批',brandName:'整批',year:2007,capital:9_000_000,aiCount:0,difficulty:1}),line=createLine(s,'player','S','phone','mainstream'),product=createGeneration(s,'player',line.id,'S1'),offers=activeSupplierOffers(s);
 for(const slot of ['soc','ram','storage','display','sensor','battery'] as const){const component=offers.find(x=>x.component.category===slot)!.component;s=executeAction(s,'player',{type:'component',productId:product.id,slot,componentId:component.id}).state;}
 const plan=productProcurementPlan(s,'player',product.id,100,'contract');assert.equal(plan.length,6);assert.ok(plan.every(row=>row.quantity>=row.missing&&row.offerId));
 s=executeAction(s,'player',{type:'batchOrder',productId:product.id,units:100,mode:'contract'}).state;assert.equal(s.orders.length,6);assert.ok(productProcurementPlan(s,'player',product.id,100,'contract').every(row=>row.quantity===0));
});
