import type {GameState,Product} from '../engine/model';
import type {GameAction} from '../engine/actions';
import {derivePerformance,engineeringIssues} from '../engine/design';
import {unitCosts} from '../engine/products';
const fields=[
 ['cpuCores','CPU 核心數',1,256,1],['clock','CPU 時脈（GHz）',0.1,12,0.1],['ram','基本 RAM（GB）',1,4096,1],['storage','基本儲存（GB）',1,1048576,1],
 ['refresh','更新率（Hz）',1,1000,1],['brightness','亮度（nits）',1,10000,1],['resolution','解析度高度（px）',64,16384,1],
 ['sensorSize','感光元件尺寸（吋）',0.01,4,0.01],['megapixels','畫素（MP）',0.1,500,0.1],['aperture','光圈 f/',0.5,16,0.1],['isp','ISP 處理能力',0.1,100,0.1],['photography','計算攝影能力',0.1,5,0.1],['supportYears','支援年數',1,10,1]
] as const;
export function SpecificationsEditor({product:p,state,dispatch}:{product:Product;state:GameState;dispatch:(a:GameAction)=>void}){
 const performance=derivePerformance(state,p),cost=unitCosts(state,p),issues=engineeringIssues(state,p);
 return <details><summary>效能、螢幕與相機規格</summary><form onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget),patch:Extract<GameAction,{type:'specifications'}>['patch']={};for(const [key] of fields)patch[key]=Number(data.get(key));patch.ois=data.get('ois')==='on';patch.autofocus=data.get('autofocus')==='on';dispatch({type:'specifications',productId:p.id,patch});}}><fieldset disabled={p.stage!=='design'}><div className="card-grid">{fields.map(([key,label,min,max,step])=><label key={key}>{label}<input required type="number" name={key} min={min} max={max} step={step} defaultValue={p.specs[key]}/></label>)}</div><label className="overtime"><input type="checkbox" name="ois" defaultChecked={p.specs.ois}/>光學防手震</label><label className="overtime"><input type="checkbox" name="autofocus" defaultChecked={p.specs.autofocus}/>自動對焦</label><button>套用規格並檢查</button></fieldset></form><p>峰值性能 {performance.peak.toFixed(2)} · 持續性能 {performance.sustained.toFixed(2)}<br/>估計續航 {performance.batteryHours.toFixed(1)} 小時 · 相機表現 {performance.camera.toFixed(2)}<br/>基本配置直接成本 NT${cost.direct.toLocaleString('zh-TW',{maximumFractionDigits:0})}</p>{issues.length>0&&<ul>{issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}<small>現有 SKU 的 RAM／儲存容量不會被基本規格覆寫；工程開始後鎖定規格。</small></details>;
}
