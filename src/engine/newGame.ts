import { B } from '../data/balance';
import { devices, domains, makeTechnologies, segments } from '../data/catalog';
import {initializeSupplierMarket} from '../data/suppliers';
import { type Company, type Domain, type GameState, type NewGameOptions, type Segment, uid } from './model';
export function newGame(o:NewGameOptions):GameState {
 if(!o.companyName.trim()||!o.brandName.trim())throw new Error('請輸入公司與品牌名稱。');
 if(!Number.isInteger(o.year)||o.year<2007||o.year>9999)throw new Error('開局年份必須介於 2007 至 9999。');
 if(!Number.isFinite(o.capital)||o.capital<1||o.capital>B.maxCapital)throw new Error('開局資本必須介於 NT$1 至 NT$9,000,000。');
 if(!Number.isInteger(o.aiCount)||o.aiCount<0||o.aiCount>B.maxAI||![1,2,3].includes(o.difficulty))throw new Error('AI 公司數量或難度不合法。');
 const s:GameState={schemaVersion:1,id:`world-${o.seed??Date.now()}`,seed:o.seed??123456,nextId:1,day:0,startYear:o.year,playerId:'player',savedAt:Date.now(),clock:{running:false,speed:1,remainderMs:0},settings:{offline:'ask',offlineCapDays:B.offlineCapDays,autosave:true,quality:'high',tutorial:true},companies:[],technologies:makeTechnologies(),research:[],teams:[],lines:[],products:[],skus:[],components:[],suppliers:[],orders:[],foundryOrders:[],inventory:[],capabilities:[],assets:[],b2b:[],regions:[],cohorts:[],campaigns:[],operatingSystems:[],services:[],news:[],financials:[],marketHistory:[],pendingStrategy:[]};
 const aiNames=['星曜','量子','北辰','稜鏡','極光','遠嶺','映界','森核','光域','新序','赫茲','曜石'];
 for(let i=0;i<=o.aiCount;i++){
 const c:Company={id:i?`ai-${i}`:'player',name:i?`${aiNames[i-1]}科技`:o.companyName.trim(),brand:i?aiNames[i-1]:o.brandName.trim(),cash:i?B.ai.initialCapital:o.capital,initialCapital:i?B.ai.initialCapital:o.capital,debt:0,shares:1_000_000,founderShares:1_000_000,ipo:false,sharePrice:null,valuation:i?B.ai.initialCapital:o.capital,reputation:B.market.initialReputation,awareness:B.market.initialAwareness,knowhow:Object.fromEntries(Object.keys(domains).map(d=>[d,1])) as Record<Domain,number>,technologies:{},difficulty:o.difficulty,distressDays:0,insolvent:false,retainedEarnings:0,strategy:{confirmedDay:0,horizon:[30,90,180][o.difficulty-1],segment:(Object.keys(segments) as Segment[])[i%10],rdDomain:'semiconductor',priceMultiplier:1.5,reserveRatio:0.2,marketingRatio:0.03,productionTarget:60,supplierMode:'spot',status:'initial'}};
 s.companies.push(c);
 for(const domain of ['design','semiconductor','manufacturing'] as Domain[])s.teams.push({id:uid(s,'team'),companyId:c.id,name:`${domains[domain]}團隊`,domain,headcount:2,skill:1,experience:1,morale:0.85,salary:B.employees.salary,equipment:1,training:0,allocations:{},recruits:[]});
 }
 const regionNames=['東亞','北美','歐洲','東南亞','南亞','拉丁美洲','其他市場'];
 regionNames.forEach((name,i)=>{const region={id:`region-${i}`,name,population:[160000,95000,100000,130000,190000,110000,90000][i],income:[25000,38000,34000,15000,10000,16000,17000][i],confidence:1,growth:1,premium:[1,1.3,1.15,0.6,0.4,0.7,0.7][i],priceSensitivity:1};s.regions.push(region);
 for(const [j,segment] of (Object.keys(segments) as Segment[]).entries())for(const category of devices){const weights={performance:1,camera:0.7,display:0.8,battery:1,design:0.5,ecosystem:0.4,reliability:1};if(segment==='gamer'||segment==='enthusiast')weights.performance=3;if(segment==='camera')weights.camera=3;if(segment==='design')weights.design=3;if(segment==='ecosystem')weights.ecosystem=3;if(segment==='professional')weights.reliability=3;
 s.cohorts.push({id:uid(s,'cohort'),regionId:region.id,segment,category,population:Math.floor(region.population/10),income:region.income*(0.5+j/8),priceSensitivity:segment==='budget'?3:segment==='premium'?0.5:1.2,priceBand:segment==='budget'?[1500,7000]:segment==='premium'?[20000,60000]:[5000,24000],weights,weightSensitivity:segment==='design'?2:1,thicknessPreference:8,brandPreference:{},osPreference:null,adoption:segment==='early'?1:0.4,marketingSensitivity:segment==='early'?1.5:1,upgradeDays:segment==='early'?550:1000,installed:[],waiting:0,delayed:0,activeBuyers:0,sales:0});}
 });
 s.operatingSystems.push({id:'open-os',companyId:null,name:'開放系統',version:1,stability:0.8,performance:0.8,security:0.7,compatibility:0.9,efficiency:0.75,ux:0.7,api:0.8,developerSupport:0.8,developers:10000,apps:50000,installedBase:100000,supportYears:3,development:1,budget:0,ecosystemId:'open-ecosystem',releases:[{version:1,day:0,stability:0.8,performance:0.8,security:0.7,compatibility:0.9,efficiency:0.75,ux:0.7,api:0.8,developerSupport:0.8,supportYears:3}]});
 initializeSupplierMarket(s);
 s.news.push({id:uid(s,'news'),day:0,companyId:'player',title:`${o.companyName} 正式成立`,body:'從第一項研究與第一條產品線開始，建立你的科技公司。',kind:'公司',entityType:'company',entityId:'player'});
 return s;
}
