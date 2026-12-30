-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Server version:               11.4.0-MariaDB - mariadb.org binary distribution
-- Server OS:                    Win64
-- HeidiSQL Version:             12.3.0.6589
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

-- Dumping structure for table shop_actives
CREATE TABLE IF NOT EXISTS `shop_actives` (
  `user_id` mediumint(8) unsigned NOT NULL,
  `order_id` mediumint(8) unsigned NOT NULL,
  PRIMARY KEY (`user_id`) USING BTREE,
  KEY `FK_bed_actives_bed_orders` (`order_id`),
  CONSTRAINT `FK_bed_actives_bed_orders` FOREIGN KEY (`order_id`) REFERENCES `shop_orders` (`order_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `FK_bed_actives_user_users` FOREIGN KEY (`user_id`) REFERENCES `user_users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

CREATE TABLE IF NOT EXISTS shop_items (
    entity_id SMALLINT UNSIGNED NOT NULL,
    key_id INT UNSIGNED NOT NULL,
    value_id INT UNSIGNED NOT NULL,
    source_id SMALLINT UNSIGNED NOT NULL,
    ordain INT UNSIGNED NOT NULL,
    PRIMARY KEY (key_id,value_id),
    FOREIGN KEY (source_id) REFERENCES sources_sources (source_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Dumping structure for table shop_allitemgroups
CREATE TABLE IF NOT EXISTS `shop_allitemgroups` (
  `key_id` int(10) unsigned NOT NULL,
  `group_id` smallint(5) unsigned NOT NULL,
  PRIMARY KEY (`key_id`,`group_id`) USING BTREE,
  KEY `FK_sources_items_sources_values` (`key_id`) USING BTREE,
  KEY `FK_shop_items_shop_groups` (`group_id`) USING BTREE,
  CONSTRAINT `shop_allitemgroups_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `shop_allitemgroups_ibfk_2` FOREIGN KEY (`key_id`) REFERENCES `sources_values` (`value_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC COMMENT='Для быстрого поиска. Учитываются только позиции, которые не вложенны в подгруппы.';

-- Data exporting was unselected.

-- Dumping structure for table shop_basket
CREATE TABLE IF NOT EXISTS `shop_basket` (
  `order_id` mediumint(8) unsigned NOT NULL,
  `brendart_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL COMMENT '',
  `art_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL COMMENT '',
  `quantity` smallint(5) unsigned NOT NULL,
  `dateadd` datetime DEFAULT NULL COMMENT 'Дата добавления, в том числе в замороженный заказ менеджером, позиция не обновляется из каталога если уже была',
  `dateedit` datetime DEFAULT NULL COMMENT 'Дата изменений, в том числе в замороженном заказ менеджером, позиция не обновляется с каталога',
  `modification` text DEFAULT NULL,
  `json` mediumtext DEFAULT NULL COMMENT 'freeze json позиции с собранным kits. Не может быть пустой объект - если позиции на момент фриза в каталоге нет, то и в корзине позиция не покажется, так как будет удалена по событию из showcase',
  `json_hash` char(8) CHARACTER SET latin1 COLLATE latin1_bin DEFAULT NULL COMMENT 'хэш данных позиции - было ли изменение в описании замороженной позиции используется до распаковки json и сравнения его с позицией в каталоге',
  `json_cost` int(10) unsigned DEFAULT NULL COMMENT 'Только для аналитики, в аналитике json не разворачивается. Данные о позиции берутся из каталога. Но цена должна быть та что в моменте продажи.',
  PRIMARY KEY (`order_id`,`brendart_nick`, `art_nick`) USING BTREE,
  CONSTRAINT `FK_bed_basket_bed_orders` FOREIGN KEY (`order_id`) REFERENCES `shop_orders` (`order_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_brands
CREATE TABLE IF NOT EXISTS `shop_brands` (
  `brand_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `comment` text NOT NULL DEFAULT '',
  PRIMARY KEY (`brand_nick`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data exporting was unselected.

-- Dumping structure for table shop_cards
CREATE TABLE IF NOT EXISTS `shop_cards` (
  `group_id` smallint(6) unsigned NOT NULL,
  `prop_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `ordain` smallint(5) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`group_id`,`prop_nick`) USING BTREE,
  CONSTRAINT `FK_bed_cards_bed_groups` FOREIGN KEY (`group_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_filters
CREATE TABLE IF NOT EXISTS `shop_filters` (
  `group_id` smallint(6) unsigned NOT NULL,
  `prop_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `ordain` smallint(5) unsigned NOT NULL DEFAULT 0,
  `self_filters` bit(1) NOT NULL DEFAULT b'0',
  PRIMARY KEY (`group_id`,`prop_nick`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_groups
CREATE TABLE IF NOT EXISTS `shop_groups` (
  `group_id` smallint(5) unsigned NOT NULL AUTO_INCREMENT,
  `parent_id` smallint(5) unsigned DEFAULT NULL,
  `group_title` varchar(127) NOT NULL DEFAULT '',
  `group_name` varchar(127) NOT NULL,
  `group_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `ordain` mediumint(8) unsigned NOT NULL DEFAULT 0,
  `self_filters` bit(1) NOT NULL DEFAULT b'0' COMMENT '1 - свои настройки',
  `self_cards` bit(1) NOT NULL DEFAULT b'0' COMMENT '1 - свои настройки',
  `description` text NOT NULL DEFAULT '',
  `image_src` text NOT NULL DEFAULT '',
  `blockquote` text NOT NULL DEFAULT '',
  PRIMARY KEY (`group_id`) USING BTREE,
  KEY `FK_bed_groups_bed_groups` (`parent_id`),
  CONSTRAINT `FK_bed_groups_bed_groups` FOREIGN KEY (`parent_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data exporting was unselected.

-- Dumping structure for table shop_itemgroups
CREATE TABLE IF NOT EXISTS `shop_itemgroups` (
  `group_id` smallint(5) unsigned NOT NULL,
  `key_id` int(10) unsigned NOT NULL,
  PRIMARY KEY (`key_id`,`group_id`) USING BTREE,
  KEY `FK_sources_items_sources_values` (`key_id`) USING BTREE,
  KEY `FK_shop_items_shop_groups` (`group_id`),
  CONSTRAINT `FK_shop_items_shop_groups` FOREIGN KEY (`group_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `FK_shop_items_sources_values` FOREIGN KEY (`key_id`) REFERENCES `sources_values` (`value_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC COMMENT='Для быстрого поиска. Учитываются только позиции, которые не вложенны в подгруппы.';

-- Data exporting was unselected.

-- Dumping structure for table shop_orders
CREATE TABLE IF NOT EXISTS `shop_orders` (
  `order_id` mediumint(8) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` mediumint(8) unsigned DEFAULT NULL COMMENT 'Пользователь может быть удалён. Заказ останется. Надо сообщить что пользователь удалился. Автор кто непосредственно создал заказ, владельцы указаны в cart_userorders',
  `order_nick` varchar(63) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL COMMENT 'Номер из даты с проверкой уникальности',
  `commentuser` text NOT NULL DEFAULT '',
  `commentmanager` text NOT NULL DEFAULT '',
  `email` tinytext NOT NULL DEFAULT '' COMMENT '1. У текущего user_id нет - будет добавлен. 2. У текущего другой, если свободен, то будет добавлен текущему пользователю 3. Для менеджера. Создаётся новый пользователь или заявка привяжется к существующему пользователю. Если телефон у одного, почта у другова заявка привяжется к обоим.',
  `phone` tinytext NOT NULL DEFAULT '' COMMENT '1. У текущего user_id нет - будет добавлен. 2. У текущего другой, если свободен, то будет добавлен текущему пользователю 3. Для менеджера. Создаётся новый пользователь или заявка привяжется к существующему пользователю. Если телефон у одного, почта у другова заявка привяжется к обоим.',
  `name` tinytext NOT NULL DEFAULT '',
  `date` datetime DEFAULT NULL COMMENT 'Дата указанная пользователем',
  `callback` enum('yes','no') DEFAULT NULL COMMENT 'Перезвонить или нет',
  `status` enum('wait','pay','paid','check','complete','cancel') NOT NULL DEFAULT 'wait' COMMENT 'Доступные статусы',
  `lang` enum('ru','en') DEFAULT NULL COMMENT 'Определёный язык интерфейса посетителя',
  `paid` int(1) unsigned DEFAULT NULL COMMENT 'Метка была ли онлайн оплата',
  `pay` enum('self','card','corp','perevod') DEFAULT NULL,
  `paydata` text DEFAULT NULL COMMENT 'Данные оплаты',
  `city_id` mediumint(9) DEFAULT NULL COMMENT 'Город определённый или изменённый, для сортировки заявок и расчёта стоимости доставки. Может отличаться от выбранного города в заказе',
  `freeze` bit(1) DEFAULT NULL COMMENT 'Метка заморожены ли позиции',
  `partnerjson` text DEFAULT NULL COMMENT 'Данные купона из option.json на момент фриза, если потребуется разбирать откуда такая цена',
  `transport` enum('city','self','cdek_pvz','any','cdek_courier','pochta_simple','pochta_1','pochta_courier') DEFAULT NULL COMMENT 'Выбор пользователя',
  `pvz` text DEFAULT NULL COMMENT 'Адрес в городе',
  `address` text DEFAULT NULL COMMENT 'Адрес в городе',
  `tk` tinytext DEFAULT NULL COMMENT 'Рекомендуемая ТК',
  `zip` text DEFAULT NULL COMMENT 'Индекс',
  `referrer_host` varchar(127) NOT NULL DEFAULT '',
  `source` varchar(127) NOT NULL DEFAULT '',
  `content` varchar(127) NOT NULL DEFAULT '',
  `campaign` varchar(127) NOT NULL DEFAULT '',
  `medium` varchar(127) NOT NULL DEFAULT '',
  `term` varchar(127) NOT NULL DEFAULT '',
  `referrer_host_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT '',
  `source_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT '',
  `content_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT '',
  `campaign_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT '',
  `medium_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT '',
  `term_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT '',
  `count` smallint(5) unsigned NOT NULL DEFAULT 0 COMMENT 'Кэш количества позиций(строчек) в корзине. Для сводной таблицы МЕНЕДЖЕРА',
  `sum` int(10) unsigned NOT NULL DEFAULT 0 COMMENT 'Кэш суммы заказа без стоимости доставки. Для сводной таблицы МЕНЕДЖЕРА',
  `weight` mediumint(8) unsigned NOT NULL DEFAULT 0 COMMENT 'Кэш - расчётный вес',
  `datecreate` datetime DEFAULT NULL COMMENT 'Дата создания заказа, в момент добавления первой позиции',
  `datefreeze` datetime DEFAULT NULL COMMENT 'Дата последней заморозки заказа, если такая была',
  `datecancel` datetime DEFAULT NULL COMMENT 'Дата отмены',
  `datewait` datetime DEFAULT NULL COMMENT 'Дата изменения статуса ожидание, активные заказы в этом статусе',
  `datepay` datetime DEFAULT NULL COMMENT 'Дата изменения статуса ожидает оплаты',
  `datepaid` datetime DEFAULT NULL COMMENT 'Дата подтверждения оплаты',
  `datecheck` datetime DEFAULT NULL COMMENT 'Дата изменения статуса отправлен на проверку',
  `datecomplete` datetime DEFAULT NULL COMMENT 'Дата изменения статуса выполнен',
  `dateemail` datetime DEFAULT NULL COMMENT 'Дата email пользователю',
  `dateedit` datetime DEFAULT NULL COMMENT 'Дата редактирования',
  PRIMARY KEY (`order_id`) USING BTREE,
  KEY `FK_bed_orders_user_users` (`user_id`),
  CONSTRAINT `FK_bed_orders_user_users` FOREIGN KEY (`user_id`) REFERENCES `user_users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_props
CREATE TABLE IF NOT EXISTS `shop_props` (
  `prop_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `card_tpl` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT 'default' COMMENT 'Считываем из html.js файла возможные значения',
  `filter_tpl` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL DEFAULT 'default' COMMENT 'Считываем из html.js файла возможные значения',
  `singlechoice` bit(1) NOT NULL DEFAULT b'0',
  PRIMARY KEY (`prop_nick`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data exporting was unselected.

-- Dumping structure for procedure kvant63.ru.node.shop_recalcStat
DELIMITER //
CREATE PROCEDURE `shop_recalcStat`()
BEGIN

DECLARE brendart_prop_id INT;
DECLARE brendmodel_prop_id INT;
DECLARE brend_prop_id INT;
DECLARE cena_prop_id INT;
DECLARE name_prop_id INT;
DECLARE img_prop_id INT;
DECLARE descr_prop_id INT;

DECLARE nowYear INT;
DECLARE nowMonth INT;

DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_detail;
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_possource_all;
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_possource;
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_posfilter;
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_pg;
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_pos;
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_filters;
	DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_upgroups;
	RESIGNAL;
END;

IF NOT @@in_transaction THEN
	SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'shop_recalcStat: transaction required';
END IF;

SET nowYear = YEAR(NOW());
SET nowMonth = MONTH(NOW());

SELECT prop_id INTO brendart_prop_id FROM sources_wprops WHERE prop_nick = "brendart";
SELECT prop_id INTO brendmodel_prop_id FROM sources_wprops WHERE prop_nick = "brendmodel";
SELECT prop_id INTO brend_prop_id FROM sources_wprops WHERE prop_nick = "brend";
SELECT prop_id INTO cena_prop_id FROM sources_wprops WHERE prop_nick = "cena";
SELECT prop_id INTO name_prop_id FROM sources_wprops WHERE prop_nick = "naimenovanie";
SELECT prop_id INTO img_prop_id FROM sources_wprops WHERE prop_nick = "images";
SELECT prop_id INTO descr_prop_id FROM sources_wprops WHERE prop_nick = "opisanie";

IF brendart_prop_id IS NULL THEN
	SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'shop_recalcStat: brendart not found';
END IF;

CREATE TEMPORARY TABLE shop_stat_temp_upgroups AS
WITH RECURSIVE upgroups AS (
	SELECT group_id, group_id AS up_group_id, self_filters AS up_self_filters,
		parent_id AS up_parent_id, 0 AS up_distance
	FROM shop_groups
	UNION ALL
	SELECT h.group_id, g.group_id, g.self_filters, g.parent_id, h.up_distance + 1
	FROM upgroups h JOIN shop_groups g ON g.group_id = h.up_parent_id
) SELECT * FROM upgroups;

-- Сначала выбираем ближайший собственный набор, даже если он пуст.
CREATE TEMPORARY TABLE shop_stat_temp_filters
(INDEX group_prop (group_id, up_filter_prop_id)) AS
SELECT h.group_id, p.prop_id AS up_filter_prop_id
FROM (
	SELECT group_id, up_group_id, ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY up_distance) AS rn
	FROM shop_stat_temp_upgroups
	WHERE up_self_filters = 1
) h
JOIN shop_filters f ON h.rn = 1 AND f.group_id = h.up_group_id
JOIN sources_wprops p ON p.prop_nick = f.prop_nick;

-- Позиция и её основные признаки. Бренд у позиции один.
CREATE TEMPORARY TABLE shop_stat_temp_pos
(INDEX pos_key (key_id, entity_id)) AS
SELECT
	k.key_id,
	k.entity_id,
	pb.value_id AS brand_id,
	IF(ce.key_id IS NULL, 0, ce.source_id) AS cena_source_id,
	so.date_content,
	IF(na.key_id IS NULL, 0, 1) AS isname,
	IF(brc.key_id IS NULL, 0, 1) AS isbrand,
	IF(im.key_id IS NULL, 0, 1) AS isimg,
	IF(de.key_id IS NULL, 0, 1) AS isdescr
FROM (
	SELECT DISTINCT key_id, entity_id
	FROM sources_wcells
	WHERE entity_id = brendart_prop_id
) k
LEFT JOIN (
	SELECT entity_id, key_id, MIN(value_id) AS value_id
	FROM sources_wvalues
	WHERE entity_id = brendart_prop_id AND prop_id = brend_prop_id
	GROUP BY entity_id, key_id
) pb ON pb.entity_id = k.entity_id AND pb.key_id = k.key_id
LEFT JOIN sources_wcells ce ON ce.entity_id = k.entity_id AND ce.key_id = k.key_id AND ce.prop_id = cena_prop_id
LEFT JOIN sources_sources so ON so.source_id = ce.source_id
LEFT JOIN sources_wcells na ON na.entity_id = k.entity_id AND na.key_id = k.key_id AND na.prop_id = name_prop_id
LEFT JOIN sources_wcells brc ON brc.entity_id = k.entity_id AND brc.key_id = k.key_id AND brc.prop_id = brend_prop_id
LEFT JOIN sources_wcells im ON im.entity_id = k.entity_id AND im.key_id = k.key_id AND im.prop_id = img_prop_id
LEFT JOIN sources_wcells de ON de.entity_id = k.entity_id AND de.key_id = k.key_id AND de.prop_id = descr_prop_id;

CREATE TEMPORARY TABLE shop_stat_temp_possource
(INDEX key_source (key_id, source_id)) AS
SELECT DISTINCT key_id, source_id, entity_id
FROM sources_wcells
WHERE entity_id = brendart_prop_id;

CREATE TEMPORARY TABLE shop_stat_temp_possource_all
(INDEX key_source (key_id, source_id)) AS
SELECT key_id, source_id, entity_id
FROM shop_stat_temp_possource;

-- Одна проверка фильтров на пару позиция-группа. Пустой набор фильтров выполнен.
CREATE TEMPORARY TABLE shop_stat_temp_pg
(INDEX pos_key (key_id)) AS
SELECT p.key_id, p.entity_id, ig.group_id,
	COUNT(f.up_filter_prop_id) = COUNT(wc.prop_id) AS filters_ok
FROM shop_stat_temp_pos p
JOIN shop_allitemgroups ig ON ig.key_id = p.key_id
LEFT JOIN shop_stat_temp_filters f ON f.group_id = ig.group_id
LEFT JOIN sources_wcells wc ON wc.entity_id = p.entity_id AND wc.key_id = p.key_id AND wc.prop_id = f.up_filter_prop_id
GROUP BY p.key_id, p.entity_id, ig.group_id;

-- Объединение фильтров всех групп позиции для строк без группы.
CREATE TEMPORARY TABLE shop_stat_temp_posfilter
(INDEX key_prop (key_id, up_filter_prop_id)) AS
SELECT DISTINCT pg.key_id, f.up_filter_prop_id
FROM shop_stat_temp_pg pg
JOIN shop_stat_temp_filters f ON f.group_id = pg.group_id;

-- Общая детализация без размножения по фильтрам. Не входящая в группы
-- позиция остаётся одной строкой с group_id = NULL и проходит проверку фильтров.
CREATE TEMPORARY TABLE shop_stat_temp_detail AS
SELECT
	p.key_id,
	pg.group_id,
	m.value_id AS model_id,
	p.brand_id,
	COALESCE(pg.filters_ok, 1) AS filters_ok_group,
	COALESCE(MIN(pg.filters_ok) OVER (PARTITION BY p.key_id), 1) AS filters_ok_all,
	p.cena_source_id,
	p.date_content,
	p.isname,
	p.isbrand,
	p.isimg,
	p.isdescr
FROM shop_stat_temp_pos p
LEFT JOIN shop_stat_temp_pg pg ON pg.key_id = p.key_id
LEFT JOIN sources_wvalues m ON m.entity_id = p.entity_id AND m.key_id = p.key_id AND m.prop_id = brendmodel_prop_id;

DELETE FROM shop_stat WHERE year = nowYear AND month = nowMonth;
INSERT INTO shop_stat (
	year, month, groupcount, poscount, modcount,
	filtercount, brandcount, withfilters, withcost, withbrands, withimg, withdescr,
	withname, withall, sourcecount, date_cost, basketcount, ordercount
)
SELECT
	nowYear,
	nowMonth,
	COUNT(DISTINCT d.group_id),
	COUNT(DISTINCT d.key_id),
	COUNT(DISTINCT d.model_id),
	(SELECT COUNT(DISTINCT up_filter_prop_id) FROM shop_stat_temp_posfilter),
	COUNT(DISTINCT d.brand_id),
	COUNT(DISTINCT CASE WHEN d.filters_ok_all THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.cena_source_id THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isbrand THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isimg THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isdescr THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isname THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.filters_ok_all AND d.cena_source_id
		AND d.isbrand AND d.isimg AND d.isdescr AND d.isname THEN d.key_id END),
	(SELECT COUNT(DISTINCT source_id) FROM shop_stat_temp_possource_all),
	MIN(d.date_content), 0, 0
FROM shop_stat_temp_detail d;

DELETE FROM shop_stat_groups WHERE year = nowYear AND month = nowMonth;
INSERT INTO shop_stat_groups (
	year, month, group_id, groupcount, poscount, modcount,
	filtercount, brandcount, withfilters, withcost, withbrands, withimg, withdescr,
	withname, withall, sourcecount, date_cost, basketcount, ordercount
)
SELECT
	nowYear,
	nowMonth,
	d.group_id,
	0,
	COUNT(DISTINCT d.key_id),
	COUNT(DISTINCT d.model_id),
	COALESCE(gf.n, 0),
	COUNT(DISTINCT d.brand_id),
	COUNT(DISTINCT CASE WHEN d.filters_ok_group THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.cena_source_id THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isbrand THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isimg THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isdescr THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isname THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.filters_ok_group AND d.cena_source_id
		AND d.isbrand AND d.isimg AND d.isdescr AND d.isname THEN d.key_id END),
	COALESCE(gs.n, 0),
	MIN(d.date_content), 0, 0
FROM shop_stat_temp_detail d
LEFT JOIN (
	SELECT group_id, COUNT(*) AS n
	FROM shop_stat_temp_filters
	GROUP BY group_id
) gf ON gf.group_id = d.group_id
LEFT JOIN (
	SELECT pg.group_id, COUNT(DISTINCT ps.source_id) AS n
	FROM shop_stat_temp_pg pg
	JOIN shop_stat_temp_possource_all ps ON ps.key_id = pg.key_id AND ps.entity_id = pg.entity_id
	GROUP BY pg.group_id
) gs ON gs.group_id = d.group_id
WHERE d.group_id IS NOT NULL
GROUP BY d.group_id;

-- Единый groupcount: непустые группы среза, включая саму группу.
UPDATE shop_stat_groups t
JOIN (
	SELECT h.up_group_id AS group_id, COUNT(*) AS n
	FROM shop_stat_groups r
	JOIN shop_stat_temp_upgroups h ON h.group_id = r.group_id
	WHERE r.year = nowYear AND r.month = nowMonth
	GROUP BY h.up_group_id
) x ON x.group_id = t.group_id
SET t.groupcount = x.n
WHERE t.year = nowYear AND t.month = nowMonth;

DELETE FROM shop_stat_brands WHERE year = nowYear AND month = nowMonth;
INSERT INTO shop_stat_brands (
	year, month, brand_nick, groupcount, poscount, modcount,
	filtercount, brandcount, withfilters, withcost, withbrands, withimg, withdescr,
	withname, withall, sourcecount, date_cost, basketcount, ordercount
)
SELECT
	nowYear,
	nowMonth,
	va.value_nick,
	COUNT(DISTINCT d.group_id),
	COUNT(DISTINCT d.key_id),
	COUNT(DISTINCT d.model_id),
	COALESCE(bf.n, 0),
	1,
	COUNT(DISTINCT CASE WHEN d.filters_ok_all THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.cena_source_id THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isbrand THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isimg THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isdescr THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isname THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.filters_ok_all AND d.cena_source_id
		AND d.isbrand AND d.isimg AND d.isdescr AND d.isname THEN d.key_id END),
	0,
	MIN(d.date_content), 0, 0
FROM shop_stat_temp_detail d
JOIN sources_values va ON va.value_id = d.brand_id
LEFT JOIN (
	SELECT p.brand_id, COUNT(DISTINCT pf.up_filter_prop_id) AS n
	FROM shop_stat_temp_pos p
	JOIN shop_stat_temp_posfilter pf ON pf.key_id = p.key_id
	WHERE p.brand_id IS NOT NULL
	GROUP BY p.brand_id
) bf ON bf.brand_id = d.brand_id
GROUP BY d.brand_id;

UPDATE (
	SELECT va.value_nick AS brand_nick, COUNT(DISTINCT ps.source_id) AS n
	FROM shop_stat_temp_pos p
	JOIN sources_values va ON va.value_id = p.brand_id
	JOIN shop_stat_temp_possource_all ps ON ps.key_id = p.key_id AND ps.entity_id = p.entity_id
	GROUP BY va.value_nick
) x STRAIGHT_JOIN shop_stat_brands t USING (brand_nick)
SET t.sourcecount = x.n
WHERE t.year = nowYear AND t.month = nowMonth;

DELETE FROM shop_stat_sources WHERE year = nowYear AND month = nowMonth;
INSERT INTO shop_stat_sources (
	year, month, source_id, groupcount, poscount, modcount,
	filtercount, brandcount, withfilters, withcost, withbrands, withimg, withdescr,
	withname, withall, sourcecount, date_cost, basketcount, ordercount
)
SELECT
	nowYear,
	nowMonth,
	s.source_id,
	COUNT(DISTINCT d.group_id),
	COUNT(DISTINCT d.key_id),
	COUNT(DISTINCT d.model_id),
	COALESCE(sf.n, 0),
	COUNT(DISTINCT d.brand_id),
	COUNT(DISTINCT CASE WHEN d.filters_ok_all THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.cena_source_id THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isbrand THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isimg THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isdescr THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isname THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.filters_ok_all AND d.cena_source_id
		AND d.isbrand AND d.isimg AND d.isdescr AND d.isname THEN d.key_id END),
	0,
	MIN(d.date_content), 0, 0
FROM shop_stat_temp_detail d
JOIN shop_stat_temp_possource s ON s.key_id = d.key_id
LEFT JOIN (
	SELECT ps.source_id, COUNT(DISTINCT pf.up_filter_prop_id) AS n
	FROM shop_stat_temp_possource_all ps
	JOIN shop_stat_temp_posfilter pf ON pf.key_id = ps.key_id
	GROUP BY ps.source_id
) sf ON sf.source_id = s.source_id
GROUP BY s.source_id;

UPDATE (
	SELECT s.source_id, COUNT(DISTINCT a.source_id) AS n
	FROM shop_stat_temp_possource s
	JOIN shop_stat_temp_possource_all a ON a.entity_id = s.entity_id AND a.key_id = s.key_id
	GROUP BY s.source_id
) x STRAIGHT_JOIN shop_stat_sources t USING (source_id)
SET t.sourcecount = x.n
WHERE t.year = nowYear AND t.month = nowMonth;

DELETE FROM shop_stat_groups_sources WHERE year = nowYear AND month = nowMonth;
INSERT INTO shop_stat_groups_sources (
	year, month, group_id, source_id, groupcount, poscount, modcount,
	filtercount, brandcount, withfilters, withcost, withbrands, withimg, withdescr,
	withname, withall, sourcecount, date_cost, basketcount, ordercount
)
SELECT
	nowYear,
	nowMonth,
	d.group_id,
	s.source_id,
	0,
	COUNT(DISTINCT d.key_id),
	COUNT(DISTINCT d.model_id),
	COALESCE(gf.n, 0),
	COUNT(DISTINCT d.brand_id),
	COUNT(DISTINCT CASE WHEN d.filters_ok_group THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.cena_source_id THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isbrand THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isimg THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isdescr THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isname THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.filters_ok_group AND d.cena_source_id
		AND d.isbrand AND d.isimg AND d.isdescr AND d.isname THEN d.key_id END),
	0,
	MIN(d.date_content), 0, 0
FROM shop_stat_temp_detail d
JOIN shop_stat_temp_possource s ON s.key_id = d.key_id
LEFT JOIN (
	SELECT group_id, COUNT(*) AS n
	FROM shop_stat_temp_filters
	GROUP BY group_id
) gf ON gf.group_id = d.group_id
WHERE d.group_id IS NOT NULL
GROUP BY d.group_id, s.source_id;

UPDATE (
	SELECT pg.group_id, s.source_id, COUNT(DISTINCT a.source_id) AS n
	FROM shop_stat_temp_pg pg
	JOIN shop_stat_temp_possource s ON s.key_id = pg.key_id
	JOIN shop_stat_temp_possource_all a ON a.entity_id = pg.entity_id AND a.key_id = pg.key_id
	GROUP BY pg.group_id, s.source_id
) x STRAIGHT_JOIN shop_stat_groups_sources t USING (group_id, source_id)
SET t.sourcecount = x.n
WHERE t.year = nowYear AND t.month = nowMonth;

UPDATE shop_stat_groups_sources t
JOIN (
	SELECT h.up_group_id AS group_id, r.source_id, COUNT(*) AS n
	FROM shop_stat_groups_sources r
	JOIN shop_stat_temp_upgroups h ON h.group_id = r.group_id
	WHERE r.year = nowYear AND r.month = nowMonth
	GROUP BY h.up_group_id, r.source_id
) x ON x.group_id = t.group_id AND x.source_id = t.source_id
SET t.groupcount = x.n
WHERE t.year = nowYear AND t.month = nowMonth;

DELETE FROM shop_stat_groups_brands WHERE year = nowYear AND month = nowMonth;
INSERT INTO shop_stat_groups_brands (
	year, month, group_id, brand_nick, groupcount, poscount, modcount,
	filtercount, brandcount, withfilters, withcost, withbrands, withimg, withdescr,
	withname, withall, sourcecount, date_cost, basketcount, ordercount
)
SELECT
	nowYear,
	nowMonth,
	d.group_id,
	va.value_nick,
	0,
	COUNT(DISTINCT d.key_id),
	COUNT(DISTINCT d.model_id),
	COALESCE(gf.n, 0),
	1,
	COUNT(DISTINCT CASE WHEN d.filters_ok_group THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.cena_source_id THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isbrand THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isimg THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isdescr THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.isname THEN d.key_id END),
	COUNT(DISTINCT CASE WHEN d.filters_ok_group AND d.cena_source_id
		AND d.isbrand AND d.isimg AND d.isdescr AND d.isname THEN d.key_id END),
	0,
	MIN(d.date_content), 0, 0
FROM shop_stat_temp_detail d
JOIN sources_values va ON va.value_id = d.brand_id
LEFT JOIN (
	SELECT group_id, COUNT(*) AS n
	FROM shop_stat_temp_filters
	GROUP BY group_id
) gf ON gf.group_id = d.group_id
WHERE d.group_id IS NOT NULL
GROUP BY d.group_id, d.brand_id;

UPDATE (
	SELECT pg.group_id, va.value_nick AS brand_nick, COUNT(DISTINCT ps.source_id) AS n
	FROM shop_stat_temp_pg pg
	JOIN shop_stat_temp_pos p ON p.key_id = pg.key_id
	JOIN sources_values va ON va.value_id = p.brand_id
	JOIN shop_stat_temp_possource_all ps ON ps.key_id = pg.key_id AND ps.entity_id = pg.entity_id
	GROUP BY pg.group_id, va.value_nick
) x STRAIGHT_JOIN shop_stat_groups_brands t USING (group_id, brand_nick)
SET t.sourcecount = x.n
WHERE t.year = nowYear AND t.month = nowMonth;

UPDATE shop_stat_groups_brands t
JOIN (
	SELECT h.up_group_id AS group_id, r.brand_nick, COUNT(*) AS n
	FROM shop_stat_groups_brands r
	JOIN shop_stat_temp_upgroups h ON h.group_id = r.group_id
	WHERE r.year = nowYear AND r.month = nowMonth
	GROUP BY h.up_group_id, r.brand_nick
) x ON x.group_id = t.group_id AND x.brand_nick = t.brand_nick
SET t.groupcount = x.n
WHERE t.year = nowYear AND t.month = nowMonth;

DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_detail;
DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_possource_all;
DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_possource;
DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_posfilter;
DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_pg;
DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_pos;
DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_filters;
DROP TEMPORARY TABLE IF EXISTS shop_stat_temp_upgroups;
END//
DELIMITER ;

-- Dumping structure for table shop_sampleprops
CREATE TABLE IF NOT EXISTS `shop_sampleprops` (
  `sample_id` smallint(5) unsigned NOT NULL,
  `prop_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `date_create` datetime NOT NULL DEFAULT current_timestamp() COMMENT 'Для сортировки',
  `spec` enum('empty','any','exactly') NOT NULL DEFAULT 'exactly',
  PRIMARY KEY (`sample_id`,`prop_nick`) USING BTREE,
  CONSTRAINT `FK_bed_sampleprops_bed_samples` FOREIGN KEY (`sample_id`) REFERENCES `shop_samples` (`sample_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data exporting was unselected.

-- Dumping structure for table shop_samples
CREATE TABLE IF NOT EXISTS `shop_samples` (
  `sample_id` smallint(5) unsigned NOT NULL AUTO_INCREMENT,
  `group_id` smallint(5) unsigned NOT NULL,
  `date_create` datetime NOT NULL DEFAULT current_timestamp() COMMENT 'Для сортировки',
  PRIMARY KEY (`sample_id`,`group_id`) USING BTREE,
  KEY `FK_bed_gsamples_bed_groups` (`group_id`),
  CONSTRAINT `FK_bed_gsamples_bed_groups` FOREIGN KEY (`group_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_samplevalues
CREATE TABLE IF NOT EXISTS `shop_samplevalues` (
  `sample_id` smallint(5) unsigned NOT NULL,
  `prop_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `value_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `date_create` datetime NOT NULL DEFAULT current_timestamp() COMMENT 'Для сортировки',
  `number` int(10) unsigned DEFAULT NULL,
  PRIMARY KEY (`sample_id`,`prop_nick`,`value_nick`) USING BTREE,
  CONSTRAINT `FK_bed_samplepropvalues_bed_samples` FOREIGN KEY (`sample_id`) REFERENCES `shop_samples` (`sample_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `FK_bed_samplevalues_bed_sampleprops` FOREIGN KEY (`sample_id`, `prop_nick`) REFERENCES `shop_sampleprops` (`sample_id`, `prop_nick`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data exporting was unselected.

-- Dumping structure for table shop_stat
CREATE TABLE IF NOT EXISTS `shop_stat` (
  `year` smallint(5) unsigned NOT NULL,
  `month` enum('1','2','3','4','5','6','7','8','9','10','11','12') CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `poscount` mediumint(8) unsigned NOT NULL COMMENT 'Позиций всего',
  `modcount` mediumint(8) unsigned NOT NULL COMMENT 'Моделей всего',
  `groupcount` smallint(5) unsigned NOT NULL COMMENT 'Непустых групп среза',
  `brandcount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, брендов',
  `filtercount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, свойств в фильтрах',
  `sourcecount` smallint(5) unsigned NOT NULL COMMENT 'Источников позиций этого разреза',
  `basketcount` mediumint(8) unsigned NOT NULL COMMENT 'Всего заказов с товарами этого сегмента',
  `ordercount` mediumint(8) unsigned NOT NULL COMMENT 'Заказов отправленных на проверку с товарами этого сегмента',
  `date_cost` datetime DEFAULT NULL COMMENT 'Актуальность',
  `withfilters` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть все фильтры для всех групп в которые эти позиции попадают',
  `withbrands` mediumint(8) unsigned NOT NULL,
  `withcost` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть цена',
  `withimg` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть картинка',
  `withdescr` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть описание',
  `withname` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть наименование',
  `withall` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть всё',
  `date_restat` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`year`,`month`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_stat_brands
CREATE TABLE IF NOT EXISTS `shop_stat_brands` (
  `year` smallint(5) unsigned NOT NULL,
  `month` enum('1','2','3','4','5','6','7','8','9','10','11','12') CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `brand_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `poscount` mediumint(8) unsigned NOT NULL COMMENT 'Позиций всего',
  `modcount` mediumint(8) unsigned NOT NULL COMMENT 'Моделей всего',
  `groupcount` smallint(5) unsigned NOT NULL COMMENT 'Групп',
  `brandcount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, брендов',
  `filtercount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, свойств в фильтрах',
  `sourcecount` smallint(5) unsigned NOT NULL,
  `basketcount` mediumint(8) unsigned NOT NULL COMMENT 'Всего заказов с товарами этого сегмента',
  `ordercount` mediumint(8) unsigned NOT NULL COMMENT 'Заказов отправленных на проверку с товарами этого сегмента',
  `date_cost` datetime DEFAULT NULL COMMENT 'Актуальность',
  `withfilters` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть все фильтры для всех групп в которые эти позиции попадают',
  `withbrands` mediumint(8) unsigned NOT NULL,
  `withcost` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть цена',
  `withimg` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть картинка',
  `withdescr` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть описание',
  `withname` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть наименование',
  `withall` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть всё',
  PRIMARY KEY (`year`,`month`,`brand_nick`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_stat_groups
CREATE TABLE IF NOT EXISTS `shop_stat_groups` (
  `year` smallint(5) unsigned NOT NULL,
  `month` enum('1','2','3','4','5','6','7','8','9','10','11','12') CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `group_id` smallint(5) unsigned NOT NULL,
  `poscount` mediumint(8) unsigned NOT NULL COMMENT 'Позиций всего',
  `modcount` mediumint(8) unsigned NOT NULL COMMENT 'Моделей всего',
  `groupcount` smallint(5) unsigned NOT NULL COMMENT 'Непустых групп среза',
  `brandcount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, брендов',
  `filtercount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, свойств в фильтрах',
  `sourcecount` smallint(5) unsigned NOT NULL,
  `basketcount` mediumint(8) unsigned NOT NULL COMMENT 'Всего заказов с товарами этого сегмента',
  `ordercount` mediumint(8) unsigned NOT NULL COMMENT 'Заказов отправленных на проверку с товарами этого сегмента',
  `date_cost` datetime DEFAULT NULL COMMENT 'Актуальность',
  `withfilters` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть все фильтры для всех групп в которые эти позиции попадают',
  `withbrands` mediumint(8) unsigned NOT NULL,
  `withcost` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть цена',
  `withimg` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть картинка',
  `withdescr` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть описание',
  `withname` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть наименование',
  `withall` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть всё',
  PRIMARY KEY (`year`,`month`,`group_id`) USING BTREE,
  KEY `FK_shop_stat_shop_groups` (`group_id`) USING BTREE,
  CONSTRAINT `shop_stat_groups_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_stat_groups_brands
CREATE TABLE IF NOT EXISTS `shop_stat_groups_brands` (
  `year` smallint(5) unsigned NOT NULL,
  `month` enum('1','2','3','4','5','6','7','8','9','10','11','12') CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `group_id` smallint(5) unsigned NOT NULL,
  `brand_nick` varchar(127) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `poscount` mediumint(8) unsigned NOT NULL COMMENT 'Позиций всего',
  `modcount` mediumint(8) unsigned NOT NULL COMMENT 'Моделей всего',
  `groupcount` smallint(5) unsigned NOT NULL COMMENT 'Непустых групп среза',
  `brandcount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, брендов',
  `filtercount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, свойств в фильтрах',
  `sourcecount` smallint(5) unsigned NOT NULL,
  `basketcount` mediumint(8) unsigned NOT NULL COMMENT 'Всего заказов с товарами этого сегмента',
  `ordercount` mediumint(8) unsigned NOT NULL COMMENT 'Заказов отправленных на проверку с товарами этого сегмента',
  `date_cost` datetime DEFAULT NULL COMMENT 'Актуальность',
  `withfilters` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть все фильтры для всех групп в которые эти позиции попадают',
  `withbrands` mediumint(8) unsigned NOT NULL,
  `withcost` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть цена',
  `withimg` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть картинка',
  `withdescr` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть описание',
  `withname` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть наименование',
  `withall` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть всё',
  PRIMARY KEY (`year`,`month`,`group_id`,`brand_nick`) USING BTREE,
  KEY `FK_shop_stat_shop_groups` (`group_id`) USING BTREE,
  CONSTRAINT `shop_stat_groups_brands_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_stat_groups_sources
CREATE TABLE IF NOT EXISTS `shop_stat_groups_sources` (
  `year` smallint(5) unsigned NOT NULL,
  `month` enum('1','2','3','4','5','6','7','8','9','10','11','12') CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `group_id` smallint(5) unsigned NOT NULL,
  `source_id` smallint(5) unsigned NOT NULL,
  `poscount` mediumint(8) unsigned NOT NULL COMMENT 'Позиций всего',
  `modcount` mediumint(8) unsigned NOT NULL COMMENT 'Моделей всего',
  `groupcount` smallint(5) unsigned NOT NULL COMMENT 'Непустых групп среза',
  `brandcount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, брендов',
  `filtercount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, свойств в фильтрах',
  `sourcecount` smallint(5) unsigned NOT NULL,
  `basketcount` mediumint(8) unsigned NOT NULL COMMENT 'Всего заказов с товарами этого сегмента',
  `ordercount` mediumint(8) unsigned NOT NULL COMMENT 'Заказов отправленных на проверку с товарами этого сегмента',
  `date_cost` datetime DEFAULT NULL COMMENT 'Актуальность',
  `withfilters` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть все фильтры для всех групп в которые эти позиции попадают',
  `withbrands` mediumint(8) unsigned NOT NULL,
  `withcost` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть цена',
  `withimg` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть картинка',
  `withdescr` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть описание',
  `withname` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть наименование',
  `withall` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть всё',
  PRIMARY KEY (`year`,`month`,`group_id`,`source_id`) USING BTREE,
  KEY `FK_shop_stat_shop_groups` (`group_id`) USING BTREE,
  KEY `FK_shop_stat_groups_sources_sources_sources` (`source_id`),
  CONSTRAINT `FK_shop_stat_groups_sources_sources_sources` FOREIGN KEY (`source_id`) REFERENCES `sources_sources` (`source_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `shop_stat_groups_sources_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `shop_groups` (`group_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_stat_sources
CREATE TABLE IF NOT EXISTS `shop_stat_sources` (
  `year` smallint(5) unsigned NOT NULL,
  `month` enum('1','2','3','4','5','6','7','8','9','10','11','12') CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `source_id` smallint(5) unsigned NOT NULL,
  `poscount` mediumint(8) unsigned NOT NULL COMMENT 'Позиций всего',
  `modcount` mediumint(8) unsigned NOT NULL COMMENT 'Моделей всего',
  `groupcount` smallint(5) unsigned NOT NULL COMMENT 'Непустых групп среза',
  `brandcount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, брендов',
  `filtercount` smallint(5) unsigned NOT NULL COMMENT 'В непустых группах, свойств в фильтрах',
  `sourcecount` smallint(5) unsigned NOT NULL,
  `basketcount` mediumint(8) unsigned NOT NULL COMMENT 'Всего заказов с товарами этого сегмента',
  `ordercount` mediumint(8) unsigned NOT NULL COMMENT 'Заказов отправленных на проверку с товарами этого сегмента',
  `date_cost` datetime DEFAULT NULL COMMENT 'Актуальность',
  `withfilters` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть все фильтры для всех групп в которые эти позиции попадают',
  `withbrands` mediumint(8) unsigned NOT NULL,
  `withcost` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть цена',
  `withimg` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть картинка',
  `withdescr` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть описание',
  `withname` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть наименование',
  `withall` mediumint(8) unsigned NOT NULL COMMENT 'Позиций в группах, у которых есть всё',
  PRIMARY KEY (`year`,`month`,`source_id`) USING BTREE,
  KEY `FK_shop_stat_shop_groups` (`source_id`) USING BTREE,
  CONSTRAINT `FK_shop_stat_sources_sources_sources` FOREIGN KEY (`source_id`) REFERENCES `sources_sources` (`source_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_transports
CREATE TABLE IF NOT EXISTS `shop_transports` (
  `order_id` mediumint(8) unsigned NOT NULL,
  `type` enum('city','self','cdek_pvz','any','cdek_courier','pochta_simple','pochta_1','pochta_courier') DEFAULT NULL COMMENT 'Выбор пользователя',
  `transport_cost` smallint(6) DEFAULT NULL COMMENT 'Цена',
  `min` tinyint(4) DEFAULT NULL COMMENT 'Cрок в днях',
  `max` tinyint(4) DEFAULT NULL COMMENT 'Cрок в днях',
  UNIQUE KEY `order_id` (`order_id`,`type`) USING BTREE,
  CONSTRAINT `FK_bed_transports_bed_orders` FOREIGN KEY (`order_id`) REFERENCES `shop_orders` (`order_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

-- Dumping structure for table shop_userorders
CREATE TABLE IF NOT EXISTS `shop_userorders` (
  `order_id` mediumint(8) unsigned NOT NULL,
  `user_id` mediumint(8) unsigned NOT NULL,
  PRIMARY KEY (`order_id`,`user_id`) USING BTREE,
  KEY `FK_bed_userorders_user_users` (`user_id`),
  CONSTRAINT `FK_bed_userorders_bed_orders` FOREIGN KEY (`order_id`) REFERENCES `shop_orders` (`order_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `FK_bed_userorders_user_users` FOREIGN KEY (`user_id`) REFERENCES `user_users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci ROW_FORMAT=DYNAMIC;

-- Data exporting was unselected.

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
