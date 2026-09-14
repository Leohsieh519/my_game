import type {Inheritance} from '../engine/products';
import {ProductOperations} from './ProductOperations';
import {useState} from 'react';
import {categories,segments} from '../data/catalog';
import type {Category,GameState,Segment,ProductLine} from '../engine/model';
import type {GameAction} from '../engine/actions';

const inheritLabels:Record<keyof Inheritance,string>={design:'外觀與內部配置',specs:'硬體與軟體規格',components:'元件選擇',suppliers:'供應來源分配',os:'作業系統',positioning:'客群、市場與價格定位',skus:'SKU 版本與售價'};
const statusLabels={active:'營運中',paused:'已暫停',ended:'已結束'} as const;

function GenerationForm({line,dispatch}:{line:ProductLine;dispatch:(a:GameAction)=>void}){
 const [name,setName]=useState(`${line.name} ${line.generations.length+1}`),[inherit,setInherit]=useState<Inheritance>({design:true,specs:true,components:true,suppliers:true,os:true,positioning:true,skus:true});
 return <form onSubmit={e=>{e.preventDefault();dispatch({type:'createGeneration',lineId:line.id,name,inherit});}}><label>新世代名稱<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>{line.generations.length>0&&<details><summary>選擇沿用上一代的設定</summary>{(Object.entries(inheritLabels) as [keyof Inheritance,string][]).map(([key,label])=><label className="overtime" key={key}><input type="checkbox" checked={!!inherit[key]} onChange={e=>setInherit({...inherit,[key]:e.target.checked})}/>{label}</label>)}<small>工程進度、庫存、銷售與成本會從零開始。</small></details>}<button disabled={line.status!=='active'}>＋ 建立下一代</button></form>;
}

function LineControls({line,hasOpenProduct,dispatch}:{line:ProductLine;hasOpenProduct:boolean;dispatch:(a:GameAction)=>void}){
 const [name,setName]=useState(line.name),[segment,setSegment]=useState(line.positioning);
 if(line.status==='ended')return <p>此產品線已結束，歷代產品與銷售紀錄會保留。</p>;
 return <details><summary>管理產品線</summary><form className="inline-form" onSubmit={e=>{e.preventDefault();dispatch({type:'line',lineId:line.id,name,segment});}}><label>名稱<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label>定位<select value={segment} onChange={e=>setSegment(e.target.value as Segment)}>{Object.entries(segments).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button>儲存名稱與定位</button></form><div className="button-row"><button onClick={()=>dispatch({type:'line',lineId:line.id,status:line.status==='active'?'paused':'active'})}>{line.status==='active'?'暫停產品線':'恢復產品線'}</button><button disabled={hasOpenProduct} onClick={()=>dispatch({type:'line',lineId:line.id,status:'ended'})}>結束產品線</button></div>{hasOpenProduct&&<small>必須先結束此產品線所有進行中的產品，才能永久結束產品線。</small>}</details>;
}

export function ProductPage({state,dispatch,showOperations=true}:{state:GameState;dispatch:(a:GameAction)=>void;showOperations?:boolean}){
 const [selectedId,setSelectedId]=useState(''),selected=state.products.find(p=>p.companyId===state.playerId&&p.id===selectedId)??state.products.find(p=>p.companyId===state.playerId),[name,setName]=useState('Nova S 系列'),[category,setCategory]=useState<Category>('phone'),[segment,setSegment]=useState<Segment>('mainstream'),lines=state.lines.filter(x=>x.companyId===state.playerId);
 return <><div className="page-heading"><div><div className="eyebrow">PRODUCT PORTFOLIO</div><h1>{showOperations?'選擇產品，推進每一代':'建立長期產品線'}</h1></div><span>{lines.length} 條產品線</span></div><form className="panel inline-form" onSubmit={e=>{e.preventDefault();dispatch({type:'createLine',name,category,segment});}}><label>產品線名稱<input value={name} onChange={e=>setName(e.target.value)}/></label><label>類型<select value={category} onChange={e=>setCategory(e.target.value as Category)}>{Object.entries(categories).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>定位<select value={segment} onChange={e=>setSegment(e.target.value as Segment)}>{Object.entries(segments).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button className="primary">建立產品線</button></form><div className="card-grid">{lines.map(line=>{const products=state.products.filter(p=>p.lineId===line.id),hasOpenProduct=products.some(p=>p.stage!=='ended');return <article className="panel" key={line.id}><span className="eyebrow">{categories[line.category]} · {statusLabels[line.status]}</span><h2>{line.name}</h2><p>{segments[line.positioning]} · 累計銷售 {line.cumulativeSales.toLocaleString()} 台 · 裝機 {line.installedBase.toLocaleString()} 台</p>{products.map(product=><div className="list-row" key={product.id}><button onClick={()=>setSelectedId(product.id)}>{product.name}</button><span>{product.lifecycle}</span></div>)}<LineControls line={line} hasOpenProduct={hasOpenProduct} dispatch={dispatch}/><GenerationForm key={`${line.id}-${line.generations.length}`} line={line} dispatch={dispatch}/></article>;})}</div>{showOperations&&selected&&<ProductOperations key={selected.id} product={selected} state={state} dispatch={dispatch}/>}</>;
}
