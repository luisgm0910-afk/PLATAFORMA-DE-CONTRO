/* ============ CONFIGURACIÓN: edita solo estas 2 líneas ============ */
const SUPABASE_URL = 'https://ytsdhvpycrwhtzbpbnic.supabase.co';
const SUPABASE_KEY='sb_publishable_vi7spPU1RLIU9oEGZwZBrA_xFIHahjj';
/* ================================================================== */
const SB_STORES=['SAN FELIPE','ACARIGUA','BQTO 1','BQTO2','CORO','BARINAS','EL VIGIA','MERIDA','PUNTO FIJO','CABUDARE','SAN CRISTOBAL','VALERA'];
const SB_CATS=['OUTLET','DEFECTO','ACTIVO FIJO','TECNO','HOME','JUGUETERIA','LINEA BLANCA','LINEA MARRON','LINEA MENOR','NAVIDAD','FERRETERIA','TIENDA POR DEPARTAMENTO'];
const SB_OPS=['total_clientes','total_facturas','efectividad','facturas_da_cuotas','facturas_cashea','venta_total_usd','facturas_1_producto','facturas_mas_2_productos','cantidad_producto_oi','cantidad_producto_frio','dolares_recibidos','euros_recibidos','cop_recibidos','clientes_por_cambio','clientes_asesoria_postventa','casos_da_cuotas','pagos_cuotas','inventario_combustible_lts','combustible_comprado','inventario_agua_bot','agua_comprada','interrupcion_electrica','online_facturas_dia','online_pendientes_retirar','online_pendientes_facturar','online_observaciones'];
const SB_SESSION='sb_session';
function sbH(tok){const h={apikey:SUPABASE_KEY,'Content-Type':'application/json'};if(tok)h.Authorization='Bearer '+tok;else if(!SUPABASE_KEY.startsWith('sb_'))h.Authorization='Bearer '+SUPABASE_KEY;return h}
function sbCheckCfg(){if(SUPABASE_URL.includes('XXXX')||SUPABASE_KEY.startsWith('TU_'))throw Error('Falta configurar SUPABASE_URL y SUPABASE_KEY en api.js')}
async function sbErr(r){try{const j=await r.json();return j.message||j.msg||j.error_description||j.error||('HTTP '+r.status)}catch(e){return 'HTTP '+r.status}}
function sbDate(d){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d||'');if(!m)return false;const x=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return x.getUTCFullYear()==+m[1]&&x.getUTCMonth()==+m[2]-1&&x.getUTCDate()==+m[3]}
function sbInt(x,msg){if(x===''||x==null)x=0;const n=Number(x);if(!Number.isInteger(n)||n<0)throw Error(msg);return n}
async function sbInsert(table,row){sbCheckCfg();const r=await fetch(SUPABASE_URL+'/rest/v1/'+table,{method:'POST',headers:{...sbH(),Prefer:'return=minimal'},body:JSON.stringify(row)});if(!r.ok)throw Error(await sbErr(r))}
/* ---- Guardar (formularios de las tiendas) ---- */
async function apiSaveSku(p){const store=String(p.store||'').trim(),date=p.report_date;if(!SB_STORES.includes(store)||!sbDate(date))throw Error('Tienda o fecha inválida');
const v={},u={};SB_CATS.forEach(c=>{v[c]=sbInt(p.values?.[c],'SKU inválido en '+c);u[c]=sbInt(p.units?.[c],'Unidades inválidas en '+c)});
await sbInsert('sku_reports',{store,report_date:date,values_json:v,units_json:u})}
async function apiSaveOps(p){const store=String(p.store||'').trim(),date=p.report_date;if(!SB_STORES.includes(store)||!sbDate(date))throw Error('Tienda o fecha inválida');
const d={};SB_OPS.forEach(f=>{const x=p.data?.[f];if(f==='interrupcion_electrica'||f==='online_observaciones'){d[f]=String(x??'').trim();return}const n=Number(x===''||x==null?0:x);if(!isFinite(n)||n<0||(['online_facturas_dia','online_pendientes_retirar','online_pendientes_facturar'].includes(f)&&!Number.isInteger(n)))throw Error('Valor inválido: '+f);d[f]=n});
await sbInsert('store_reports',{store,report_date:date,data_json:d})}
/* ---- Sesión (solo la central) ---- */
function sbSession(){try{return JSON.parse(localStorage.getItem(SB_SESSION))}catch(e){return null}}
function sbHasSession(){return !!sbSession()}
function sbLogout(){localStorage.removeItem(SB_SESSION)}
async function sbAuth(body,grant){sbCheckCfg();const r=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type='+grant,{method:'POST',headers:sbH(),body:JSON.stringify(body)});if(!r.ok)throw Error(grant==='password'?'Correo o contraseña incorrectos':'SESSION');const j=await r.json();localStorage.setItem(SB_SESSION,JSON.stringify({access_token:j.access_token,refresh_token:j.refresh_token,expires_at:Date.now()+(j.expires_in-30)*1000}));return j.access_token}
const sbLogin=(email,password)=>sbAuth({email,password},'password');
async function sbToken(){const s=sbSession();if(!s)throw Error('SESSION');if(Date.now()<s.expires_at)return s.access_token;try{return await sbAuth({refresh_token:s.refresh_token},'refresh_token')}catch(e){sbLogout();throw Error('SESSION')}}
/* ---- Leer (solo la central, con sesión). Pagina de 1000 en 1000 ---- */
async function sbList(table,cols){const tok=await sbToken(),out=[],PS=1000;for(let off=0;;off+=PS){const r=await fetch(SUPABASE_URL+'/rest/v1/'+table+'?select='+cols+'&order=report_date.desc,id.desc&limit='+PS+'&offset='+off,{headers:sbH(tok)});if(r.status===401||r.status===403){sbLogout();throw Error('SESSION')}if(!r.ok)throw Error(await sbErr(r));const rows=await r.json();out.push(...rows);if(rows.length<PS)break}return out}
const apiListSku=async()=>(await sbList('sku_reports','id,store,report_date,values_json,units_json,created_at')).map(r=>({id:r.id,store:r.store,report_date:r.report_date,values:r.values_json||{},units:r.units_json||{},created_at:r.created_at}));
const apiListOps=async()=>(await sbList('store_reports','id,store,report_date,data_json,created_at')).map(r=>({id:r.id,store:r.store,report_date:r.report_date,data:r.data_json||{},created_at:r.created_at}));

/* ---- Central: editar, eliminar y restaurar (requieren sesión) ---- */
async function sbWrite(method,table,query,body,prefer){const tok=await sbToken();const r=await fetch(SUPABASE_URL+'/rest/v1/'+table+query,{method,headers:{...sbH(tok),Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body)});
if(r.status===401)throw Error('SESSION');if(!r.ok)throw Error(await sbErr(r));return r.json()}
const SB_RLS_MSG='La base de datos no permitió el cambio (revisa las políticas RLS de la tabla).';
async function sbDelete(table,id){const rows=await sbWrite('DELETE',table,'?id=eq.'+encodeURIComponent(id),undefined,'return=representation');if(!rows.length)throw Error(SB_RLS_MSG)}
async function sbPatch(table,id,patch){const rows=await sbWrite('PATCH',table,'?id=eq.'+encodeURIComponent(id),patch,'return=representation');if(!rows.length)throw Error(SB_RLS_MSG)}
function sbCheckBase(p){const store=String(p.store||'').trim();if(!SB_STORES.includes(store)||!sbDate(p.report_date))throw Error('Tienda o fecha inválida');return{store,report_date:p.report_date}}
function sbCleanSku(p){const b=sbCheckBase(p),v={},u={};SB_CATS.forEach(c=>{v[c]=sbInt(p.values?.[c],'SKU inválido en '+c);u[c]=sbInt(p.units?.[c],'Unidades inválidas en '+c)});return{...b,values_json:v,units_json:u}}
function sbCleanOps(p){const b=sbCheckBase(p),d={};SB_OPS.forEach(f=>{const x=p.data?.[f];if(f==='interrupcion_electrica'||f==='online_observaciones'){d[f]=String(x??'').trim();return}const n=Number(x===''||x==null?0:x);if(!isFinite(n)||n<0||(['online_facturas_dia','online_pendientes_retirar','online_pendientes_facturar'].includes(f)&&!Number.isInteger(n)))throw Error('Valor inválido: '+f);d[f]=n});return{...b,data_json:d}}
async function apiDeleteSku(id){await sbDelete('sku_reports',id)}
async function apiDeleteOps(id){await sbDelete('store_reports',id)}
async function apiUpdateSku(id,p){await sbPatch('sku_reports',id,sbCleanSku(p))}
async function apiUpdateOps(id,p){await sbPatch('store_reports',id,sbCleanOps(p))}
/* Restaurar: upsert por id, en lotes de 500 */
async function sbImport(table,rows){for(let i=0;i<rows.length;i+=500)await sbWrite('POST',table+'?on_conflict=id','',rows.slice(i,i+500),'resolution=merge-duplicates,return=minimal'.replace('return=minimal','return=representation'))}
async function apiImportSku(rows){await sbImport('sku_reports',rows.map(r=>({id:r.id,...sbCleanSku(r),created_at:r.created_at})))}
async function apiImportOps(rows){await sbImport('store_reports',rows.map(r=>({id:r.id,...sbCleanOps(r),created_at:r.created_at})))}

/* Reportes diarios */
async function sbOptimizeEvidenceImage(file){
 if(!file||!file.type?.startsWith('image/'))return file;
 try{
  const bitmap=await createImageBitmap(file);const max=1600,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
  if(scale>=1&&file.size<700*1024){bitmap.close?.();return file}
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d',{alpha:false});ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.78));if(!blob)return file;
  return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg',lastModified:Date.now()});
 }catch(e){return file}
}
async function sbUploadEvidence(file,store,kind,date){
 if(!file)return null;
 file=await sbOptimizeEvidenceImage(file);
 const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
 const path=`${kind}/${date}/${store.replace(/[^a-zA-Z0-9_-]/g,'_')}_${Date.now()}_${safe}`;
 const r=await fetch(SUPABASE_URL+'/storage/v1/object/daily-evidence/'+path,{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':file.type||'application/octet-stream','x-upsert':'false'},body:file});
 if(!r.ok)throw Error('No se pudo subir '+file.name+': '+await sbErr(r));
 return SUPABASE_URL+'/storage/v1/object/public/daily-evidence/'+path;
}
async function apiSaveDailyReport(p){
 const store=String(p.store||'').trim(),date=p.report_date,kind=p.kind;
 if(!SB_STORES.includes(store)||!sbDate(date))throw Error('Tienda o fecha inválida');
 if(!['escaneo','ciclico'].includes(kind))throw Error('Tipo de reporte inválido');
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.report_time||''))throw Error('Indica una hora válida');
 if(!p.evidence)throw Error('Adjunta la captura requerida');
 const row={store,report_date:date,report_time:p.report_time,kind,evidence_url:await sbUploadEvidence(p.evidence,store,kind,date)};
 if(kind==='ciclico'){
  row.sent_by=String(p.sent_by||'').trim();if(!row.sent_by)throw Error('Indica quién envió el cíclico');
  row.has_crossings=String(p.has_crossings)==='true';row.crossings_text=String(p.crossings_text||'').trim();
  if(row.has_crossings&&!row.crossings_text)throw Error('Describe el o los cruces de inventario');
  if(p.excel)row.excel_url=await sbUploadEvidence(p.excel,store,kind,date);
  if(p.pdf)row.pdf_url=await sbUploadEvidence(p.pdf,store,kind,date);
 }
 await sbInsert('daily_reports',row);
}
async function apiListDailyReports(){return sbList('daily_reports','id,store,report_date,report_time,kind,sent_by,evidence_url,has_crossings,crossings_text,excel_url,pdf_url,created_at')}
async function apiDeleteDailyReport(id){await sbDelete('daily_reports',id)}
async function apiDeleteDailyReports(ids){
 const clean=[...new Set((ids||[]).map(x=>String(x)).filter(x=>/^\d+$/.test(x)))];
 if(!clean.length)throw Error('No hay reportes válidos seleccionados');
 const query='?id=in.('+clean.join(',')+')';
 const rows=await sbWrite('DELETE','daily_reports',query,undefined,'return=representation');
 if(rows.length!==clean.length)throw Error('Se eliminaron '+rows.length+' de '+clean.length+' reportes. Verifica los permisos DELETE/RLS.');
 return rows.length;
}
