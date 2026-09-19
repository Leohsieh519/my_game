import {test,expect} from '@playwright/test';

test('產品可設定 70/30 雙來源並在工程開始時認列整合成本',async({page})=>{
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');
 await page.getByLabel('公司名稱',{exact:true}).fill('雙來源瀏覽器驗證');
 await page.getByLabel('開局年份').fill('2026');
 await page.getByLabel('創業資本（NT$）').fill('9000000');
 await page.getByLabel('AI 公司數量').fill('0');
 await page.getByRole('button',{name:'開始創業 ↗'}).click();
 await page.getByRole('button',{name:'產品',exact:true}).click();
 await page.getByRole('button',{name:'建立產品線',exact:true}).click();
 await page.getByLabel('新世代名稱').fill('雙供應一代');
 await page.getByRole('button',{name:'＋ 建立並開始設計',exact:true}).click();

 for(const label of ['選擇SoC','選擇RAM','選擇儲存裝置','選擇顯示面板','選擇相機感光元件','選擇電池'])await page.getByLabel(label,{exact:true}).selectOption({index:1});
 await page.getByText('進階：雙來源供應',{exact:true}).click();
 const row=page.locator('form.sourcing-row').filter({has:page.getByText('SoC',{exact:true})});
 await expect(row).toBeVisible();
 await row.getByLabel('主要來源比例').fill('70');
 await row.getByRole('button',{name:'套用雙來源'}).click();
 await expect(row).toContainText(/70%.*30%/);

 await page.getByRole('button',{name:'外觀與尺寸'}).click();
 await page.getByRole('spinbutton',{name:'散熱能力',exact:true}).fill('20');
 await page.getByRole('button',{name:'工程驗證'}).click();
 await page.getByRole('button',{name:'鎖定設計並開始工程開發',exact:true}).click();
 await expect(page.getByText(/已投入開發/).locator('..')).toContainText('NT$12,000');
 expect(errors).toEqual([]);
});

test('筆電可在 x86-64 CPU 與 ARM SoC 之間選擇並加裝獨立 GPU',async({page})=>{
 await page.goto('/');
 await page.getByLabel('公司名稱',{exact:true}).fill('多架構電腦公司');
 await page.getByLabel('開局年份').fill('2026');
 await page.getByLabel('AI 公司數量').fill('0');
 await page.getByRole('button',{name:'開始創業 ↗'}).click();
 await page.getByRole('button',{name:'產品',exact:true}).click();
 await page.getByRole('combobox',{name:'類型',exact:true}).selectOption('laptop');
 await page.getByRole('button',{name:'建立產品線',exact:true}).click();
 await page.getByLabel('新世代名稱').fill('ARM 筆電');
 await page.getByRole('button',{name:'＋ 建立並開始設計',exact:true}).click();

 await expect(page.getByText(/電腦可在 x86-64 CPU 與 ARM SoC 之間二選一/)).toBeVisible();
 await expect(page.getByLabel('選擇CPU',{exact:true})).toBeVisible();
 await page.getByLabel('選擇SoC',{exact:true}).selectOption({index:1});
 await page.getByLabel('選擇GPU 晶片',{exact:true}).selectOption({index:1});
 for(const label of ['選擇RAM','選擇儲存裝置','選擇顯示面板','選擇電池'])await page.getByLabel(label,{exact:true}).selectOption({index:1});
 await expect(page.getByText('必要硬體已完成',{exact:true})).toBeVisible();
 await expect(page.getByText('指令集：ARM',{exact:true})).toBeVisible();
 await expect(page.getByLabel('選擇GPU 晶片',{exact:true})).not.toHaveValue('');
});
