import {test,expect} from '@playwright/test';

test('一般產品從產品設計選料，不提供逐項供應商採購頁',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');await page.getByLabel('公司名稱',{exact:true}).fill('產品流程驗證');await page.getByLabel('開局年份').fill('2026');await page.getByLabel('創業資本（NT$）').fill('9000000');await page.getByLabel('AI 公司數量').fill('0');await page.getByRole('button',{name:'開始創業 ↗'}).click();
 await expect(page.getByRole('button',{name:'供應商',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'產品',exact:true}).click();await page.getByRole('button',{name:'建立產品線',exact:true}).click();await page.getByLabel('新世代名稱').fill('整合採購一代');await page.getByRole('button',{name:'＋ 建立並開始設計',exact:true}).click();
 await expect(page.getByRole('heading',{name:'先決定產品用什麼硬體'})).toBeVisible();
 for(const label of ['選擇SoC','選擇RAM','選擇儲存裝置','選擇顯示面板','選擇相機感光元件','選擇電池'])await page.getByLabel(label,{exact:true}).selectOption({index:1});
 await expect(page.getByText('必要硬體已完成',{exact:true})).toBeVisible();await expect(page.getByText(/Qualcomm|Samsung|MediaTek/).first()).toBeVisible();await expect(page.getByText(/此 SoC 已整合 CPU、GPU/)).toBeVisible();
 await page.getByRole('button',{name:'外觀與尺寸'}).click();await expect(page.getByLabel('機身寬度',{exact:true})).toBeVisible();await expect(page.getByRole('combobox',{name:'螢幕比例',exact:true})).toBeVisible();await expect(page.getByText('前鏡頭',{exact:true})).toBeVisible();await expect(page.getByText('生物辨識',{exact:true})).toBeVisible();
 await page.screenshot({path:'test-results/product-sourcing-flow.png',fullPage:true});expect(errors).toEqual([]);
});
