import {z} from 'zod';
import { B } from '../data/balance';
import { byId, clamp, type Category, type Design, type GameState, type InternalPart, type Product, type Specifications, type SKU } from './model';
import {sourcingForSlot,sourcingReliability} from './sourcing';
import {osMetrics} from './software';
import {batteryFacts} from './hardware';
export function defaultDesign(category:Category):Design {
 const size:Partial<Record<Category,[number,number,number]>>={phone:[150,72,9],tablet:[250,175,9],laptop:[230,320,20],desktop:[400,200,400],miniPC:[120,120,50],workstation:[450,220,450],aio:[350,550,60],watch:[45,40,12],tws:[50,60,25],headphones:[190,170,80],vr:[100,190,90],mr:[100,180,70],glasses:[45,150,40]};
 const [height,width,thickness]=size[category]??[50,50,5];
 const batteryWh=category==='phone'?11:category==='tablet'?25:category==='laptop'?50:category==='watch'?1:3,classic=category==='phone',cooling=category==='laptop'?45:category==='desktop'?250:category==='miniPC'?65:category==='workstation'?500:category==='aio'?120:6;
 const d:Design={height,width,thickness,displaySize:category==='phone'?4.7:category==='laptop'?14:category==='tablet'?10.9:2,aspect:height/width,screenAspect:16/9,bezel:2,forehead:classic?12:2,chin:classic?16:2,homeButton:classic,frontCamera:classic?'上邊框':'挖孔',radius:5,frame:'鋁合金',back:'玻璃',color:'#8597ad',cameraIsland:'方形',cameraCount:1,cameraX:0.25,cameraY:0.78,buttonY:0.6,ports:1,form:category==='laptop'?'掀蓋':category==='phone'?'直板':'標準',foldAngle:0,foldDirection:'vertical',batteryWh,cooling,parts:[]};
 d.parts=autoLayout(d);return d;
}
/** Bounding boxes in millimetres: intentionally coarse engineering, shared with the renderer. */
export function autoLayout(d:Design,batteryDensity:number=B.performance.batteryDensity):InternalPart[]{
 const w=d.width-8,h=d.height-8,z=Math.max(1,d.thickness-3),boardH=h*0.24;
 return [
 {id:'battery',name:'電池',position:[0,-h*0.17,-0.4],size:[w*0.82,h*0.5,Math.min(z,d.batteryWh/(w*0.82*h*0.5*batteryDensity))],color:'#7daa4b'},
 {id:'mainboard',name:'主機板',position:[0,h*0.32,-z*0.4],size:[w*0.85,boardH,0.6],color:'#317a64'},
 {id:'soc',name:'SoC',position:[-w*0.13,h*0.3,0],size:[w*0.2,boardH*0.4,1],color:'#92a5bd'},
 {id:'ram',name:'RAM',position:[w*0.16,h*0.3,0],size:[w*0.15,boardH*0.35,1],color:'#a799d4'},
 {id:'storage',name:'儲存',position:[w*0.34,h*0.3,0],size:[w*0.13,boardH*0.35,1],color:'#d4ae76'},
 {id:'camera',name:'相機模組',position:[-w*0.31,h*0.43,z*0.05],size:[w*0.18,boardH*0.5,z*0.8],color:'#477ab1'},
 {id:'cooling',name:'散熱',position:[0,0,z*0.4],size:[w*0.65,h*0.6,Math.min(z*0.15,0.2+d.cooling*0.01)],color:'#b8794b'},
 {id:'speaker',name:'喇叭',position:[0,-h*0.46,0],size:[w*0.4,h*0.05,2],color:'#494f5b'},
 {id:'haptic',name:'震動馬達',position:[w*0.34,-h*0.45,0],size:[w*0.18,h*0.06,2],color:'#758391'},
 {id:'antenna',name:'天線',position:[w*0.46,0,0],size:[1,h*0.8,0.5],color:'#d2b45d'}];
}
export function defaultSpecs():Specifications{return {osVersion:1,cpuCores:2,clock:1.2,gpuCores:2,npuTops:0,ram:2,storage:32,refresh:60,brightness:400,resolution:1080,resolutionWidth:608,sensorSize:0.35,megapixels:12,frontMegapixels:2,aperture:2.2,ois:false,autofocus:true,isp:1,photography:0.6,charging:10,wirelessCharging:false,modem:'3G',wifi:'Wi-Fi 4',bluetooth:'Bluetooth 2.1',gnss:true,nfc:false,uwb:false,satellite:false,port:'USB',sim:'實體 SIM',supportYears:3,keyboard:'標準鍵盤',touchpad:'多點觸控',webcam:2,audio:1,biometric:'密碼',osId:'open-os',source:'外購'};}
export function derivePerformance(s:GameState,p:Product,sku?:SKU){
 const d=p.design,sp=p.specs,weighted=(slot:Category,field:'performance'|'power'|'quality')=>sourcingForSlot(s,p,slot).reduce((n,x)=>n+x.component[field]*x.share,0);
 const chipSlot=sourcingForSlot(s,p,'soc').length?'soc':'cpu',architecture=weighted(chipSlot,'performance')||1,chipPower=weighted(chipSlot,'power')||5,gpuPerformance=weighted('gpu','performance'),gpuPower=weighted('gpu','power'),chip=s.components.find(component=>component.id===p.components[chipSlot]),chipDetails=chip?.details??{},referenceCores=chipDetails.cpuCores??2,referenceClock=chipDetails.clock??1.2,sensorQuality=weighted('sensor','quality')||0.7,batteryPerformance=weighted('battery','performance')||1;
 const platform=s.operatingSystems.find(o=>o.id===sp.osId),os=platform?osMetrics(platform,sp.osVersion):undefined;
 const power=chipPower*(sp.cpuCores/referenceCores)*(sp.clock/referenceClock)**2+gpuPower;
 const peak=architecture*sp.cpuCores*sp.clock+gpuPerformance*2;
 const thermal=clamp(d.cooling/Math.max(0.1,power),0.1,1),sustained=peak*thermal*(os?.performance??0.6)*Math.min(1,(sku?.ram??sp.ram)/Math.max(1,sp.cpuCores));
 const averagePower=power*0.3+B.performance.displayPower*(d.displaySize/6)*(sp.refresh/60)*(sp.brightness/400)*Math.sqrt(sp.resolution/1080)+(sp.modem.includes('5G')?0.8:0.4)+(1-(os?.efficiency??0.5));
 const batteryHours=d.batteryWh*batteryPerformance/Math.max(0.1,averagePower);
 const optics=sp.sensorSize*Math.sqrt(sp.megapixels)*2/sp.aperture*(sp.ois?1.25:1)*(sp.autofocus?1:0.65);
 const camera=Math.min(optics*sensorQuality,sp.isp*3)*sp.photography*(os?.stability??0.6);
 const internal=d.parts.reduce((n,p)=>n+p.size[0]*p.size[1]*p.size[2],0),available=(d.height-4)*(d.width-4)*Math.max(0.1,d.thickness-2);
 const reliability=sourcingReliability(s,p);
 const weight=(d.height*d.width*d.thickness-available)*B.performance.materialDensity[d.frame]/1000+d.batteryWh*4+internal*0.001;
 const display=sp.resolution/1080*Math.sqrt(sp.refresh/60)*Math.sqrt(sp.brightness/400);
 return {peak,sustained,thermal,batteryHours,camera,weight,display,internal,available,reliability,power:averagePower};
}
export function engineeringIssues(s:GameState,p:Product):string[]{
 const d=p.design,performance=derivePerformance(s,p),issues:string[]=[];
 if(performance.internal>performance.available)issues.push('內部空間不足');
 if(performance.thermal<0.65)issues.push('散熱不足：持續性能將下降');
 for(const part of d.parts){if(part.size.some(v=>v<=0)||part.position.some((v,i)=>Math.abs(v)+part.size[i]/2>[d.width-4,d.height-4,d.thickness-2][i]/2))issues.push(`${part.name} 無法容納於機身`);}
 for(let i=0;i<d.parts.length;i++)for(let j=i+1;j<d.parts.length;j++){const a=d.parts[i],b=d.parts[j];if([0,1,2].every(k=>Math.abs(a.position[k]-b.position[k])<(a.size[k]+b.size[k])/2-0.1))issues.push(`${a.name} 與 ${b.name} 發生碰撞`);}
 const battery=batteryFacts(s,p);if(d.batteryWh>battery.maxWh*1.01)issues.push(`電池容量超出目前機身與電芯密度上限（約 ${battery.maxMah.toLocaleString()} mAh）`);
 if(p.specs.sensorSize*8>d.thickness)issues.push('相機模組過厚');
 if(d.form.includes('摺')||d.form==='捲軸'){const c=byId(s.companies,p.companyId);for(const domain of ['display','mechanical','electronics','ux'])if(!Object.keys(c.technologies).some(id=>s.technologies.find(t=>t.id===id)?.domain===domain))issues.push(`摺疊工程缺少 ${domain} 技術驗證`);}
 return [...new Set(issues)];
}
export function validationReport(s:GameState,p:Product){const performance=derivePerformance(s,p),platform=s.operatingSystems.find(os=>os.id===p.specs.osId),os=platform?osMetrics(platform,p.specs.osVersion):undefined,material=p.design.frame==='鈦合金'?.95:p.design.frame==='鋁合金'?.82:.68,sourceMaturity=(Object.keys(p.components) as Category[]).flatMap(slot=>sourcingForSlot(s,p,slot)).reduce((n,source,_,all)=>n+source.component.maturity*source.share/Math.max(1,new Set(all.map(x=>x.component.category)).size),0),results={performance:clamp(performance.sustained/8),thermal:performance.thermal,battery:clamp(performance.batteryHours/10),reliability:performance.reliability,durability:clamp(material+(p.design.thickness-8)*.015),softwareStability:os?.stability??.5,compatibility:os?.compatibility??.5,manufacturability:clamp(sourceMaturity*.7+(engineeringIssues(s,p).length?0:.3))};return results;}

export const editableSpecificationSchema=z.object({
  cpuCores:z.number().int().min(1).max(256),clock:z.number().min(0.1).max(12),ram:z.number().int().min(1).max(4096),storage:z.number().int().min(1).max(1048576),
  refresh:z.number().min(1).max(1000),brightness:z.number().min(1).max(10000),resolution:z.number().int().min(64).max(16384),resolutionWidth:z.number().int().min(64).max(16384).optional(),sensorSize:z.number().min(0.01).max(4),megapixels:z.number().min(0.1).max(500),frontMegapixels:z.number().min(0).max(500).optional(),aperture:z.number().min(0.5).max(16),ois:z.boolean(),autofocus:z.boolean(),isp:z.number().min(0.1).max(100),photography:z.number().min(0.1).max(5),supportYears:z.number().int().min(1).max(10),biometric:z.string().min(1).max(100).optional()
 });
export const specificationSchema=editableSpecificationSchema.extend({
 osVersion:z.number().int().min(1).optional(),
 supportYears:z.number().int().min(1),
 gpuCores:z.number().int().min(0).max(1000000),npuTops:z.number().min(0).max(1000000),charging:z.number().min(0).max(10000),wirelessCharging:z.boolean(),
 modem:z.string().min(1).max(100),wifi:z.string().min(1).max(100),bluetooth:z.string().min(1).max(100),gnss:z.boolean(),nfc:z.boolean(),uwb:z.boolean(),satellite:z.boolean(),port:z.string().min(1).max(100),sim:z.string().min(1).max(100),keyboard:z.string().min(1).max(100),touchpad:z.string().min(1).max(100),webcam:z.number().min(0).max(500),audio:z.number().min(0).max(100),biometric:z.string().min(1).max(100),osId:z.string().min(1).nullable(),source:z.enum(['自研','外購','授權','自製','外包製造'])
});
