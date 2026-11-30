<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
require_once __DIR__ . '/config.php';
function out($data,$status=200){http_response_code($status);echo json_encode($data,JSON_UNESCAPED_UNICODE);exit;}
try{
 $pdo=new PDO('mysql:host='.DB_HOST.';dbname='.DB_NAME.';charset=utf8mb4',DB_USER,DB_PASS,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
 $pdo->exec("CREATE TABLE IF NOT EXISTS sku_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,store VARCHAR(80) NOT NULL,report_date DATE NOT NULL,
  values_json JSON NOT NULL,units_json JSON NOT NULL,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_store_date(store,report_date),INDEX idx_report_date(report_date)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
 // Compatibilidad automática con bases de versiones anteriores.
 // CREATE TABLE IF NOT EXISTS no modifica tablas ya existentes, por eso verificamos columnas.
 $skuCols=$pdo->query("SHOW COLUMNS FROM sku_reports")->fetchAll(PDO::FETCH_COLUMN,0);
 if(!in_array('report_date',$skuCols,true)){
  $pdo->exec("ALTER TABLE sku_reports ADD COLUMN report_date DATE NULL AFTER store");
  if(in_array('created_at',$skuCols,true)){
   $pdo->exec("UPDATE sku_reports SET report_date=DATE(created_at) WHERE report_date IS NULL");
  }else{
   $pdo->exec("UPDATE sku_reports SET report_date=CURDATE() WHERE report_date IS NULL");
  }
  $pdo->exec("ALTER TABLE sku_reports MODIFY report_date DATE NOT NULL");
  $skuCols[]='report_date';
 }
 if(!in_array('units_json',$skuCols,true)){
  $pdo->exec("ALTER TABLE sku_reports ADD COLUMN units_json JSON NULL AFTER values_json");
  $pdo->exec("UPDATE sku_reports SET units_json='{}' WHERE units_json IS NULL");
  $pdo->exec("ALTER TABLE sku_reports MODIFY units_json JSON NOT NULL");
  $skuCols[]='units_json';
 }else{
  $pdo->exec("UPDATE sku_reports SET units_json='{}' WHERE units_json IS NULL");
 }
 // Los reportes son históricos: eliminar una eventual clave UNIQUE(store) heredada.
 $idx=$pdo->query("SHOW INDEX FROM sku_reports")->fetchAll(PDO::FETCH_ASSOC);
 $uniqueStore=[];$uniqueStoreParts=[];
 foreach($idx as $ix){
  if((int)$ix['Non_unique']===0 && $ix['Key_name']!=='PRIMARY'){
   $uniqueStoreParts[$ix['Key_name']][]=$ix['Column_name'];
  }
 }
 foreach($uniqueStoreParts as $keyName=>$parts){
  if(count($parts)===1 && $parts[0]==='store')$uniqueStore[$keyName]=true;
 }
 foreach(array_keys($uniqueStore) as $keyName){
  $safeKey=str_replace('`','``',$keyName);
  $pdo->exec("ALTER TABLE sku_reports DROP INDEX `".$safeKey."`");
 }
 $idxNow=$pdo->query("SHOW INDEX FROM sku_reports")->fetchAll(PDO::FETCH_ASSOC);
 $idxNames=[];foreach($idxNow as $ixNow)$idxNames[$ixNow['Key_name']]=true;
 if(!isset($idxNames['idx_store_date']))$pdo->exec("CREATE INDEX idx_store_date ON sku_reports(store,report_date)");
 if(!isset($idxNames['idx_report_date']))$pdo->exec("CREATE INDEX idx_report_date ON sku_reports(report_date)");
 $pdo->exec("CREATE TABLE IF NOT EXISTS store_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,store VARCHAR(80) NOT NULL,report_date DATE NOT NULL,
  data_json JSON NOT NULL,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ops_store_date(store,report_date),INDEX idx_ops_date(report_date)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
 $stores=['SAN FELIPE','ACARIGUA','BQTO 1','BQTO2','CORO','BARINAS','EL VIGIA','MERIDA','PUNTO FIJO','CABUDARE','SAN CRISTOBAL','VALERA'];
 $cats=['OUTLET','DEFECTO','ACTIVO FIJO','TECNO','HOME','JUGUETERIA','LINEA BLANCA','LINEA MARRON','LINEA MENOR','NAVIDAD','FERRETERIA','TIENDA POR DEPARTAMENTO'];
 $opsFields=['total_clientes','total_facturas','efectividad','facturas_da_cuotas','facturas_cashea','venta_total_usd','facturas_1_producto','facturas_mas_2_productos','cantidad_producto_oi','cantidad_producto_frio','dolares_recibidos','euros_recibidos','cop_recibidos','clientes_por_cambio','clientes_asesoria_postventa','casos_da_cuotas','pagos_cuotas','inventario_combustible_lts','combustible_comprado','inventario_agua_bot','agua_comprada','interrupcion_electrica'];
 $action=$_GET['action']??'';
 if($action==='list'){
  $rows=$pdo->query("SELECT id,store,report_date,values_json,units_json,created_at FROM sku_reports ORDER BY report_date DESC,id DESC")->fetchAll();
  $data=[];foreach($rows as $r)$data[]=['id'=>(int)$r['id'],'store'=>$r['store'],'report_date'=>$r['report_date'],'values'=>json_decode($r['values_json'],true)?:[],'units'=>json_decode($r['units_json']??'{}',true)?:[],'created_at'=>$r['created_at']];
  out(['ok'=>true,'data'=>$data]);
 }
 if($action==='save'&&$_SERVER['REQUEST_METHOD']==='POST'){
  $in=json_decode(file_get_contents('php://input'),true);if(!is_array($in))out(['ok'=>false,'error'=>'Solicitud inválida'],400);
  $store=trim($in['store']??'');$date=$in['report_date']??date('Y-m-d');$dt=DateTime::createFromFormat('!Y-m-d',$date);
  if(!in_array($store,$stores,true)||!$dt||$dt->format('Y-m-d')!==$date)out(['ok'=>false,'error'=>'Tienda o fecha inválida'],422);
  $v=$in['values']??[];$u=$in['units']??[];
  foreach($cats as $c){
   $n=$v[$c]??0;if($n===''||$n===null)$n=0;
   if(!is_numeric($n)||(int)$n<0||(string)(int)$n!=(string)$n)out(['ok'=>false,'error'=>'SKU inválido en '.$c],422);$v[$c]=(int)$n;
   $n=$u[$c]??0;if($n===''||$n===null)$n=0;
   if(!is_numeric($n)||(int)$n<0||(string)(int)$n!=(string)$n)out(['ok'=>false,'error'=>'Unidades inválidas en '.$c],422);$u[$c]=(int)$n;
  }
  $st=$pdo->prepare("INSERT INTO sku_reports(store,report_date,values_json,units_json) VALUES(?,?,?,?)");
  $st->execute([$store,$date,json_encode($v,JSON_UNESCAPED_UNICODE),json_encode($u,JSON_UNESCAPED_UNICODE)]);
  out(['ok'=>true,'id'=>(int)$pdo->lastInsertId(),'message'=>'Reporte SKU guardado']);
 }
 if($action==='ops_list'){
  $rows=$pdo->query("SELECT id,store,report_date,data_json,created_at FROM store_reports ORDER BY report_date DESC,id DESC")->fetchAll();$data=[];
  foreach($rows as $r)$data[]=['id'=>(int)$r['id'],'store'=>$r['store'],'report_date'=>$r['report_date'],'data'=>json_decode($r['data_json'],true)?:[],'created_at'=>$r['created_at']];
  out(['ok'=>true,'data'=>$data]);
 }
 if($action==='ops_save'&&$_SERVER['REQUEST_METHOD']==='POST'){
  $in=json_decode(file_get_contents('php://input'),true);if(!is_array($in))out(['ok'=>false,'error'=>'Solicitud inválida'],400);
  $store=trim($in['store']??'');$date=$in['report_date']??date('Y-m-d');$dt=DateTime::createFromFormat('!Y-m-d',$date);
  if(!in_array($store,$stores,true)||!$dt||$dt->format('Y-m-d')!==$date)out(['ok'=>false,'error'=>'Tienda o fecha inválida'],422);
  $data=$in['data']??[];foreach($opsFields as $f){
   $x=$data[$f]??'';
   if($f==='interrupcion_electrica'){$data[$f]=trim((string)$x);continue;}
   if($x===''||$x===null)$x=0;
   if(!is_numeric($x)||!is_finite((float)$x)||$x<0)out(['ok'=>false,'error'=>'Valor inválido: '.$f],422);
   $data[$f]=$x;
  }
  $st=$pdo->prepare("INSERT INTO store_reports(store,report_date,data_json) VALUES(?,?,?)");$st->execute([$store,$date,json_encode($data,JSON_UNESCAPED_UNICODE)]);
  out(['ok'=>true,'id'=>(int)$pdo->lastInsertId(),'message'=>'Consolidado guardado']);
 }
 out(['ok'=>false,'error'=>'Acción no válida'],404);
}catch(Throwable $e){out(['ok'=>false,'error'=>'Error del servidor: '.$e->getMessage()],500);}
?>