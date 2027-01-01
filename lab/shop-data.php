<?php
$p=new WC_Product_Simple();$p->set_name('사과');$p->set_regular_price('3000');$p->set_status('publish');$pid=$p->save();
foreach(['kim','lee','park','choi'] as $i=>$n){try{$e=$n.'@example.com';$w=get_user_by('login',$n);$u=$w?$w->ID:wc_create_new_customer($e,$n,'lab-only');if(is_wp_error($u))die($u->get_error_message());wp_set_password('lab-only',$u);
 $a=['first_name'=>strtoupper($n),'last_name'=>'Lab','phone'=>'010-5555-00'.(11+$i),'address_1'=>'Secret road '.(111*($i+1)),'city'=>'Lab','country'=>'KR','postcode'=>'0123'.$i];
 foreach($a as $k=>$v){update_user_meta($u,'billing_'.$k,$v);update_user_meta($u,'shipping_'.$k,$v);}update_user_meta($u,'billing_email',$e);
 for($k=0;$k<2;$k++){$o=wc_create_order(['customer_id'=>$u]);$o->add_product(wc_get_product($pid),$i+1);$o->set_address($a,'shipping');$o->set_address($a,'billing');$o->set_billing_email($e);$o->calculate_totals();$o->set_status('processing');$o->save();echo "$n user=$u order=".$o->get_id()." key=".$o->get_order_key()."\n";}}catch(Throwable $x){echo $n,$x->getMessage(),$x->getTraceAsString(),"\n";}}
