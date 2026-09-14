import {componentDevelopmentDay} from './components';
import {fabDay} from './fab';
import {foundryDay} from './foundry';
import {b2bDay} from './b2b';
import { B } from '../data/balance';
import { financeDay } from './finance';
import { researchDay } from './research';
import { productDevelopmentDay } from './products';
import { procurementDay } from './procurement';
import { manufacturingDay } from './manufacturing';
import { marketingDay } from './marketing';
import { marketDay } from './market';
import { lifecycleDay } from './lifecycle';
import { softwareDay } from './software';
import {supplierMarketDay} from '../data/suppliers';
import {aiOperationalDay} from './ai';
import type { GameState } from './model';
/** One authoritative order: deliveries precede manufacturing; sales precede financial close. */
export function simulateDay(s:GameState){
 s.day++;supplierMarketDay(s);aiOperationalDay(s);
 researchDay(s);componentDevelopmentDay(s);productDevelopmentDay(s);procurementDay(s);foundryDay(s);manufacturingDay(s);fabDay(s);b2bDay(s);marketingDay(s);marketDay(s);lifecycleDay(s);softwareDay(s);financeDay(s);
 if(s.day%B.ai.strategicDays===0)for(const c of s.companies)if(c.id!==s.playerId&&!c.insolvent&&!s.pendingStrategy.includes(c.id))s.pendingStrategy.push(c.id);
 s.news=s.news.slice(-B.market.newsLimit);
}
export async function simulateDays(s:GameState,days:number){if(!Number.isInteger(days)||days<0||days>36500)throw new Error('模擬天數不合法。');for(let i=0;i<days;i++){simulateDay(s);if(i%16===15)await new Promise(resolve=>setTimeout(resolve,0));}}
