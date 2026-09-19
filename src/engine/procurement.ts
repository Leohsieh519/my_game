import { assertAmount, capitalize, ledger } from './finance';
import {offerAvailable} from '../data/suppliers';
import {sourcingRequirements} from './sourcing';
import { byId, uid, yearOf, type GameState, type Inventory, type Offer, type Procurement } from './model';
export function inventoryFor(s:GameState,companyId:string,componentId:string):Inventory{
 byId(s.companies,companyId);byId(s.components,componentId);
 let item=s.inventory.find(x=>x.companyId===companyId&&x.componentId===componentId);
 if(!item){item={id:uid(s,'inventory'),companyId,componentId,quantity:0,value:0,reservedRepair:0};s.inventory.push(item);}return item;
}
export function procurementQuote(offer:Offer,quantity:number,mode:Procurement['mode']){
 const unitPrice=offer.price*(quantity>=offer.moq*10?1-offer.discount:1)*(mode==='spot'?1.1:mode==='reserved'?0.93:1);
 return {unitPrice,total:quantity*unitPrice,leadDays:offer.leadTime+(mode==='reserved'?offer.term:0)};
}
export function orderComponent(s:GameState,companyId:string,supplierId:string,offerId:string,quantity:number,mode:Procurement['mode']):Procurement{
 assertAmount(quantity,1);if(!Number.isInteger(quantity)||!['spot','contract','reserved'].includes(mode))throw new Error('採購數量或方式不合法。');
 const supplier=byId(s.suppliers,supplierId),offer=byId(supplier.offers,offerId);byId(s.companies,companyId);
 if(!offerAvailable(offer,yearOf(s)))throw new Error('此世代報價已停止接受新訂單。');
 if(quantity<offer.moq)throw new Error(`最低訂購量為 ${offer.moq}。`);
 const committed=s.orders.filter(o=>o.supplierId===supplierId&&o.offerId===offerId&&!['已交貨','已取消'].includes(o.status)).reduce((n,o)=>n+o.quantity,0);
 if(quantity+committed>offer.capacity)throw new Error('供應商剩餘產能不足。');
 const quote=procurementQuote(offer,quantity,mode),price=quote.unitPrice;
 capitalize(s,companyId,quantity*price,'inventory');
 const order:Procurement={id:uid(s,'order'),companyId,supplierId,offerId,componentId:offer.componentId,quantity,price,ordered:s.day,due:s.day+quote.leadDays,mode,status:'已下單',cancellationFee:offer.cancellationFee};s.orders.push(order);return order;
}
export function productProcurementPlan(s:GameState,companyId:string,productId:string,units:number,mode:Procurement['mode']){
 if(!Number.isInteger(units)||units<1)throw new Error('首批生產數量必須是正整數。');const product=byId(s.products,productId);if(product.companyId!==companyId)throw new Error('無權採購其他公司的產品零件。');
 const {counts}=sourcingRequirements(s,product,units),year=yearOf(s);
 return Object.entries(counts).map(([componentId,required])=>{
  const stock=s.inventory.find(i=>i.companyId===companyId&&i.componentId===componentId),available=Math.max(0,(stock?.quantity??0)-(stock?.reservedRepair??0)),incoming=s.orders.filter(o=>o.companyId===companyId&&o.componentId===componentId&&!['已交貨','已取消'].includes(o.status)).reduce((n,o)=>n+o.quantity,0),missing=Math.max(0,required-available-incoming);
  const source=s.suppliers.flatMap(supplier=>supplier.offers.filter(offer=>offer.componentId===componentId&&offerAvailable(offer,year)).map(offer=>({supplier,offer}))).sort((a,b)=>a.offer.price-b.offer.price)[0],quantity=source&&missing?Math.max(missing,source.offer.moq):0,quote=source&&quantity?procurementQuote(source.offer,quantity,mode):null;
  return {componentId,required,available,incoming,missing,quantity,supplierId:source?.supplier.id,offerId:source?.offer.id,supplierName:source?.supplier.name,total:quote?.total??0,due:quote?s.day+quote.leadDays:null};
 });
}
export function orderProductComponents(s:GameState,companyId:string,productId:string,units:number,mode:Procurement['mode']){
 const plan=productProcurementPlan(s,companyId,productId,units,mode),blocked=plan.filter(row=>row.missing>0&&!row.offerId);if(blocked.length)throw new Error(`下列零件沒有可用外購報價：${blocked.map(row=>byId(s.components,row.componentId).name).join('、')}`);
 return plan.filter(row=>row.quantity>0).map(row=>orderComponent(s,companyId,row.supplierId!,row.offerId!,row.quantity,mode));
}
export function cancelOrder(s:GameState,companyId:string,orderId:string){const o=byId(s.orders,orderId);if(o.companyId!==companyId||['已交貨','已取消','已出貨'].includes(o.status))throw new Error('此採購訂單無法取消。');const refund=o.quantity*o.price*(1-o.cancellationFee);byId(s.companies,companyId).cash+=refund;const r=ledger(s,companyId);r.cashFlow+=refund;r.operating+=o.quantity*o.price-refund;o.status='已取消';}
export function procurementDay(s:GameState){for(const o of s.orders){if(['已交貨','已取消'].includes(o.status))continue;const ratio=(s.day-o.ordered)/Math.max(1,o.due-o.ordered);if(s.day>=o.due){const item=inventoryFor(s,o.companyId,o.componentId);item.quantity+=o.quantity;item.value+=o.quantity*o.price;o.status='已交貨';}else o.status=ratio>=0.8?'已出貨':ratio>=0.35?'生產中':ratio>0?'已排程':'已下單';}}
export function consumeComponents(s:GameState,companyId:string,componentIds:string[],quantity:number){assertAmount(quantity);if(!Number.isInteger(quantity))throw new Error('數量必須為整數。');const counts=new Map<string,number>();for(const id of componentIds)counts.set(id,(counts.get(id)??0)+quantity);for(const [id,count]of counts){const item=s.inventory.find(i=>i.companyId===companyId&&i.componentId===id);if(!item||item.quantity-item.reservedRepair<count)throw new Error('零件庫存不足。');}let cost=0;for(const [id,count]of counts){const item=inventoryFor(s,companyId,id),value=item.quantity?item.value*count/item.quantity:0;item.quantity-=count;item.value-=value;cost+=value;}return cost;}
export function clearInventory(s:GameState,companyId:string,itemId:string,quantity:number,unitPrice:number){assertAmount(quantity,1);assertAmount(unitPrice);const item=byId(s.inventory,itemId);if(item.companyId!==companyId||!Number.isInteger(quantity)||quantity>item.quantity-item.reservedRepair)throw new Error('可出售庫存不足。');const cost=consumeComponents(s,companyId,[item.componentId],quantity),r=ledger(s,companyId),revenue=quantity*unitPrice;byId(s.companies,companyId).cash+=revenue;r.cashFlow+=revenue;r.revenue+=revenue;r.cogs+=cost;}
export function reserveRepairInventory(s:GameState,companyId:string,itemId:string,quantity:number){assertAmount(quantity);if(!Number.isInteger(quantity))throw new Error('保留數量必須是整數。');const item=byId(s.inventory,itemId);if(item.companyId!==companyId||quantity>item.quantity)throw new Error('售後保留量超過庫存。');item.reservedRepair=quantity;}
