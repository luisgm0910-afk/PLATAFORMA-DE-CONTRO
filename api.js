/* ============ CONFIGURACIÓN: edita solo estas 2 líneas ============ */
const SUPABASE_URL='https://supabase.com/dashboard/project/ytsdhvpycrwhtzbpbnic/settings/api-keys';
const SUPABASE_KEY='sb_secret_rbhb1EMaE4rVfZcGQN8JMQ_-3fGEudV';
/* ================================================================== */
const SB_STORES=['SAN FELIPE','ACARIGUA','BQTO 1','BQTO2','CORO','BARINAS','EL VIGIA','MERIDA','PUNTO FIJO','CABUDARE','SAN CRISTOBAL','VALERA'];
const SB_CATS=['OUTLET','DEFECTO','ACTIVO FIJO','TECNO','HOME','JUGUETERIA','LINEA BLANCA','LINEA MARRON','LINEA MENOR','NAVIDAD','FERRETERIA','TIENDA POR DEPARTAMENTO'];
const SB_OPS=['total_clientes','total_facturas','efectividad','facturas_da_cuotas','facturas_cashea','venta_total_usd','facturas_1_producto','facturas_mas_2_productos','cantidad_producto_oi','cantidad_producto_frio','dolares_recibidos','euros_recibidos','cop_recibidos','clientes_por_cambio','clientes_asesoria_postventa','casos_da_cuotas','pagos_cuotas','inventario_combustible_lts','combustible_comprado','inventario_agua_bot','agua_comprada','interrupcion_electrica'];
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
const d={};SB_OPS.forEach(f=>{const x=p.data?.[f];if(f==='interrupcion_electrica'){d[f]=String(x??'').trim();return}const n=Number(x===''||x==null?0:x);if(!isFinite(n)||n<0)throw Error('Valor inválido: '+f);d[f]=n});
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
