import type { Category, Domain, Segment, Technology } from '../engine/model';
export const categories:Record<Category,string>={phone:'智慧型手機',tablet:'平板電腦',laptop:'筆記型電腦',desktop:'桌上型電腦',miniPC:'迷你電腦',workstation:'工作站',aio:'一體式電腦',watch:'智慧手錶',tws:'真無線耳機',headphones:'耳罩式耳機',vr:'VR 頭戴裝置',mr:'MR 頭戴裝置',glasses:'智慧眼鏡',cpu:'CPU',gpu:'GPU 晶片',graphics:'顯示卡',soc:'SoC',npu:'NPU / AI 加速器',modem:'數據機',ram:'RAM',memory:'記憶體',storage:'儲存裝置',display:'顯示面板',sensor:'相機感光元件',battery:'電池',mainboard:'主機板',os:'作業系統',sdk:'SDK',store:'App Store',cloud:'雲端服務',software:'軟體服務',ecosystem:'生態系'};
export const devices:Category[]=['phone','tablet','laptop','desktop','miniPC','workstation','aio','watch','tws','headphones','vr','mr','glasses'];
export const domains:Record<Domain,string>={semiconductor:'半導體設計',process:'半導體製造',memory:'記憶體與儲存',display:'顯示技術',imaging:'影像與相機',electronics:'電子與主機板',thermal:'散熱與冷卻',battery:'電池與電源',connectivity:'連線技術',mechanical:'材料與機構',design:'產品設計',audio:'音訊技術',xr:'XR 與空間運算',os:'作業系統',ux:'使用者介面與體驗',software:'軟體、服務與生態系',ai:'人工智慧',manufacturing:'製造與生產'};
export const segments:Record<Segment,string>={budget:'預算導向',mainstream:'主流消費者',enthusiast:'科技玩家',gamer:'遊戲玩家',camera:'攝影愛好者',professional:'專業工作者',premium:'高階客群',design:'設計愛好者',ecosystem:'生態系使用者',early:'早期採用者'};
export const technologyTopics:Record<Domain,string[]>={
semiconductor:['CPU 架構','CPU 核心','GPU 架構','NPU','DSP','ISP','數據機','SoC 整合','快取','記憶體控制器','Chiplet','安全硬體','PMIC','高速 I/O','互連'],
process:['製程節點','電晶體技術','微影','晶圓製造','良率工程','缺陷控制','晶圓廠自動化','可靠度'],
memory:['DRAM','LPDDR','DDR','GDDR','HBM','NAND','儲存控制器','SSD','頻寬','延遲','效率','耐久度'],
display:['LCD','IPS','OLED','柔性 OLED','摺疊螢幕','Tandem OLED','MiniLED','MicroLED','更新率','VRR','亮度','HDR','色彩','像素密度','觸控','手寫筆','耐用度','良率'],
imaging:['影像感測器','感測器架構','像素技術','感測器尺寸','解析度','動態範圍','讀出','低光源','堆疊式感測器','自動對焦','OIS','鏡頭','潛望式鏡頭','光學變焦','運算攝影','錄影'],
electronics:['PCB','密度','訊號完整性','電力傳輸','RF','天線','高速介面','微型化','可靠度','可維修性'],
thermal:['被動散熱','石墨','均熱片','熱導管','均熱板','散熱鰭片','風扇','多風扇','液冷','主動散熱','導熱介面材料','機殼散熱','散熱演算法','噪音最佳化'],
battery:['電池化學','能量密度','壽命','安全','快速充電','無線充電','反向充電','BMS','充電效率','電力轉換'],
connectivity:['行動通訊','Wi-Fi','Bluetooth','NFC','GNSS','UWB','衛星通訊','RF 前端','天線','MIMO'],
mechanical:['材料','玻璃','金屬','複合材料','結構','防水','防塵','耐用度','減重','輕薄','鉸鏈','柔性結構','柔性 PCB','摺疊','多摺疊','捲軸'],
design:['工業設計','機構設計','人體工學','產品比例','設計語言','材料整合','相機整合','內部配置','人因工程','可維修性','摺疊設計','輕量化設計'],
audio:['喇叭','麥克風','編解碼器','單體','ANC','通透模式','波束成形','空間音訊','無線音訊','音訊 DSP','聲學工程'],
xr:['光學','Pancake','光波導','XR 顯示器','眼動追蹤','臉部追蹤','手部追蹤','Inside-out','深度','透視','空間建圖','SLAM','互動'],
os:['核心','排程器','記憶體管理','檔案系統','驅動框架','安全','執行環境','多工','電源管理','更新系統','相容性','UI 框架','跨裝置基礎'],
ux:['UI 設計','UX','導覽','動畫','回應性','自訂','無障礙','觸控','手寫筆','桌面','摺疊介面','跨裝置'],
software:['SDK','開發工具','App Store','API','雲端','帳號','備份','同步','生產力','遊戲','媒體','訂閱','接續互通','第三方整合'],
ai:['模型研究','裝置端 AI','助理','生成式 AI','視覺','語音','多模態','OS 整合','AI API','邊緣 AI','最佳化','個人 AI','Agent 技術'],
manufacturing:['電子製造','PCB','SMT','裝置組裝','顯示器製造','感測器製造','電池製造','機構製造','精密製造','自動化','品質控制','良率最佳化','生產效率','彈性製造']};
export function makeTechnologies():Technology[] { return (Object.entries(technologyTopics) as [Domain,string[]][]).flatMap(([domain,names])=>names.flatMap((name,index)=>Array.from({length:5},(_,tier)=>({id:`tech-${domain}-${index}-${tier+1}`,name:`${name} ${tier+1} 代`,domain,level:tier+1,frontierYear:2007+tier*6+Math.floor(index/6),workload:90*(1+tier*0.7),difficulty:1+index/30,equipment:1+tier*0.5,prerequisites:tier?[`tech-${domain}-${index}-${tier}`]:[]})))); }
export const formFactors:Partial<Record<Category,string[]>>={phone:['直板','上下摺疊','書本摺疊','三摺疊','捲軸'],tablet:['標準','摺疊','多摺疊'],laptop:['掀蓋','二合一','分離式','摺疊']};
export const channels=['品牌行銷','產品廣告','發表活動','網路行銷','創作者與媒體','零售促銷'];
export const domainFor=(category:Category):Domain=>({cpu:'semiconductor',gpu:'semiconductor',graphics:'semiconductor',soc:'semiconductor',npu:'ai',modem:'connectivity',ram:'memory',memory:'memory',storage:'memory',display:'display',sensor:'imaging',battery:'battery',mainboard:'electronics',os:'os',sdk:'software',store:'software',cloud:'software',software:'software',ecosystem:'software',headphones:'audio',tws:'audio',vr:'xr',mr:'xr',glasses:'xr'} as Partial<Record<Category,Domain>>)[category]??'design';
