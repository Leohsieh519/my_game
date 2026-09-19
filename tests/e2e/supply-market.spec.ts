import {test,expect} from '@playwright/test';

test('外部供應市場可依類型篩選並建立非即時交貨訂單',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');await page.getByLabel('公司名稱',{exact:true}).fill('供應瀏覽器驗證');await page.getByLabel('開局年份').fill('2026');await page.getByLabel('創業資本（NT$）').fill('9000000');await page.getByLabel('AI 公司數量').fill('0');await page.getByRole('button',{name:'開始創業 ↗'}).click();
 await page.getByRole('button',{name:'供應商',exact:true}).click();await expect(page.getByRole('heading',{name:'處理例外採購與晶圓代工'})).toBeVisible();
 await expect(page.getByText(/Qualcomm · SoC/).first()).toBeVisible();await expect(page.getByText(/Sony Semiconductor Solutions · 相機感光元件/).first()).toBeVisible();
 await page.getByLabel('元件類型').selectOption('battery');const card=page.locator('form.panel').filter({hasText:'Panasonic Energy'});await expect(card).toContainText('鋰離子電池 2025 世代');await expect(card).toContainText('高階');
 await card.getByRole('button',{name:'付款並下單'}).click();await expect(page.getByRole('cell',{name:/Panasonic Energy/})).toBeVisible();await expect(page.getByRole('cell',{name:'已下單'})).toBeVisible();await page.getByRole('button',{name:'庫存',exact:true}).click();await expect(page.getByRole('heading',{name:'掌握每一批零件與成品'})).toBeVisible();await expect(page.getByText('零件交貨或完成生產後會出現在這裡。')).toBeVisible();
 await page.screenshot({path:'test-results/supply-market.png',fullPage:true});expect(errors).toEqual([]);
});
