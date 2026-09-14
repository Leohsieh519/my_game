import {activeSupplierOffers} from '../data/suppliers';
import {channels} from '../data/catalog';
import {purchaseB2B} from './b2b';
import {autoLayout} from './design';
import {endProduct} from './lifecycle';
import {startCampaign} from './marketing';
import {yearOf,type Category,type Company,type GameState,type Segment} from './model';
import {orderComponent} from './procurement';
import {addSKU,beginEngineering,createGeneration,createLine,launch,selectComponent} from './products';
import {allocateTeam,startResearch} from './research';

const deviceTypes:Category[]=['phone','laptop','tablet'];
const slots:Record<string,Category[]>={phone:['soc','ram','storage','display','sensor','battery','modem'],tablet:['soc','ram','storage','display','battery','modem'],laptop:['cpu','gpu','ram','storage','display','battery']};

function supplierChoice(s:GameState,company:Company,category:Category){
 const choices=activeSupplierOffers(s).filter(x=>x.component.category===category);
 const score=(choice:typeof choices[number])=>company.difficulty===1?-choice.offer.price:company.difficulty===2?choice.component.performance/choice.offer.price:choice.component.performance*choice.offer.quality*choice.offer.reliability/choice.offer.price;
 return choices.sort((a,b)=>score(b)-score(a))[0];
}
function replenish(s:GameState,company:Company,productId:string){
 const product=s.products.find(x=>x.id===productId);if(!product)return;
 for(const componentId of new Set(Object.values(product.components))){
  const open=s.orders.some(o=>o.companyId===company.id&&o.componentId===componentId&&!['已交貨','已取消'].includes(o.status));if(open)continue;
  const choice=activeSupplierOffers(s).find(x=>x.component.id===componentId);if(!choice)continue;
  const stock=s.inventory.find(x=>x.companyId===company.id&&x.componentId===componentId)?.quantity??0;if(stock>=choice.offer.moq)continue;
  try{orderComponent(s,company.id,choice.supplier.id,choice.offer.id,choice.offer.moq,company.strategy.supplierMode);}catch{/* Existing plan continues when cash or shared capacity is unavailable. */}
 }
}
function createPortfolio(s:GameState,company:Company,index:number){
 const category=deviceTypes[index%deviceTypes.length],line=createLine(s,company.id,`${company.brand} ${category==='phone'?'Phone':category==='laptop'?'Book':'Tab'}`,category,company.strategy.segment),product=createGeneration(s,company.id,line.id,`${company.brand} One`);
 const selected:Record<string,number>={};for(const slot of slots[category]??[]){const choice=supplierChoice(s,company,slot);if(!choice)continue;selectComponent(s,company.id,product.id,slot,choice.component.id);selected[slot]=choice.component.level;}
 const level=Math.max(1,...Object.values(selected));product.specs.cpuCores=category==='laptop'?2:4;product.specs.clock=category==='laptop'?1.2:1.5;product.specs.ram=Math.min(32,2**Math.min(5,1+Math.ceil(level/2)));product.specs.storage=Math.min(2048,32*2**Math.min(6,Math.ceil(level/2)));product.specs.refresh=Math.min(240,60+Math.floor(level/2)*30);product.specs.brightness=400+level*80;product.specs.npuTops=Math.max(0,(level-2)*5);product.specs.modem=yearOf(s)>=2019?'5G':'4G';product.design.cooling=category==='laptop'?45:22;product.design.parts=autoLayout(product.design);product.brief.targetPrice=company.strategy.segment==='budget'?[3500,9000]:company.strategy.segment==='premium'?[18000,45000]:[7000,24000];
 for(const componentId of Object.values(product.components)){const choice=activeSupplierOffers(s).find(x=>x.component.id===componentId);if(choice)try{orderComponent(s,company.id,choice.supplier.id,choice.offer.id,choice.offer.moq,company.strategy.supplierMode);}catch{/* A valid product may wait for a later supply window. */}}
 beginEngineering(s,company.id,product.id);company.strategy.status='confirmed';company.strategy.confirmedDay=s.day;return product;
}
function operatePortfolio(s:GameState,company:Company,index:number){
 let products=s.products.filter(p=>p.companyId===company.id);if(!products.length)products=[createPortfolio(s,company,index)];
 for(const product of products){
  if(product.stage==='design'&&Object.keys(product.components).length){product.design.parts=autoLayout(product.design);beginEngineering(s,company.id,product.id);}
  replenish(s,company,product.id);
  if(product.stage==='ready'){
   if(!s.skus.some(x=>x.productId===product.id)){const price=Math.round((product.brief.targetPrice[0]+product.brief.targetPrice[1])/2*company.strategy.priceMultiplier);addSKU(s,company.id,product.id,{name:'標準版',ram:product.specs.ram,storage:product.specs.storage,color:product.design.color,price,allocation:1});}
   launch(s,company.id,product.id);product.productionPlan={assetId:null,mode:'odm',dailyUnits:company.strategy.productionTarget,overtime:false};
  }
  if(product.stage==='launched'){
   product.productionPlan.dailyUnits=Math.max(1,Math.round(company.strategy.productionTarget*(product.shortage>0?1.25:1)));
   if(s.day%30===0)for(const sku of s.skus.filter(x=>x.productId===product.id)){const highStock=sku.inventory>product.productionPlan.dailyUnits*45;sku.price=Math.max(1,Math.round(sku.price*(product.shortage>0?1.02:highStock?0.97:1)));}
   if(product.launchDay!==null&&s.day-product.launchDay>720){endProduct(s,company.id,product.id);const line=s.lines.find(x=>x.id===product.lineId);if(line&&!s.products.some(x=>x.lineId===line.id&&x.stage!=='ended')){const next=createGeneration(s,company.id,line.id,`${company.brand} ${product.generation+1}`,{specs:true,design:true,os:true,positioning:true,skus:false});for(const slot of slots[next.category]??[]){const choice=supplierChoice(s,company,slot);if(choice)selectComponent(s,company.id,next.id,slot,choice.component.id);}beginEngineering(s,company.id,next.id);}}
  }
 }
}
function operateResearch(s:GameState,company:Company){
 if(s.day%30!==1||s.research.some(x=>x.companyId===company.id&&!x.complete))return;
 const team=s.teams.find(t=>t.companyId===company.id&&t.domain===company.strategy.rdDomain);if(!team||team.headcount<=0)return;
 const tech=s.technologies.filter(t=>t.domain===company.strategy.rdDomain&&!company.technologies[t.id]&&!s.research.some(r=>r.companyId===company.id&&r.technologyId===t.id)&&t.prerequisites.every(id=>company.technologies[id])).sort((a,b)=>a.level-b.level||a.frontierYear-b.frontierYear)[0];if(!tech)return;
 try{const project=startResearch(s,company.id,tech.id,Math.min(1200,Math.max(300,company.cash*0.0002)));allocateTeam(s,company.id,team.id,{[project.id]:0.65});}catch{/* Strategy waits when its own resource checks reject the action. */}
}
function operateMarketing(s:GameState,company:Company){
 if(s.day%90!==0)return;const product=s.products.find(p=>p.companyId===company.id&&p.stage==='launched');if(!product)return;
 const active=s.campaigns.some(c=>c.companyId===company.id&&s.day>=c.start&&s.day<c.start+c.duration);if(active)return;
 const budget=Math.min(90_000,Math.max(9_000,company.cash*company.strategy.marketingRatio));if(company.cash<budget/30)return;
 try{startCampaign(s,company.id,{productId:product.id,regionId:product.brief.markets[0],segment:product.brief.segment,channel:channels[indexFor(company.id,channels.length)],budget,duration:30,creative:0.55+company.difficulty*0.1});}catch{/* Keep the prior campaign plan when validation rejects it. */}
}
function indexFor(id:string,length:number){return [...id].reduce((n,c)=>n+c.charCodeAt(0),0)%length;}
function operateB2B(s:GameState,company:Company){
 if(s.day%30!==0||s.b2b.some(o=>o.buyerId===company.id&&['待履約','逾期'].includes(o.status)))return;
 const offer=s.components.filter(c=>c.companyId===s.playerId&&c.b2bPrice!=null).sort((a,b)=>a.b2bPrice!-b.b2bPrice!)[0];if(!offer)return;
 const quantity=Math.max(1,Math.min(100,Math.floor(company.cash/offer.b2bPrice!/20)));try{purchaseB2B(s,company.id,offer.id,quantity);}catch{/* The local validator owns the final B2B decision. */}
}

/** Daily AI operations execute locally from the last confirmed strategy; Gemini is never on the simulation hot path. */
export function aiOperationalDay(s:GameState){
 s.companies.filter(c=>c.id!==s.playerId&&!c.insolvent).forEach((company,index)=>{try{operatePortfolio(s,company,index);operateResearch(s,company);operateMarketing(s,company);operateB2B(s,company);delete company.strategy.error;}catch(error){company.strategy.error=error instanceof Error?error.message:'AI 營運失敗';}});
}
