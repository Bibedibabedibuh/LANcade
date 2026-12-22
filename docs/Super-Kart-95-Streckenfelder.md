# Super Kart ’95 – Fundstellen für die Rennprüfung

Die Tabellen zeigen die vom Importer dekodierten Feldtypen einschließlich der platzierten Objekte. Die Koordinaten nennen je Typ eine Beispielzelle im ungespiegelten 128 × 128-Raster. Der Ursprung liegt links oben, X verläuft nach rechts und Y nach unten. Die Zellmitte liegt bei (8X + 4, 8Y + 4) in Kartenpixeln. Bevorzugt werden Zellen neben einem Fahrbahnbelag. Die Erreichbarkeit und Wirkung bleiben in der [Rennprüfung](Super-Kart-95-Rennpruefung.md) zu testen.

Die Kennungen sind hexadezimal. Die Zahl in Klammern gibt die Anzahl der Rasterzellen an. Ein zusammenhängendes Itemfeld kann mehrere Zellen umfassen. Neu erzeugen mit `node build/kart95-terrain.mjs "<USA.sfc>" "<Horizons.bps>"`.

## Classic

| Typ | Kurse | Beispielkurs | X, Y |
|---|---:|---|---|
| 10 Sprungfeld | 12 | Ghost Valley 1 | 5, 31 |
| 12 Kante | 2 | Choco Island 1 | 77, 8 |
| 14 Itemfeld | 24 | Mario Circuit 1 | 6, 32 |
| 16 Beschleunigung | 7 | Bowser Castle 1 | 25, 31 |
| 18 Öl | 3 | Mario Circuit 2 | 6, 43 |
| 1A Münze | 20 | Mario Circuit 1 | 45, 14 |
| 1C Bodenwelle | 2 | Choco Island 1 | 77, 9 |
| 1E Holz | 5 | Ghost Valley 1 | 117, 74 |
| 20 Leere | 4 | Ghost Valley 1 | 115, 33 |
| 22 Wasser | 7 | Donut Plains 1 | 58, 2 |
| 24 Lava | 3 | Bowser Castle 1 | 54, 57 |
| 26 Aus | 6 | Mario Circuit 1 | 93, 0 |
| 28 Leerer Rand | 1 | Rainbow Road | 13, 0 |
| 40 Straße | 9 | Mario Circuit 1 | 20, 3 |
| 42 Plankenstoß | 3 | Ghost Valley 1 | 5, 4 |
| 44 Pflaster | 3 | Bowser Castle 1 | 35, 3 |
| 46 Lehm | 4 | Donut Plains 1 | 95, 4 |
| 48 Feuchter Sand | 2 | Koopa Beach 1 | 63, 7 |
| 4A Weicher Sand | 3 | Koopa Beach 1 | 61, 10 |
| 4C Rauer Lehm | 2 | Choco Island 1 | 90, 1 |
| 4E Ebene Fläche | 9 | Ghost Valley 1 | 61, 14 |
| 50 Brücke | 2 | Donut Plains 1 | 53, 9 |
| 52 Rutschiger Boden | 10 | Donut Plains 1 | 21, 89 |
| 54 Sand | 5 | Mario Circuit 1 | 20, 2 |
| 56 Gelände | 2 | Choco Island 1 | 86, 1 |
| 58 Schnee | 2 | Vanilla Lake 1 | 83, 6 |
| 5A Gras | 6 | Donut Plains 1 | 95, 3 |
| 5C Seichtes Wasser | 3 | Koopa Beach 1 | 63, 6 |
| 5E Schlamm | 2 | Choco Island 1 | 57, 103 |
| 80 Fester Block | 19 | Mario Circuit 1 | 1, 0 |
| 82 Zerbrechlicher Block | 3 | Ghost Valley 1 | 5, 3 |
| 84 Eisblock | 3 | Vanilla Lake 1 | 107, 68 |

| Karte | Kurs | Typ (Zellen) |
|---|---|---|
| 7 | Mario Circuit 1 | 14 (48) · 1A (35) · 26 (3462) · 40 (4045) · 54 (7914) · 80 (880) |
| 19 | Donut Plains 1 | 14 (48) · 1A (46) · 22 (625) · 46 (5741) · 50 (168) · 52 (310) · 5A (8291) · 80 (1155) |
| 16 | Ghost Valley 1 | 10 (27) · 14 (56) · 1A (38) · 1E (32) · 20 (10511) · 40 (3963) · 42 (1070) · 4E (90) · 82 (597) |
| 17 | Bowser Castle 1 | 10 (51) · 14 (48) · 16 (12) · 1A (43) · 24 (9403) · 44 (5387) · 4E (248) · 80 (1192) |
| 15 | Mario Circuit 2 | 10 (28) · 14 (48) · 16 (40) · 18 (8) · 1A (42) · 26 (2771) · 40 (5452) · 52 (66) · 54 (6885) · 80 (1044) |
| 18 | Choco Island 1 | 12 (72) · 14 (60) · 1A (49) · 1C (81) · 4C (4582) · 52 (43) · 56 (10398) · 5E (163) · 80 (936) |
| 1 | Ghost Valley 2 | 10 (3) · 14 (60) · 16 (4) · 1A (40) · 1E (32) · 20 (10371) · 40 (3113) · 42 (836) · 4E (1323) · 82 (602) |
| 2 | Donut Plains 2 | 14 (48) · 1A (37) · 1E (72) · 22 (891) · 46 (5272) · 52 (295) · 5A (8504) · 80 (1265) |
| 3 | Bowser Castle 2 | 10 (35) · 14 (52) · 16 (4) · 1A (39) · 24 (9206) · 44 (5144) · 4E (522) · 80 (1382) |
| 0 | Mario Circuit 3 | 14 (48) · 16 (4) · 18 (8) · 1A (43) · 26 (2287) · 40 (5295) · 52 (54) · 54 (7295) · 80 (1350) |
| 13 | Koopa Beach 1 | 10 (9) · 14 (52) · 1A (39) · 22 (5930) · 48 (1331) · 4A (2813) · 5A (224) · 5C (5986) |
| 10 | Choco Island 2 | 10 (6) · 12 (116) · 14 (48) · 1A (38) · 1C (72) · 4C (3963) · 52 (62) · 56 (9375) · 5E (1515) · 80 (1189) |
| 12 | Vanilla Lake 1 | 14 (48) · 1A (34) · 22 (153) · 26 (3738) · 4E (4554) · 58 (6659) · 80 (1168) · 84 (30) |
| 9 | Bowser Castle 3 | 10 (113) · 14 (56) · 16 (12) · 1A (42) · 24 (8815) · 44 (5251) · 4E (737) · 80 (1358) |
| 14 | Mario Circuit 4 | 14 (40) · 18 (4) · 1A (34) · 26 (855) · 40 (6885) · 52 (82) · 54 (7160) · 80 (1324) |
| 11 | Donut Plains 3 | 14 (48) · 1A (39) · 1E (44) · 22 (3209) · 46 (3766) · 50 (408) · 52 (355) · 5A (7381) · 80 (1134) |
| 6 | Koopa Beach 2 | 10 (8) · 14 (52) · 1A (33) · 22 (4919) · 48 (862) · 4A (4463) · 5A (1553) · 5C (3877) · 80 (617) |
| 8 | Ghost Valley 3 | 10 (10) · 14 (48) · 16 (4) · 1A (36) · 1E (32) · 20 (9531) · 40 (4638) · 42 (1221) · 4E (525) · 82 (339) |
| 4 | Vanilla Lake 2 | 14 (48) · 1A (34) · 22 (4154) · 26 (1056) · 4E (5527) · 58 (4867) · 80 (624) · 84 (74) |
| 5 | Rainbow Road | 10 (21) · 14 (48) · 1A (51) · 20 (10765) · 28 (1175) · 40 (4324) |
| 22 | Battle Course 1 | 14 (140) · 46 (8518) · 52 (165) · 5A (6687) · 80 (874) |
| 23 | Battle Course 2 | 10 (1088) · 14 (140) · 4A (10944) · 5C (2488) · 80 (1724) |
| 20 | Battle Course 3 | 14 (160) · 4E (14820) · 80 (1240) · 84 (164) |
| 21 | Battle Course 4 | 14 (132) · 40 (14300) · 52 (80) · 54 (144) · 80 (1728) |

## Horizons

| Typ | Kurse | Beispielkurs | X, Y |
|---|---:|---|---|
| 10 Sprungfeld | 20 | Frigid Mine 1 | 13, 45 |
| 12 Kante | 3 | Sunrise Ridge 1 | 90, 5 |
| 14 Itemfeld | 24 | Alpine Pass 1 | 6, 21 |
| 16 Beschleunigung | 13 | Evening Isles 1 | 48, 73 |
| 18 Öl | 7 | Sparkle Oasis 1 | 109, 32 |
| 1A Münze | 20 | Alpine Pass 1 | 50, 13 |
| 1C Bodenwelle | 3 | Sunrise Ridge 1 | 90, 6 |
| 1E Holz | 4 | Frigid Mine 2 | 122, 66 |
| 20 Leere | 9 | Frigid Mine 1 | 33, 0 |
| 22 Wasser | 4 | Sparkle Oasis 1 | 26, 18 |
| 24 Lava | 4 | Jungle Ruins 1 | 36, 12 |
| 26 Aus | 11 | Jungle Ruins 1 | 86, 65 |
| 28 Leerer Rand | 4 | Frigid Mine 1 | 57, 0 |
| 40 Straße | 13 | Alpine Pass 1 | 12, 6 |
| 42 Plankenstoß | 4 | Frigid Mine 1 | 16, 1 |
| 44 Pflaster | 5 | Jungle Ruins 1 | 11, 10 |
| 46 Lehm | 11 | Sparkle Oasis 1 | 71, 2 |
| 48 Feuchter Sand | 4 | Evening Isles 1 | 25, 4 |
| 4A Weicher Sand | 7 | Sparkle Oasis 1 | 64, 4 |
| 4C Rauer Lehm | 5 | Sunrise Ridge 1 | 94, 4 |
| 4E Ebene Fläche | 9 | Frigid Mine 1 | 50, 1 |
| 50 Brücke | 6 | Sparkle Oasis 1 | 75, 29 |
| 52 Rutschiger Boden | 16 | Alpine Pass 1 | 120, 106 |
| 54 Sand | 6 | Alpine Pass 1 | 73, 21 |
| 56 Gelände | 4 | Sunrise Ridge 1 | 84, 17 |
| 58 Schnee | 5 | Frigid Mine 1 | 61, 2 |
| 5A Gras | 14 | Alpine Pass 1 | 12, 5 |
| 5C Seichtes Wasser | 5 | Evening Isles 1 | 25, 3 |
| 5E Schlamm | 5 | Sunrise Ridge 1 | 94, 3 |
| 80 Fester Block | 24 | Alpine Pass 1 | 1, 0 |
| 82 Zerbrechlicher Block | 3 | Frigid Mine 1 | 16, 0 |
| 84 Eisblock | 2 | Rice Terrace 1 | 28, 3 |

| Karte | Kurs | Typ (Zellen) |
|---|---|---|
| 7 | Alpine Pass 1 | 14 (60) · 1A (44) · 26 (3171) · 40 (5600) · 52 (22) · 54 (727) · 5A (5675) · 80 (1085) |
| 19 | Sparkle Oasis 1 | 14 (104) · 18 (4) · 1A (44) · 22 (3533) · 46 (5756) · 4A (112) · 50 (362) · 52 (230) · 54 (3190) · 5A (1708) · 80 (1341) |
| 16 | Frigid Mine 1 | 10 (39) · 14 (104) · 18 (4) · 1A (52) · 20 (4770) · 26 (874) · 28 (39) · 40 (1396) · 42 (609) · 46 (16) · 4A (32) · 4E (5567) · 50 (221) · 58 (1902) · 80 (580) · 82 (179) |
| 17 | Jungle Ruins 1 | 10 (54) · 14 (108) · 1A (38) · 24 (3394) · 26 (230) · 44 (7260) · 46 (425) · 4E (491) · 52 (75) · 5A (3134) · 80 (1175) |
| 13 | Evening Isles 1 | 10 (15) · 14 (100) · 16 (4) · 1A (39) · 22 (4840) · 46 (359) · 48 (1707) · 4A (2629) · 5A (360) · 5C (5811) · 80 (520) |
| 2 | Sparkle Oasis 2 | 10 (18) · 14 (88) · 1A (47) · 22 (3631) · 46 (4708) · 4A (99) · 50 (1218) · 52 (303) · 54 (1368) · 5A (3888) · 80 (1016) |
| 18 | Sunrise Ridge 1 | 12 (155) · 14 (72) · 18 (4) · 1A (47) · 1C (237) · 20 (950) · 26 (1112) · 4C (4528) · 52 (341) · 56 (2416) · 5E (3794) · 80 (2728) |
| 15 | Alpine Pass 2 | 10 (58) · 14 (72) · 16 (160) · 18 (4) · 1A (45) · 26 (2743) · 40 (6856) · 52 (53) · 54 (560) · 5A (4483) · 80 (1350) |
| 1 | Frigid Mine 2 | 10 (3) · 14 (104) · 1A (50) · 1E (32) · 20 (8052) · 28 (25) · 40 (1700) · 42 (480) · 4E (3214) · 50 (1483) · 58 (825) · 80 (24) · 82 (392) |
| 3 | Jungle Ruins 2 | 10 (40) · 14 (88) · 16 (40) · 1A (44) · 24 (431) · 26 (3805) · 44 (6708) · 46 (770) · 52 (101) · 5A (2877) · 80 (1480) |
| 12 | Rice Terrace 1 | 10 (3) · 14 (84) · 16 (4) · 1A (39) · 1E (358) · 26 (1385) · 40 (18) · 48 (4843) · 4E (566) · 52 (296) · 5A (4930) · 5C (2501) · 80 (1200) · 84 (157) |
| 6 | Evening Isles 2 | 10 (6) · 14 (88) · 16 (12) · 1A (46) · 22 (3687) · 46 (311) · 48 (1054) · 4A (2479) · 5A (2450) · 5C (5742) · 80 (509) |
| 14 | Sunrise Ridge 2 | 12 (61) · 14 (96) · 1A (52) · 1C (284) · 20 (1481) · 26 (1357) · 4C (5752) · 52 (250) · 56 (1010) · 5E (1987) · 80 (4054) |
| 0 | Alpine Pass 3 | 10 (42) · 14 (88) · 16 (84) · 18 (8) · 1A (45) · 26 (2857) · 40 (6819) · 52 (37) · 54 (442) · 5A (4607) · 80 (1355) |
| 8 | Frigid Mine 3 | 10 (77) · 14 (96) · 16 (4) · 1A (57) · 1E (32) · 20 (7797) · 28 (133) · 40 (2689) · 42 (788) · 46 (49) · 4A (40) · 4C (15) · 4E (3481) · 50 (62) · 58 (359) · 80 (460) · 82 (245) |
| 9 | Jungle Ruins 3 | 10 (112) · 14 (104) · 1A (54) · 24 (3335) · 26 (92) · 40 (4) · 44 (6293) · 46 (1227) · 4E (383) · 52 (162) · 5A (3642) · 80 (976) |
| 11 | Sparkle Oasis 3 | 10 (120) · 14 (92) · 16 (4) · 18 (4) · 1A (54) · 1E (124) · 46 (3891) · 4A (119) · 50 (931) · 52 (232) · 54 (5197) · 56 (4090) · 5A (107) · 5C (368) · 80 (1051) |
| 4 | Rice Terrace 2 | 10 (24) · 14 (104) · 16 (24) · 18 (4) · 1A (34) · 40 (8) · 48 (4269) · 4E (82) · 52 (66) · 5A (8038) · 5C (1999) · 5E (102) · 80 (1320) · 84 (310) |
| 10 | Sunrise Ridge 3 | 10 (24) · 12 (62) · 14 (92) · 16 (96) · 1A (55) · 1C (78) · 20 (2144) · 26 (1441) · 40 (15) · 4C (6436) · 52 (116) · 56 (12) · 58 (2436) · 5E (790) · 80 (2587) |
| 5 | Rainbow Road | 10 (270) · 14 (80) · 16 (16) · 1A (63) · 20 (8913) · 28 (1131) · 40 (5650) · 80 (261) |
| 22 | Battle Arena 1 | 10 (64) · 14 (172) · 16 (32) · 20 (4528) · 4C (10267) · 52 (161) · 5E (36) · 80 (1124) |
| 23 | Battle Arena 2 | 10 (352) · 14 (180) · 40 (5085) · 42 (1210) · 44 (33) · 4E (7472) · 58 (704) · 80 (1348) |
| 20 | Battle Arena 3 | 10 (252) · 14 (316) · 16 (192) · 24 (2180) · 44 (7635) · 46 (935) · 4E (776) · 52 (140) · 5A (1984) · 80 (1974) |
| 21 | Battle Arena 4 | 10 (1820) · 14 (560) · 20 (1412) · 40 (11352) · 80 (1240) |
