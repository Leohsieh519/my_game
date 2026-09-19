import {test,expect} from '@playwright/test';

test('產品硬體、外觀、多槽儲存與 PWA 離線讀取',async({page,context})=>{
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');
 await page.getByLabel('公司名稱',{exact:true}).fill('瀏覽器驗證公司');
 await page.getByLabel('AI 公司數量').fill('0');
 await page.getByRole('button',{name:'開始創業 ↗'}).click();

 await page.getByRole('button',{name:'產品線',exact:true}).click();
 await page.getByRole('button',{name:'建立產品線',exact:true}).click();
 const line=page.locator('article').first();
 await line.getByText('管理產品線',{exact:true}).click();
 await line.getByRole('button',{name:'暫停產品線'}).click();
 await expect(line.getByText('已暫停')).toBeVisible();
 await line.getByRole('button',{name:'恢復產品線'}).click();
 await page.getByRole('button',{name:'產品',exact:true}).click();
 await page.getByLabel('新世代名稱').fill('UI 測試一代');
 await page.getByRole('button',{name:'＋ 建立並開始設計',exact:true}).click();

 for(const label of ['選擇SoC','選擇RAM','選擇儲存裝置','選擇顯示面板','選擇相機感光元件','選擇電池'])await page.getByLabel(label,{exact:true}).selectOption({index:1});
 await expect(page.getByText('必要硬體已完成',{exact:true})).toBeVisible();
 await page.getByText('微調硬體規格',{exact:true}).click();
 await page.getByLabel('基本 RAM（GB）',{exact:true}).fill('4');
 await page.getByLabel('基本儲存（GB）',{exact:true}).fill('64');
 await page.getByLabel('更新率（Hz）',{exact:true}).fill('75');
 await page.getByLabel('前鏡頭畫素（MP）',{exact:true}).fill('8');
 await page.getByRole('combobox',{name:'生物辨識',exact:true}).selectOption('前置指紋');
 await page.getByRole('button',{name:'套用規格並檢查'}).click();

 await page.getByRole('button',{name:'外觀與尺寸'}).click();
 await page.getByRole('button',{name:'經典額頭＋下巴',exact:true}).click();
 await page.getByLabel('機身寬度',{exact:true}).fill('80');
 await page.getByRole('combobox',{name:'螢幕比例',exact:true}).selectOption({label:'20:9'});
 await page.getByLabel('邊框材質').selectOption('鈦合金');
 await page.getByLabel('相機島').selectOption('圓形');
 await expect(page.getByText(/螢幕比例 20:9/)).toBeVisible();
 await expect(page.getByText(/8 MP · 上邊框/)).toBeVisible();

 await page.getByRole('button',{name:'設定',exact:true}).click();
 await page.getByRole('combobox',{name:'離線進度',exact:true}).selectOption('off');
 await page.getByRole('button',{name:'套用設定',exact:true}).click();
 await page.getByRole('button',{name:'存檔',exact:true}).click();
 await page.getByLabel('新存檔名稱').fill('UI 驗證存檔');
 await page.getByRole('button',{name:'另存新檔',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'已建立「UI 驗證存檔」'})).toBeVisible();

 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.close();
 page=await context.newPage();
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');
 await page.getByText('載入既有遊戲或匯入備份',{exact:true}).click();
 await page.getByRole('row').filter({hasText:'UI 驗證存檔'}).getByRole('button',{name:'讀取',exact:true}).click();
 await page.getByRole('button',{name:'產品設計',exact:true}).click();
 await page.getByText('微調硬體規格',{exact:true}).click();
 await expect(page.getByLabel('基本 RAM（GB）',{exact:true})).toHaveValue('4');
 await expect(page.getByLabel('更新率（Hz）',{exact:true})).toHaveValue('75');
 await expect(page.getByLabel('前鏡頭畫素（MP）',{exact:true})).toHaveValue('8');
 await page.getByRole('button',{name:'外觀與尺寸'}).click();
 await expect(page.getByLabel('機身寬度',{exact:true})).toHaveValue('80');
 await expect(page.getByRole('combobox',{name:'螢幕比例',exact:true})).toHaveValue(String(20/9));

 await page.getByRole('button',{name:'存檔',exact:true}).click();
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'匯出 .dtgame',exact:true}).click()]);
 expect(download.suggestedFilename()).toMatch(/^DeviceTycoon_Save_\d{4}-\d{2}-\d{2}\.dtgame$/);
 const backupPath=await download.path();
 expect(backupPath).not.toBeNull();
 await page.getByRole('button',{name:'公司',exact:true}).click();
 await page.getByLabel('公司名稱',{exact:true}).fill('暫時改名');
 await page.getByRole('button',{name:'更新公司資料',exact:true}).click();
 await page.getByRole('button',{name:'存檔',exact:true}).click();
 await page.getByLabel('匯入存檔',{exact:true}).setInputFiles(backupPath!);
 await expect(page.getByRole('heading',{name:'瀏覽器驗證公司，準備起飛。'})).toBeVisible();
 await page.screenshot({path:'test-results/product-specifications.png',fullPage:true});

 await context.setOffline(true);
 await page.reload();
 await page.getByText('載入既有遊戲或匯入備份',{exact:true}).click();
 await page.getByRole('row').filter({hasText:'UI 驗證存檔'}).getByRole('button',{name:'讀取',exact:true}).click();
 await expect(page.getByRole('heading',{name:'瀏覽器驗證公司，準備起飛。'})).toBeVisible();
 expect(errors).toEqual([]);
});
