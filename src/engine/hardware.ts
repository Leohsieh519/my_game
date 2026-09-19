import type {Category,Component,ComponentDetails,GameState,Product} from './model';

export type HardwareSlot='soc'|'cpu'|'gpu'|'ram'|'storage'|'display'|'sensor'|'battery'|'modem'|'mainboard';

const mobile=new Set<Category>(['phone','tablet','watch','vr','mr','glasses']);
const computers=new Set<Category>(['laptop','desktop','miniPC','workstation','aio']);

export function generatedDetails(component:Pick<Component,'id'|'category'|'year'|'performance'>):ComponentDetails{
 const year=component.year,high=component.id.includes('qualcomm')||component.id.includes('sony-semiconductor')||component.id.includes('lg-display')||component.id.includes('panasonic-energy')||component.id.includes('nvidia'),score=Math.round(component.performance*1000);
 if(component.category==='soc')return {architecture:'ARM',integrates:['cpu','gpu',...(year>=2017?['npu' as const]:[]),'modem'],cpuCores:year<2011?1:Math.min(12,2+Math.floor((year-2009)/2)),clock:+Math.min(4,.8+(year-2007)*.12).toFixed(1),cpuScore:score,gpuScore:Math.round(score*(high?1.08:.88)),npuTops:year<2017?0:+Math.pow(1.32,year-2017).toFixed(1),modem:year<2010?'3G':year<2019?'4G LTE':'5G'};
 if(component.category==='cpu')return {architecture:'x86-64',cpuCores:year<2011?2:Math.min(32,2+Math.floor((year-2009)/2)*2),clock:+Math.min(5.8,2.2+(year-2007)*.11).toFixed(1),cpuScore:score};
 if(component.category==='gpu')return {gpuScore:Math.round(score*1.25)};
 if(component.category==='npu')return {npuTops:+Math.max(1,component.performance*8).toFixed(1)};
 if(component.category==='modem')return {modem:year<2010?'3G':year<2019?'4G LTE':'5G'};
 if(component.category==='display'){
  const resolution:[number,number]=year<2010?[480,800]:year<2014?[720,1280]:year<2018?[1080,1920]:[1440,3200];
  return {panel:component.id.includes('boe')?'LCD':high?'OLED':'AMOLED',resolution,refresh:year<2017?60:high?120:90,brightness:Math.round((350+(year-2007)*25)*(high?1.15:1))};
 }
 if(component.category==='sensor')return {megapixels:year<2010?(high?8:5):Math.min(200,8+(year-2009)*4),sensorSize:+Math.min(.77,.28+(year-2007)*.012+(high?.04:0)).toFixed(2)};
 if(component.category==='battery')return {energyDensity:Math.round(520+(year-2007)*9+(high?35:0)),voltage:year<2013?3.7:3.85};
 return {};
}

export function componentDetails(component:Component):ComponentDetails{return {...generatedDetails(component),...component.details};}

export function componentSupplier(state:GameState,componentId:string){return state.suppliers.find(s=>s.offers.some(o=>o.componentId===componentId))?.name??(state.components.find(c=>c.id===componentId)?.companyId?'自研／自製':'供應商未標示');}

export function hardwareSlots(product:Product,state:GameState):{required:HardwareSlot[];optional:HardwareSlot[]}{
 if(mobile.has(product.category)){
  const integrated=integratedSlots(state,product);
  return {required:['soc','ram','storage','display','sensor','battery'],optional:integrated.has('modem')?[]:['modem']};
 }
 if(computers.has(product.category)){
  const platform:HardwareSlot=product.components.soc?'soc':'cpu',alternative:HardwareSlot=platform==='soc'?'cpu':'soc';
  return {required:[platform,'ram','storage',...(['laptop','aio'].includes(product.category)?['display' as const]:[]),...(product.category==='laptop'?['battery' as const]:[])],optional:[alternative,'gpu']};
 }
 if(['tws','headphones'].includes(product.category))return {required:['battery'],optional:[]};
 return {required:[],optional:[]};
}

export function missingHardware(state:GameState,product:Product){return hardwareSlots(product,state).required.filter(slot=>!product.components[slot]);}

export function integratedSlots(state:GameState,product:Product){const soc=state.components.find(c=>c.id===product.components.soc);return new Set(soc?componentDetails(soc).integrates??[]:[]);}

export function effectiveComponentSlots(state:GameState,product:Product){const integrated=integratedSlots(state,product);return (Object.keys(product.components) as HardwareSlot[]).filter(slot=>slot==='soc'||(slot==='gpu'&&computers.has(product.category))||!integrated.has(slot as 'cpu'|'gpu'|'npu'|'modem'));}

export function batteryFacts(state:GameState,product:Product){
 const component=state.components.find(c=>c.id===product.components.battery),details=component?componentDetails(component):{},density=details.energyDensity??700,voltage=details.voltage??3.85,d=product.design,volume=Math.max(0,d.width-8)*.82*Math.max(0,d.height-8)*.5*Math.max(1,d.thickness-3),maxWh=volume/1_000_000*density;
 return {component,density,voltage,maxWh,capacityMah:Math.round(d.batteryWh*1000/voltage),maxMah:Math.round(maxWh*1000/voltage)};
}

export function applyComponentSpecifications(state:GameState,product:Product,component:Component){
 const details=componentDetails(component);
 if(component.category==='soc'||component.category==='cpu'){
  if(details.cpuCores)product.specs.cpuCores=details.cpuCores;if(details.clock)product.specs.clock=details.clock;
  if(details.gpuScore)product.specs.gpuCores=Math.max(1,Math.round(details.gpuScore/200));if(details.npuTops!==undefined)product.specs.npuTops=details.npuTops;if(details.modem)product.specs.modem=details.modem;
 }
 if(component.category==='display'&&details.resolution){product.specs.resolutionWidth=details.resolution[0];product.specs.resolution=details.resolution[1];if(details.refresh)product.specs.refresh=details.refresh;if(details.brightness)product.specs.brightness=details.brightness;}
 if(component.category==='sensor'){if(details.megapixels)product.specs.megapixels=details.megapixels;if(details.sensorSize)product.specs.sensorSize=details.sensorSize;}
 if(component.category==='modem'&&details.modem)product.specs.modem=details.modem;
 if(component.category==='battery'){const facts=batteryFacts(state,product);product.design.batteryWh=Math.min(product.design.batteryWh,facts.maxWh);}
}
