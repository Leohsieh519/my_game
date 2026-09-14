import {z} from 'zod';
import {domains,segments} from '../data/catalog';
import {executeActionBatch} from '../engine/actions';
import {byId,gameDate,type Domain,type GameState,type Segment} from '../engine/model';

const configSchema=z.strictObject({enabled:z.boolean(),model:z.string().trim().min(1).max(100).regex(/^[a-z0-9._-]+$/i),keys:z.array(z.string().trim().min(8).max(500)).max(10)});
const strategySchema=z.strictObject({horizon:z.number().int().min(30).max(730),segment:z.enum(Object.keys(segments) as [Segment,...Segment[]]),rdDomain:z.enum(Object.keys(domains) as [Domain,...Domain[]]),priceMultiplier:z.number().min(0.5).max(3),reserveRatio:z.number().min(0).max(0.9),marketingRatio:z.number().min(0).max(0.3),productionTarget:z.number().int().min(1).max(100000),supplierMode:z.enum(['spot','contract','reserved'])});
export const strategicDecisionSchema=z.strictObject({strategy:strategySchema,actions:z.array(z.unknown()).max(50)});
export type StrategicDecision=z.infer<typeof strategicDecisionSchema>;
export type GeminiConfig=z.infer<typeof configSchema>;
export interface GeminiKeyStatus {index:number;state:'可用'|'冷卻中'|'無效';lastError?:string}
export const defaultGeminiConfig:GeminiConfig={enabled:false,model:'gemini-3.8-flash',keys:[]};
const STORAGE_KEY='device-tycoon-gemini';

export function loadGeminiConfig():GeminiConfig{if(typeof localStorage==='undefined')return defaultGeminiConfig;try{return configSchema.parse(JSON.parse(localStorage.getItem(STORAGE_KEY)??''));}catch{return defaultGeminiConfig;}}
export function saveGeminiConfig(input:unknown){const config=configSchema.parse(input);if(typeof localStorage!=='undefined')localStorage.setItem(STORAGE_KEY,JSON.stringify(config));return config;}

export function aiSnapshot(s:GameState,companyId:string){
 const company=byId(s.companies,companyId),products=s.products.filter(p=>p.companyId===companyId),activeResearch=s.research.filter(r=>r.companyId===companyId&&!r.complete);
 return {date:gameDate(s).toISOString().slice(0,10),day:s.day,difficulty:company.difficulty,company:{id:company.id,cash:company.cash,debt:company.debt,valuation:company.valuation,reputation:company.reputation,awareness:company.awareness,strategy:company.strategy},products:products.map(p=>({id:p.id,lineId:p.lineId,name:p.name,category:p.category,stage:p.stage,lifecycle:p.lifecycle,totalSales:p.totalSales,shortage:p.shortage,targetPrice:p.brief.targetPrice,skuIds:s.skus.filter(x=>x.productId===p.id).map(x=>x.id)})),lines:s.lines.filter(l=>l.companyId===companyId).map(l=>({id:l.id,name:l.name,category:l.category,positioning:l.positioning,status:l.status})),research:activeResearch.map(r=>({id:r.id,technologyId:r.technologyId,progress:r.progress,budget:r.budget})),nextTechnologies:s.technologies.filter(t=>!company.technologies[t.id]&&t.prerequisites.every(id=>company.technologies[id])).slice(0,30).map(t=>({id:t.id,name:t.name,domain:t.domain,level:t.level,frontierYear:t.frontierYear})),regions:s.regions.map(r=>({id:r.id,name:r.name,income:r.income,confidence:r.confidence})),supplierOffers:s.suppliers.flatMap(supplier=>supplier.offers.slice(-8).map(offer=>({supplierId:supplier.id,offerId:offer.id,componentId:offer.componentId,price:offer.price,moq:offer.moq}))).slice(-80),publicCompetitors:s.companies.filter(c=>c.id!==companyId).map(c=>({id:c.id,brand:c.brand,valuation:c.valuation,reputation:c.reputation}))};
}

 function prompt(snapshot:ReturnType<typeof aiSnapshot>){return `你是 Device Tycoon 的公司策略主管。依照以下遊戲快照，產生一份可執行策略。只能使用快照中存在的 ID，不可創造資金、科技、元件、供應商、產能或實體。actions 可使用遊戲共用動作，例如 research、researchBudget、createLine、createGeneration、productBrief、component、sourcing、sku、price、engineering、launch、production、order、foundryOrder、campaign、createOS、releaseOS、startOSVersion、createService、osBudget、servicePlan、buildAsset、loan、repay、equity、b2bPrice、purchaseB2B、fabB2BPrice、purchaseFabB2B；不確定是否合法就省略。難度只影響決策品質，不得要求額外資金。回傳 schema 指定的 JSON。\n\n${JSON.stringify(snapshot)}`;}
const responseSchema={type:'object',properties:{strategy:{type:'object',properties:{horizon:{type:'integer',minimum:30,maximum:730},segment:{type:'string',enum:Object.keys(segments)},rdDomain:{type:'string',enum:Object.keys(domains)},priceMultiplier:{type:'number',minimum:0.5,maximum:3},reserveRatio:{type:'number',minimum:0,maximum:0.9},marketingRatio:{type:'number',minimum:0,maximum:0.3},productionTarget:{type:'integer',minimum:1,maximum:100000},supplierMode:{type:'string',enum:['spot','contract','reserved']}},required:['horizon','segment','rdDomain','priceMultiplier','reserveRatio','marketingRatio','productionTarget','supplierMode'],additionalProperties:false},actions:{type:'array',maxItems:50,items:{type:'object',additionalProperties:true}}},required:['strategy','actions'],additionalProperties:false};

type Fetcher=(input:RequestInfo|URL,init?:RequestInit)=>Promise<Response>;
export class GeminiScheduler {
 private config:GeminiConfig;private nextRequestAt=0;private cursor=0;private cooldown=new Map<number,number>();private invalid=new Map<number,string>();
 constructor(config:GeminiConfig,private fetcher:Fetcher=(input,init)=>globalThis.fetch(input,init),private wait:(ms:number)=>Promise<void>=ms=>new Promise(resolve=>setTimeout(resolve,ms)),private now:()=>number=Date.now){this.config=configSchema.parse(config);}
 configure(config:GeminiConfig){this.config=configSchema.parse(config);this.invalid.clear();this.cooldown.clear();}
 statuses():GeminiKeyStatus[]{return this.config.keys.map((_,index)=>this.invalid.has(index)?{index,state:'無效',lastError:this.invalid.get(index)}:this.cooldown.get(index)!>this.now()?{index,state:'冷卻中'}:{index,state:'可用'});}
 private keyIndex(){for(let offset=0;offset<this.config.keys.length;offset++){const index=(this.cursor+offset)%this.config.keys.length;if(!this.invalid.has(index)&&(this.cooldown.get(index)??0)<=this.now()){this.cursor=(index+1)%this.config.keys.length;return index;}}return -1;}
 async requestStrategy(snapshot:ReturnType<typeof aiSnapshot>):Promise<StrategicDecision>{
  if(!this.config.enabled||!this.config.keys.length)throw new Error('Gemini 尚未啟用或未設定 API Key。');let lastError='Gemini 暫時無法產生策略。';
  for(let attempt=0;attempt<4;attempt++){
   let keyIndex=this.keyIndex();if(keyIndex<0){const next=Math.min(...[...this.cooldown.values()].filter(time=>time>this.now()));if(Number.isFinite(next))await this.wait(Math.max(0,next-this.now()));keyIndex=this.keyIndex();}if(keyIndex<0)throw new Error(lastError);
   const rateWait=Math.max(0,this.nextRequestAt-this.now());if(rateWait)await this.wait(rateWait);this.nextRequestAt=this.now()+4000;
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);let retryable=true;
   try{
    const response=await this.fetcher('/api/gemini',{method:'POST',headers:{'content-type':'application/json','x-gemini-api-key':this.config.keys[keyIndex]},body:JSON.stringify({model:this.config.model,input:prompt(snapshot),responseFormat:{type:'text',mime_type:'application/json',schema:responseSchema}}),signal:controller.signal});
    const body=await response.json().catch(()=>({})) as {text?:string;error?:string};if(response.ok&&body.text)return strategicDecisionSchema.parse(JSON.parse(body.text));
    lastError=body.error||`Gemini 回應 ${response.status}`;if(response.status===400||response.status===401||response.status===403){this.invalid.set(keyIndex,lastError);continue;}if(response.status===408||response.status===429||response.status>=500){const delay=Math.min(8000,1000*2**attempt);this.cooldown.set(keyIndex,this.now()+delay);await this.wait(delay+Math.floor(Math.random()*250));continue;}retryable=false;throw new Error(lastError);
   }catch(error){if(error instanceof z.ZodError||error instanceof SyntaxError)throw new Error('Gemini 回傳的策略 JSON 未通過 schema 驗證。');lastError=error instanceof Error?error.message:lastError;if(!retryable)throw error;if(attempt===3)break;const delay=Math.min(8000,1000*2**attempt);this.cooldown.set(keyIndex,this.now()+delay);await this.wait(delay);}finally{clearTimeout(timer);}
  }
  throw new Error(lastError);
 }
}

export function applyStrategicDecision(s:GameState,companyId:string,input:unknown){
 const decision=strategicDecisionSchema.parse(input),next=decision.actions.length?executeActionBatch(structuredClone(s),companyId,decision.actions):structuredClone(s),company=byId(next.companies,companyId);Object.assign(company.strategy,decision.strategy,{confirmedDay:next.day,status:'confirmed'});delete company.strategy.error;next.pendingStrategy=next.pendingStrategy.filter(id=>id!==companyId);return next;
}
export function recordStrategyFailure(s:GameState,companyId:string,error:unknown){const next=structuredClone(s),company=byId(next.companies,companyId);company.strategy.error=error instanceof Error?error.message:String(error);next.pendingStrategy=next.pendingStrategy.filter(id=>id!==companyId);return next;}
