import { B } from '../data/balance';
import { byId, clamp, uid, yearOf, type FinancialRecord, type GameState } from './model';
type Expense = 'rd'|'payroll'|'marketing'|'operating'|'warranty'|'interest';
export function ledger(s:GameState,companyId:string):FinancialRecord {
  let r=s.financials.findLast(x=>x.companyId===companyId&&x.day===s.day);
  if(!r){r={id:uid(s,'ledger'),companyId,day:s.day,revenue:0,cogs:0,rd:0,payroll:0,marketing:0,operating:0,depreciation:0,warranty:0,interest:0,writeDown:0,grossProfit:0,operatingProfit:0,netProfit:0,cashFlow:0,capex:0,financing:0};s.financials.push(r);}return r;
}
export function assertAmount(amount:number,minimum=0){if(!Number.isFinite(amount)||amount<minimum)throw new Error('金額或數量不合法。');}
export function spend(s:GameState,companyId:string,amount:number,category:Expense,mandatory=false){
  assertAmount(amount);const c=byId(s.companies,companyId);if(!mandatory&&c.cash<amount)throw new Error('現金不足。');
  c.cash-=amount;const r=ledger(s,companyId);r[category]+=amount;r.cashFlow-=amount;
}
export function capitalize(s:GameState,companyId:string,amount:number,kind:'capex'|'inventory'){
  assertAmount(amount);const c=byId(s.companies,companyId);if(c.cash<amount)throw new Error('現金不足。');c.cash-=amount;const r=ledger(s,companyId);r.cashFlow-=amount;if(kind==='capex')r.capex+=amount;
}
export function sale(s:GameState,companyId:string,revenue:number,cost:number){assertAmount(revenue);assertAmount(cost);const c=byId(s.companies,companyId),r=ledger(s,companyId);c.cash+=revenue;r.revenue+=revenue;r.cogs+=cost;r.cashFlow+=revenue;}
/** Refresh money actions after a day closes without recognizing the whole profit twice. */
export function updateFinancialProfit(s:GameState,companyId:string,close=false){
  const r=s.financials.findLast(x=>x.companyId===companyId&&x.day===s.day);if(!r)return;
  const recognized=r.closed?r.netProfit:0;
  r.grossProfit=r.revenue-r.cogs;
  r.operatingProfit=r.grossProfit-r.rd-r.payroll-r.marketing-r.operating-r.depreciation-r.warranty-r.writeDown;
  r.netProfit=r.operatingProfit-r.interest;
  if(r.closed||close){byId(s.companies,companyId).retainedEarnings+=r.netProfit-recognized;r.closed=true;}
}
export function investorFactors(s:GameState,companyId:string){const c=byId(s.companies,companyId),current=s.financials.filter(r=>r.companyId===companyId&&r.day>s.day-30),prior=s.financials.filter(r=>r.companyId===companyId&&r.day<=s.day-30&&r.day>s.day-60),revenue=current.reduce((n,r)=>n+r.revenue,0),previousRevenue=prior.reduce((n,r)=>n+r.revenue,0),net=current.reduce((n,r)=>n+r.netProfit,0),rd=current.reduce((n,r)=>n+r.rd,0),market=s.marketHistory.filter(r=>r.day>s.day-30),companySales=market.filter(r=>r.companyId===companyId).reduce((n,r)=>n+r.sales,0),allSales=market.reduce((n,r)=>n+r.sales,0),products=s.products.filter(p=>p.companyId===companyId),launched=products.filter(p=>p.launchDay!==null),inventory=s.inventory.filter(i=>i.companyId===companyId).reduce((n,i)=>n+i.value,0)+s.skus.filter(sku=>products.some(p=>p.id===sku.productId)).reduce((n,sku)=>n+sku.inventoryValue,0),demand=s.marketHistory.filter(r=>r.companyId===companyId&&r.day>s.day-30).reduce((n,r)=>n+r.demand,0),shortage=products.reduce((n,p)=>n+p.shortage,0),overdue=s.orders.filter(o=>o.companyId===companyId&&!['已交貨','已取消'].includes(o.status)&&o.due<s.day).length+s.b2b.filter(o=>o.buyerId===companyId&&o.status==='逾期').length,revenueStrength=clamp(revenue*12/Math.max(1,c.initialCapital)),profitability=clamp(0.5+net/Math.max(1,revenue)*2),growth=previousRevenue?clamp(0.5+(revenue/previousRevenue-1)*0.5):0.5,marketShare=allSales?companySales/allSales:0,brand=clamp(c.reputation),productSuccess=launched.length?launched.reduce((n,p)=>n+p.review,0)/launched.length:0.5,productFailure=launched.length?launched.filter(p=>p.recalled).length/launched.length:0,rdStrength=clamp(rd/Math.max(c.initialCapital*0.01,revenue*0.15,1)),inventoryRisk=clamp(inventory/Math.max(1,c.valuation)),supplyRisk=clamp(shortage/Math.max(1,demand)+overdue*0.1),expectations=clamp(products.filter(p=>['engineering','validation','ready'].includes(p.stage)).length/Math.max(1,s.lines.filter(l=>l.companyId===companyId).length)),sentiment=clamp(s.regions.reduce((n,r)=>n+r.confidence,0)/Math.max(1,s.regions.length)),multiplier=clamp(0.65+revenueStrength*0.08+profitability*0.12+growth*0.1+marketShare*0.08+brand*0.1+productSuccess*0.08+rdStrength*0.05+expectations*0.08+sentiment*0.08-inventoryRisk*0.08-supplyRisk*0.08-productFailure*0.1,0.6,1.4);return{revenueStrength,profitability,growth,marketShare,brand,productSuccess,productFailure,rdStrength,inventoryRisk,supplyRisk,expectations,sentiment,multiplier};}
export function financeDay(s:GameState){for(const c of s.companies){
  const r=ledger(s,c.id),firstClose=!r.closed;
  if(firstClose){spend(s,c.id,c.debt*B.finance.loanRate/365,'interest',true);
  for(const a of s.assets.filter(x=>x.companyId===c.id)){const d=Math.min(a.bookValue,a.capex/B.manufacturing.depreciationDays);a.bookValue-=d;r.depreciation+=d;}
  for(const team of s.teams.filter(t=>t.companyId===c.id)){const depreciation=Math.min(team.equipmentBookValue??0,(team.equipmentCapex??0)/B.research.equipmentDepreciationDays);team.equipmentBookValue=(team.equipmentBookValue??0)-depreciation;r.depreciation+=depreciation;}
  for(const item of s.inventory.filter(x=>x.companyId===c.id)){
    const component=byId(s.components,item.componentId),age=Math.max(0,yearOf(s)-component.year-1);
    const reduction=item.value*Math.min(1,B.finance.inventoryWriteDown*age);item.value-=reduction;r.writeDown+=reduction;
  }
  for(const sku of s.skus.filter(x=>byId(s.products,x.productId).companyId===c.id)){
    const product=byId(s.products,sku.productId),risk=product.lifecycle==='生命週期結束'?2:product.lifecycle==='衰退'?1:0;
    const reduction=sku.inventoryValue*B.finance.inventoryWriteDown*risk;sku.inventoryValue-=reduction;r.writeDown+=reduction;
  }
  }
  updateFinancialProfit(s,c.id,true);
  const recent=s.financials.filter(x=>x.companyId===c.id&&x.day>s.day-90),days=Math.max(1,recent.length),revenue=recent.reduce((n,x)=>n+x.revenue,0)*365/days,profit=recent.reduce((n,x)=>n+x.netProfit,0)*365/days;
  const prepaid=s.orders.filter(o=>o.companyId===c.id&&!['已交貨','已取消'].includes(o.status)).reduce((n,o)=>n+o.quantity*o.price,0)+s.foundryOrders.filter(o=>o.companyId===c.id&&o.status!=='已交貨').reduce((n,o)=>n+o.wafers*o.waferPrice,0);
  const assets=prepaid+s.teams.filter(t=>t.companyId===c.id).reduce((n,t)=>n+(t.equipmentBookValue??0),0)+s.assets.filter(x=>x.companyId===c.id).reduce((n,x)=>n+x.bookValue,0)+s.inventory.filter(x=>x.companyId===c.id).reduce((n,x)=>n+x.value,0)+s.skus.filter(x=>byId(s.products,x.productId).companyId===c.id).reduce((n,x)=>n+x.inventoryValue,0);
  c.valuation=Math.max(10_000,c.cash+assets-c.debt+revenue*B.finance.valuationRevenue*c.reputation+Math.max(0,profit)*B.finance.valuationProfit+Object.values(c.knowhow).reduce((n,v)=>n+v*1000,0));
  if(c.ipo&&firstClose){const target=c.valuation/c.shares*investorFactors(s,c.id).multiplier;c.sharePrice=(c.sharePrice??target)*0.9+target*0.1;}
  if(firstClose)c.distressDays=c.cash<0?c.distressDays+1:0;c.insolvent=c.distressDays>B.finance.distressDays&&c.cash+assets-c.debt<0;
}}
export function borrow(s:GameState,companyId:string,amount:number){assertAmount(amount,1);const c=byId(s.companies,companyId);if(c.debt+amount>c.valuation*B.finance.maxLeverage)throw new Error('超出授信額度。');c.debt+=amount;c.cash+=amount;const r=ledger(s,companyId);r.financing+=amount;r.cashFlow+=amount;}
export function repay(s:GameState,companyId:string,amount:number){assertAmount(amount,1);const c=byId(s.companies,companyId);if(amount>c.cash||amount>c.debt)throw new Error('還款超出現金或借款餘額。');c.debt-=amount;c.cash-=amount;const r=ledger(s,companyId);r.financing-=amount;r.cashFlow-=amount;}
export function raiseEquity(s:GameState,companyId:string,amount:number,ipo=false){assertAmount(amount,1);const c=byId(s.companies,companyId);if(ipo&&(c.ipo||c.valuation<B.finance.minimumIPOValuation))throw new Error('尚未符合 IPO 條件，或已上市。');if(amount>c.valuation)throw new Error('單次募資不得超過目前估值。');const price=c.valuation/c.shares;c.shares+=amount/price;c.cash+=amount;const r=ledger(s,companyId);r.financing+=amount;r.cashFlow+=amount;if(ipo){c.ipo=true;c.sharePrice=price;spend(s,c.id,B.finance.ipoFee,'operating',true);}}
