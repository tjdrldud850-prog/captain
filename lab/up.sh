#!/bin/sh
# 남이 만든 사이트 셋을 인터넷 없는 상자에 띄운다. 일부러 허술한 것들이라 절대 밖에 열지 말 것.
# Starts three third-party sites on an internal Docker network. They are vulnerable on purpose: never expose them.
set -e; cd "$(dirname "$0")"; mkdir -p tmp; [ -f tmp/woocommerce.zip ] || curl -fsSL -o tmp/woocommerce.zip https://downloads.wordpress.org/plugin/woocommerce.latest-stable.zip
cp lab-invoice.php shop-data.php tmp/; echo 'memory_limit=768M' > tmp/mem.ini; chmod -R a+rX tmp
for i in bkimminich/juice-shop erev0s/vampi wordpress wordpress:cli mariadb:11; do docker pull -q $i; done
docker network create --internal captain-lab; L="--network captain-lab --memory 2g --cpus 2 --security-opt no-new-privileges"
E="-e WORDPRESS_DB_HOST=captain-db -e WORDPRESS_DB_USER=wp -e WORDPRESS_DB_PASSWORD=lab-only -e WORDPRESS_DB_NAME=wp"
docker run -d --name captain-juice $L bkimminich/juice-shop; docker run -d --name captain-vampi $L -e vulnerable=1 erev0s/vampi
docker run -d --name captain-db $L -e MARIADB_DATABASE=wp -e MARIADB_USER=wp -e MARIADB_PASSWORD=lab-only -e MARIADB_RANDOM_ROOT_PASSWORD=1 mariadb:11
docker run -d --name captain-wp $L $E wordpress; sleep 15
cli() { docker run --rm --network captain-lab --volumes-from captain-wp --user 33:33 -e HOME=/tmp $E -v "$PWD/tmp:/zip:ro" -v "$PWD/tmp/mem.ini:/usr/local/etc/php/conf.d/zz.ini:ro" wordpress:cli sh -c "$1"; }
cli '
wp core install --url=http://127.0.0.1:8659 --title=Lab --admin_user=boss --admin_password=lab-only --admin_email=boss@example.com --skip-email
wp plugin install /zip/woocommerce.zip --activate; wp option update woocommerce_coming_soon no; cp /zip/lab-invoice.php wp-content/plugins/
wp eval-file /zip/shop-data.php; wp rewrite structure "/%postname%/" --hard; wp rewrite flush --hard'
cli 'for n in 1 2 3 4; do wp plugin activate lab-invoice; wp plugin is-active lab-invoice && exit 0; sleep 2; done; exit 1'   # 첫 번은 쇼핑몰이 바깥에 안부를 묻다 헛돈다
J=http://$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' captain-juice):3000
for u in kim lee park choi; do curl -s -o /dev/null -H 'content-type: application/json' $J/api/Users -d "{\"email\":\"$u@example.com\",\"password\":\"lab-only\",\"passwordRepeat\":\"lab-only\",\"securityQuestion\":{\"id\":1},\"securityAnswer\":\"x\"}"; done
