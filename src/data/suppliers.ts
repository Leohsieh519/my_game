import {categories,domainFor} from './catalog';
import {gameDate,yearOf,type Component,type FoundryOffer,type GameState,type Offer} from '../engine/model';
import {generatedDetails} from '../engine/hardware';

type ExternalCategory='cpu'|'gpu'|'soc'|'npu'|'modem'|'ram'|'memory'|'storage'|'display'|'sensor'|'battery';
type Positioning=NonNullable<Offer['positioning']>;
interface SupplierProfile {
 id:string;name:string;families:Partial<Record<ExternalCategory,string>>;positioning:Positioning;
 price:number;quality:number;reliability:number;moq:number;leadTime:number;capacity:number;
}

/** Supplier names and product families follow official vendor catalogs; all prices are game balance values. */
export const supplierProfiles:SupplierProfile[]=[
 {id:'qualcomm',name:'Qualcomm',families:{soc:'Snapdragon 行動平台',modem:'Snapdragon X 數據機',npu:'Hexagon AI 加速器'},positioning:'高階',price:1.08,quality:0.93,reliability:0.94,moq:200,leadTime:28,capacity:18000},
 {id:'amd',name:'AMD',families:{cpu:'Ryzen 處理器',gpu:'Radeon GPU',npu:'Instinct AI 加速器'},positioning:'高階',price:1.05,quality:0.92,reliability:0.93,moq:150,leadTime:32,capacity:16000},
 {id:'nvidia',name:'NVIDIA',families:{gpu:'GeForce GPU',npu:'Tensor AI 加速器'},positioning:'高階',price:1.18,quality:0.95,reliability:0.94,moq:100,leadTime:38,capacity:12000},
 {id:'sony-semiconductor',name:'Sony Semiconductor Solutions',families:{sensor:'Exmor / LYTIA 影像感測器'},positioning:'高階',price:1.12,quality:0.95,reliability:0.95,moq:300,leadTime:30,capacity:22000},
 {id:'samsung',name:'Samsung Electronics',families:{soc:'Exynos 行動平台',ram:'LPDDR 記憶體',memory:'DRAM 記憶體',storage:'V-NAND 儲存',display:'OLED 顯示面板',sensor:'ISOCELL 影像感測器'},positioning:'主流',price:1,quality:0.92,reliability:0.93,moq:300,leadTime:27,capacity:26000},
 {id:'mediatek',name:'MediaTek',families:{soc:'Dimensity / Helio 行動平台',modem:'M 系列數據機'},positioning:'主流',price:0.9,quality:0.89,reliability:0.91,moq:300,leadTime:24,capacity:24000},
 {id:'intel',name:'Intel',families:{cpu:'Core 處理器',gpu:'Arc GPU',npu:'AI Boost 加速器'},positioning:'主流',price:1.02,quality:0.92,reliability:0.94,moq:150,leadTime:31,capacity:18000},
 {id:'micron',name:'Micron',families:{ram:'LPDDR 記憶體',memory:'DRAM 記憶體',storage:'NAND / SSD 儲存'},positioning:'主流',price:0.95,quality:0.91,reliability:0.94,moq:500,leadTime:22,capacity:32000},
 {id:'sk-hynix',name:'SK hynix',families:{ram:'LPDDR 記憶體',memory:'DRAM 記憶體',storage:'NAND 儲存'},positioning:'主流',price:0.96,quality:0.92,reliability:0.94,moq:500,leadTime:23,capacity:30000},
 {id:'boe',name:'BOE',families:{display:'LCD / OLED 顯示面板'},positioning:'平價',price:0.82,quality:0.86,reliability:0.89,moq:500,leadTime:20,capacity:36000},
 {id:'lg-display',name:'LG Display',families:{display:'LCD / OLED 顯示面板'},positioning:'高階',price:1.07,quality:0.93,reliability:0.93,moq:400,leadTime:29,capacity:24000},
 {id:'panasonic-energy',name:'Panasonic Energy',families:{battery:'鋰離子電池'},positioning:'高階',price:1.08,quality:0.95,reliability:0.97,moq:500,leadTime:26,capacity:30000},
];

const basePrice:Record<ExternalCategory,number>={cpu:1100,gpu:1450,soc:720,npu:900,modem:260,ram:180,memory:210,storage:260,display:780,sensor:520,battery:280};
const basePower:Record<ExternalCategory,number>={cpu:38,gpu:70,soc:5,npu:12,modem:1.8,ram:1.5,memory:2,storage:1.2,display:3,sensor:1.5,battery:0};
const progressWeight:Record<ExternalCategory,number>={cpu:1,gpu:1,soc:1,npu:1.15,modem:0.55,ram:0.55,memory:0.55,storage:0.65,display:0.4,sensor:0.55,battery:0.2};
const dimensions:Record<ExternalCategory,[number,number,number]>={cpu:[40,40,2],gpu:[45,45,2],soc:[12,12,1],npu:[22,22,2],modem:[10,10,1],ram:[12,10,1],memory:[16,12,1],storage:[20,15,2],display:[145,68,1],sensor:[12,12,5],battery:[65,105,4]};
const generationYear=(year:number)=>2007+Math.floor(Math.max(0,year-2007)/2)*2;
const componentId=(profileId:string,category:ExternalCategory,year:number)=>`external-${profileId}-${category}-${year}`;
const offerId=(profileId:string,category:ExternalCategory,year:number)=>`offer-${profileId}-${category}-${year}`;
const foundryProfiles=[{id:'tsmc',name:'TSMC',price:1.08,quality:0.96,reliability:0.97,capacity:1800},{id:'samsung',name:'Samsung Electronics',price:1,quality:0.93,reliability:0.94,capacity:1500},{id:'intel',name:'Intel',price:1.04,quality:0.92,reliability:0.95,capacity:1200}] as const;

function progression(year:number){
 const elapsed=Math.max(0,year-2007),historical=1+0.12*Math.min(elapsed,19);
 return historical+Math.log2(1+Math.max(0,elapsed-19))*0.45;
}
function generationName(family:string,year:number){return year<=2026?`${family} ${year} 世代`:`${family} 未來 G${Math.floor((year-2027)/2)+1}`;}
function makeComponent(profile:SupplierProfile,category:ExternalCategory,year:number):Component{
 const progress=progression(year),performance=(1+(progress-1)*progressWeight[category])*(profile.positioning==='高階'?1.08:profile.positioning==='平價'?0.9:1);
 const chip=['cpu','gpu','soc','npu','modem'].includes(category),node=chip?Math.max(1.4,65*Math.pow(0.84,Math.min(30,year-2007))):0;
 const efficiency=1+(progress-1)*0.55,power=basePower[category]*(1+(performance-1)*0.35)/efficiency;
 const component:Component={id:componentId(profile.id,category,year),companyId:null,name:generationName(profile.families[category]!,year),category,domain:domainFor(category),year,level:Math.min(100,1+Math.floor((year-2007)/4)),technologyId:null,performance,power,size:dimensions[category],unitCost:Math.round(basePrice[category]*profile.price*(1+Math.min(4,Math.max(0,year-2007)*0.018))),quality:profile.quality,reliability:profile.reliability,maturity:Math.max(0.72,profile.quality-0.04),node,dieArea:chip?Math.round(70+performance*28):0,source:'外購'};
 component.details=generatedDetails(component);return component;
}
function makeOffer(profile:SupplierProfile,category:ExternalCategory,year:number,component:Component):Offer{
 return {id:offerId(profile.id,category,year),componentId:component.id,price:component.unitCost,moq:profile.moq,leadTime:profile.leadTime,capacity:profile.capacity,quality:profile.quality,reliability:profile.reliability,discount:profile.positioning==='平價'?0.07:0.05,term:90,cancellationFee:0.12,availableFrom:year,availableUntil:year+1,positioning:profile.positioning};
}
function makeFoundryOffer(profile:typeof foundryProfiles[number],year:number):FoundryOffer{const elapsed=Math.max(0,year-2007),node=Math.max(1.4,65*Math.pow(0.84,Math.min(30,elapsed)));return {id:`foundry-${profile.id}-${year}`,node,waferPrice:Math.round(1300*profile.price*(1+Math.min(3,elapsed*0.02))),moq:2,leadTime:35,capacity:profile.capacity,yield:Math.max(0.72,profile.quality-0.06),quality:profile.quality,reliability:profile.reliability,availableFrom:year,availableUntil:year+1};}
function ensureGeneration(s:GameState,year:number){
 const added:Component[]=[];
 for(const profile of supplierProfiles){
  let supplier=s.suppliers.find(x=>x.id===`supplier-${profile.id}`);
  if(!supplier){supplier={id:`supplier-${profile.id}`,name:profile.name,offers:[]};s.suppliers.push(supplier);}
  for(const category of Object.keys(profile.families) as ExternalCategory[]){
   const id=componentId(profile.id,category,year);let component=s.components.find(x=>x.id===id);
   if(!component){component=makeComponent(profile,category,year);s.components.push(component);added.push(component);}
   if(!supplier.offers.some(x=>x.id===offerId(profile.id,category,year)))supplier.offers.push(makeOffer(profile,category,year,component));
  }
 }
 for(const profile of foundryProfiles){let supplier=s.suppliers.find(x=>x.id===`supplier-${profile.id}`);if(!supplier){supplier={id:`supplier-${profile.id}`,name:profile.name,offers:[]};s.suppliers.push(supplier);}supplier.foundryOffers??=[];if(!supplier.foundryOffers.some(x=>x.id===`foundry-${profile.id}-${year}`))supplier.foundryOffers.push(makeFoundryOffer(profile,year));}
 return added;
}

export function initializeSupplierMarket(s:GameState){
 const current=generationYear(yearOf(s));for(const delta of [4,2,0])if(current-delta>=2007)ensureGeneration(s,current-delta);
 const component=s.components.find(c=>c.id.endsWith(`-${current}`));
 if(component)s.news.push({id:`supplier-market-${current}`,day:s.day,companyId:null,title:`${current} 供應市場開始報價`,body:'Qualcomm、AMD、NVIDIA、Sony、Samsung 等供應商已開放本世代元件採購；報價、MOQ、交期與共享產能均會影響交付。',kind:'供應鏈',entityType:'component',entityId:component.id});
}
export function supplierMarketDay(s:GameState){
 const currentYear=yearOf(s),previousYear=gameDate({startYear:s.startYear,day:Math.max(0,s.day-1)}).getUTCFullYear();
 if(currentYear===previousYear)return;
 const generation=generationYear(currentYear),added=ensureGeneration(s,generation);if(!added.length)return;
 s.news.push({id:`supplier-market-${generation}`,day:s.day,companyId:null,title:`${generation>2026?'未來 ':''}${generation} 元件世代開放採購`,body:'供應商依世界科技前沿與歷史趨勢推出新一代 CPU、GPU、SoC、AI、記憶體、顯示、感測器與電池元件。',kind:'供應鏈',entityType:'component',entityId:added[0].id});
}
export function offerAvailable(offer:Offer,year:number){return (offer.availableFrom===undefined||offer.availableFrom<=year)&&(offer.availableUntil===undefined||offer.availableUntil>=year);}
export function activeSupplierOffers(s:GameState){const year=yearOf(s);return s.suppliers.flatMap(supplier=>supplier.offers.filter(offer=>offerAvailable(offer,year)).map(offer=>({supplier,offer,component:s.components.find(c=>c.id===offer.componentId)!}))).filter(x=>x.component);}
export function activeFoundryOffers(s:GameState){const year=yearOf(s);return s.suppliers.flatMap(supplier=>(supplier.foundryOffers??[]).filter(offer=>offer.availableFrom<=year&&offer.availableUntil>=year).map(offer=>({supplier,offer})));}
export const externalCategories=Object.keys(basePrice) as ExternalCategory[];
export const categoryName=(category:ExternalCategory)=>categories[category];
