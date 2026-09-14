interface PagesContext {request:Request}
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json;charset=UTF-8','cache-control':'no-store'}});
export async function onRequestPost({request}:PagesContext){
 const key=request.headers.get('x-gemini-api-key');if(!key||key.length<8||key.length>500)return json({error:'缺少有效的 Gemini API Key。'},401);
 const contentLength=Number(request.headers.get('content-length')??0);if(contentLength>150000)return json({error:'策略快照過大。'},413);
 let body:unknown;try{body=await request.json();}catch{return json({error:'請求 JSON 無效。'},400);}if(!body||typeof body!=='object')return json({error:'請求內容無效。'},400);
 const {model,input,responseFormat}=body as {model?:unknown;input?:unknown;responseFormat?:unknown};if(typeof model!=='string'||!/^[a-z0-9._-]{1,100}$/i.test(model)||typeof input!=='string'||input.length>100000||!responseFormat||typeof responseFormat!=='object'||JSON.stringify(responseFormat).length>20000)return json({error:'模型、快照或輸出格式無效。'},400);
 let upstream:Response;try{upstream=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({model,input,store:false,response_format:responseFormat})});}catch{return json({error:'無法連線 Gemini API。'},502);}
 const data=await upstream.json().catch(()=>null) as {error?:{message?:string};steps?:Array<{type?:string;content?:Array<{type?:string;text?:string}>}>}|null;if(!upstream.ok)return json({error:data?.error?.message??`Gemini API 回應 ${upstream.status}`},upstream.status);
 const text=data?.steps?.flatMap(step=>step.content??[]).find(content=>content.type==='text'&&typeof content.text==='string')?.text;if(!text)return json({error:'Gemini API 沒有回傳策略文字。'},502);return json({text});
}
