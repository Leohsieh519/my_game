import {test,expect} from '@playwright/test';
import {newGame} from '../../src/engine/newGame';
import {addSKU,createGeneration,createLine,launch} from '../../src/engine/products';
import {simulateDay} from '../../src/engine/simulation';
import {exportSave} from '../../src/services/persistence';

function playableSave(){
 const state=newGame({companyName:'全流程科技',brandName:'FLOW',year:2026,capital:9_000_000,aiCount:0,difficulty:2,seed:2026}),line=createLine(state,'player','Flow 系列','phone','mainstream'),product=createGeneration(state,'player',line.id,'Flow 第一代');
 product.stage='ready';const sku=addSKU(state,'player',product.id,{name:'標準版',ram:8,storage:256,color:'#334455',price:3000,allocation:1});sku.inventory=20_000;sku.inventoryValue=20_000_000;launch(state,'player',product.id);product.productionPlan.dailyUnits=10;simulateDay(state);state.companies[0].cash=5_000_000;state.companies[0].valuation=5_000_000;
 return exportSave(state);
}

test('行銷、生產、融資、IPO、降價、停產與下一代管理可由介面完成',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/');await page.getByText('載入既有遊戲或匯入備份',{exact:true}).click();await page.getByLabel('匯入 .dtgame',{exact:true}).setInputFiles({name:'acceptance.dtgame',mimeType:'application/json',buffer:Buffer.from(playableSave())});
 await expect(page.getByRole('heading',{name:'全流程科技，準備起飛。'})).toBeVisible();

 await page.getByRole('button',{name:'行銷',exact:true}).click();await page.getByLabel('推廣對象').selectOption({label:'Flow 第一代'});await page.getByLabel('總預算（NT$）').fill('12000');await page.getByLabel('持續天數').fill('12');await page.getByRole('button',{name:'建立活動',exact:true}).click();await expect(page.getByRole('heading',{name:'Flow 第一代'})).toBeVisible();

 await page.getByRole('button',{name:'製造',exact:true}).click();await page.getByLabel('每日目標產量').fill('25');await page.getByRole('button',{name:'套用生產計畫',exact:true}).click();await page.getByRole('button',{name:'總覽',exact:true}).click();await page.getByRole('button',{name:'製造',exact:true}).click();await expect(page.getByLabel('每日目標產量')).toHaveValue('25');

 await page.getByRole('button',{name:'財務',exact:true}).click();await page.getByLabel('交易金額（NT$）').fill('100000');await page.getByRole('button',{name:'借款',exact:true}).click();await expect(page.locator('.metric-strip')).toContainText('NT$5,100,000');await page.getByRole('button',{name:'IPO 上市募資',exact:true}).click();await expect(page.getByText(/上市公司 · 估計公司價值/)).toBeVisible();await expect(page.getByText(/股價 NT\$/)).toBeVisible();

 await page.getByRole('button',{name:'產品',exact:true}).click();
 await page.getByRole('button',{name:'繼續開發 →',exact:true}).click();
 await page.getByRole('button',{name:'SKU 與定價'}).click();
 await expect(page.getByRole('columnheader',{name:'直接／完全成本'})).toBeVisible();
 const price=page.getByLabel('標準版售價');
 await price.fill('2500');
 await price.press('Tab');
 await expect(price).toHaveValue('2500');
 await page.getByRole('button',{name:'生產與上市'}).click();
 await page.getByRole('button',{name:'結束產品生命週期',exact:true}).click();
 await expect(page.getByText('已結束',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'產品',exact:true}).click();
 await page.getByLabel('新世代名稱').fill('Flow 第二代');
 await page.getByRole('button',{name:'＋ 建立並開始設計',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Flow 第二代'})).toBeVisible();

 await page.getByRole('button',{name:'新聞',exact:true}).click();await expect(page.getByText('FLOW 發表 Flow 第一代',{exact:true})).toBeVisible();await page.getByRole('button',{name:'市場',exact:true}).click();await expect(page.getByRole('row').filter({hasText:'FLOW（你）'})).toBeVisible();expect(errors).toEqual([]);
});
