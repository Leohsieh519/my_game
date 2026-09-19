import type {Inheritance} from '../engine/products';
import {useState} from 'react';
import {categories,segments} from '../data/catalog';
import type {Category,GameState,Segment,ProductLine} from '../engine/model';
import type {GameAction} from '../engine/actions';

const inheritLabels:Record<keyof Inheritance,string>={design:'外觀與內部配置',specs:'硬體與軟體規格',components:'元件選擇',suppliers:'供應來源分配',os:'作業系統',positioning:'客群、市場與價格定位',skus:'SKU 版本與售價'};
const statusLabels={active:'營運中',paused:'已暫停',ended:'已結束'} as const;
const productStages={design:'設計中',engineering:'工程開發',validation:'產品驗證',ready:'可上市',launched:'已上市',ended:'已結束'} as const;

type Dispatch=(action:GameAction)=>string|undefined;
function GenerationForm({line,dispatch,onDesign}:{line:ProductLine;dispatch:Dispatch;onDesign?:(id:string)=>void}){
 const [name,setName]=useState(`${line.name} ${line.generations.length+1}`),[inherit,setInherit]=useState<Inheritance>({design:true,specs:true,components:true,suppliers:true,os:true,positioning:true,skus:true});
 return <form onSubmit={e=>{e.preventDefault();const id=dispatch({type:'createGeneration',lineId:line.id,name,inherit});if(id)onDesign?.(id);}}><label>新世代名稱<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>{line.generations.length>0&&<details><summary>選擇沿用上一代的設定</summary>{(Object.entries(inheritLabels) as [keyof Inheritance,string][]).map(([key,label])=><label className="overtime" key={key}><input type="checkbox" checked={!!inherit[key]} onChange={e=>setInherit({...inherit,[key]:e.target.checked})}/>{label}</label>)}<small>工程進度、庫存、銷售與成本會從零開始。</small></details>}<button className="primary" disabled={line.status!=='active'}>＋ 建立並開始設計</button></form>;
}

function LineControls({line,hasOpenProduct,dispatch}:{line:ProductLine;hasOpenProduct:boolean;dispatch:Dispatch}){
 const [name,setName]=useState(line.name),[segment,setSegment]=useState(line.positioning);
 if(line.status==='ended')return <p>此產品線已結束，歷代產品與銷售紀錄會保留。</p>;
 return <details><summary>管理產品線</summary><form className="inline-form" onSubmit={e=>{e.preventDefault();dispatch({type:'line',lineId:line.id,name,segment});}}><label>名稱<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label>定位<select value={segment} onChange={e=>setSegment(e.target.value as Segment)}>{Object.entries(segments).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button>儲存名稱與定位</button></form><div className="button-row"><button onClick={()=>dispatch({type:'line',lineId:line.id,status:line.status==='active'?'paused':'active'})}>{line.status==='active'?'暫停產品線':'恢復產品線'}</button><button disabled={hasOpenProduct} onClick={()=>dispatch({type:'line',lineId:line.id,status:'ended'})}>結束產品線</button></div>{hasOpenProduct&&<small>必須先結束此產品線所有進行中的產品，才能永久結束產品線。</small>}</details>;
}

export function ProductPage({state,dispatch,showOperations=true,onDesign}:{state:GameState;dispatch:Dispatch;showOperations?:boolean;onDesign?:(id:string)=>void}){
 const [name,setName]=useState('Nova S 系列'),[category,setCategory]=useState<Category>('phone'),[segment,setSegment]=useState<Segment>('mainstream'),lines=state.lines.filter(x=>x.companyId===state.playerId);
 return <><div className="page-heading"><div><div className="eyebrow">PRODUCT PORTFOLIO</div><h1>{showOperations?'選擇要開發的產品':'建立長期產品線'}</h1>{showOperations&&<p>選擇後會直接進入硬體、外觀、工程、定價與生產的完整流程。</p>}</div><span>{lines.length} 條產品線</span></div><form className="panel inline-form" onSubmit={e=>{e.preventDefault();dispatch({type:'createLine',name,category,segment});}}><label>產品線名稱<input value={name} onChange={e=>setName(e.target.value)}/></label><label>類型<select value={category} onChange={e=>setCategory(e.target.value as Category)}>{Object.entries(categories).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>定位<select value={segment} onChange={e=>setSegment(e.target.value as Segment)}>{Object.entries(segments).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button className="primary">建立產品線</button></form><div className="card-grid">{lines.map(line=>{const products=state.products.filter(p=>p.lineId===line.id),hasOpenProduct=products.some(p=>p.stage!=='ended');return <article className="panel" key={line.id}><span className="eyebrow">{categories[line.category]} · {statusLabels[line.status]}</span><h2>{line.name}</h2><p>{segments[line.positioning]} · 累計銷售 {line.cumulativeSales.toLocaleString()} 台 · 裝機 {line.installedBase.toLocaleString()} 台</p>{products.map(product=><div className="list-row product-row" key={product.id}><div><strong>{product.name}</strong><small>{product.lifecycle} · {productStages[product.stage]}</small></div><button className="primary" onClick={()=>onDesign?.(product.id)}>{product.stage==='ended'?'檢視產品':'繼續開發 →'}</button></div>)}<LineControls line={line} hasOpenProduct={hasOpenProduct} dispatch={dispatch}/><GenerationForm key={`${line.id}-${line.generations.length}`} line={line} dispatch={dispatch} onDesign={onDesign}/></article>;})}</div></>;
}
