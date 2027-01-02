<?php
// PHP 7.4+. The server receives only allow-listed course data.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function respond($result,$status=200){
 http_response_code($status);
 echo json_encode($result,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
 exit;
}
function fail($text,$status=400){respond(['error'=>$text],$status);}
function checkValue($ok){if(!$ok) fail('Проверьте название и координаты всех отрезков.');}
function numericValue($v){return (is_int($v)||is_float($v))&&is_finite($v);}
function coords($point){
 checkValue(is_array($point)&&count($point)===2&&numericValue($point[0]??null)&&numericValue($point[1]??null)&&abs($point[0])<=90&&abs($point[1])<=180);
 return [$point[0],$point[1]];
}
function cleanPark($park){
 checkValue(is_array($park));
 $id=$park['id']??null;$name=$park['name']??null;$holes=$park['holes']??null;
 checkValue(is_string($id)&&preg_match('/^(metrix-[0-9]{1,12}|custom-[A-Za-z0-9-]{1,80})$/D',$id));
 checkValue(is_string($name)&&trim($name)!==''&&strlen($name)<=400&&!preg_match('/[<>\x00-\x1f]/',$name));
 checkValue(is_array($holes)&&count($holes)>=1&&count($holes)<=100);
 $out=[];$seen=[];
 foreach($holes as $h){
  checkValue(is_array($h));
  $n=$h['number']??null;$par=$h['par']??null;$len=$h['length']??null;
  checkValue(is_string($n)&&preg_match('/^[\p{L}0-9 ._-]{1,12}$/uD',$n)&&!isset($seen[$n]));
  $seen[$n]=true;
  checkValue(is_int($par)&&$par>=2&&$par<=10&&numericValue($len)&&$len>=1&&$len<=10000);
  $tee=coords($h['tee']??null);$basket=coords($h['basket']??null);
  checkValue(hypot($tee[0]-$basket[0],($tee[1]-$basket[1])*cos(deg2rad($tee[0])))*111195>=1);
  $row=['number'=>$n,'tee'=>$tee,'basket'=>$basket,'par'=>$par,'length'=>$len,'lengthSource'=>'official'];
  foreach(['teeHeight','basketHeight'] as $k)if(isset($h[$k])){
   checkValue(numericValue($h[$k])&&abs($h[$k])<=300);$row[$k]=$h[$k];
  }
  $out[]=$row;
 }
 return ['id'=>$id,'name'=>trim($name),'holes'=>$out,'updatedAt'=>(int)round(microtime(true)*1000)];
}
$dir=__DIR__.'/dg-data';
$file=$dir.'/catalog.json';
$write=$_SERVER['REQUEST_METHOD']==='POST';
if(!$write&&$_SERVER['REQUEST_METHOD']!=='GET')fail('Только GET или POST',405);
if($write){
 $secret=$_SERVER['HTTP_X_DG_KEY']??'';
 $hash=''; if(is_file(__DIR__.'/dg-publisher.php')) $hash=require __DIR__.'/dg-publisher.php';
 if(!is_string($hash)||!$secret||!hash_equals($hash,hash('sha256',$secret)))fail('Неверный ключ организатора',403);
 $body=file_get_contents('php://input',false,null,0,1048577);
 if(!$body||strlen($body)>1048576)fail('Пакет должен быть меньше 1 МБ',413);
 $req=json_decode($body,true);
 if(!is_array($req)||empty($req['parks'])||!is_array($req['parks'])||count($req['parks'])>100)fail('Некорректный список парков');
 if(!is_dir($dir)&&!@mkdir($dir,0755)&&!is_dir($dir))fail('Создайте dg-data и дайте PHP право записи',503);
 $lock=@fopen($dir.'/.lock','c');
 if(!$lock||!flock($lock,LOCK_EX))fail('Нет доступа к записи в dg-data',503);
}
$catalog=is_file($file)?json_decode((string)@file_get_contents($file),true):['revision'=>0,'parks'=>[]];
if(!is_array($catalog)||!isset($catalog['revision'])||!is_array($catalog['parks']??null))fail('Повреждён каталог. Восстановите резервную копию.',503);
if($write){
 if(($req['revision']??null)!==$catalog['revision'])fail('Каталог уже обновлён. Обновите список перед публикацией.',409);
 $items=[];
 foreach($catalog['parks'] as $old)$items[$old['id']]=$old;
 foreach($req['parks'] as $p){$p=cleanPark($p);$items[$p['id']]=$p;}
 $catalog=['revision'=>$catalog['revision']+1,'parks'=>array_values($items)];
 $json=json_encode($catalog,JSON_UNESCAPED_UNICODE);
 $tmp=$dir.'/catalog-'.bin2hex(random_bytes(8)).'.tmp';
 if(!$json||@file_put_contents($tmp,$json)!==strlen($json)||!@rename($tmp,$file)){
  @unlink($tmp);fail('Не удалось записать каталог. Проверьте права dg-data.',503);
 }
 flock($lock,LOCK_UN);fclose($lock);
}
respond($catalog+['writable'=>is_writable(is_dir($dir)?$dir:__DIR__)]);
