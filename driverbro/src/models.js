// Popular vehicles, so that an import works without internet. Figures are rounded catalogue values.
// Brand;Model;years;bodies;length width height wheelbase in mm;kg;driven wheels;engines: name,fuel,hp,top speed,0 to 100,cylinders / ...
// fuel p d h e. A body may carry its own length and height as body:length:height.
import { CARS } from './catalog.js';
const RAW = `
Honda;Accord;2003-2008;saloon,estate:4750:1480;4665 1760 1445 2720;1480;f;2.0 i-VTEC,p,155,215,9.6,4/2.4 i-VTEC,p,190,227,7.9,4/2.2 i-CTDi diesel,d,140,198,10.1,4
Honda;Accord;2008-2015;saloon,estate:4740:1470;4725 1840 1440 2705;1550;f;2.0 i-VTEC,p,156,215,9.4,4/2.4 i-VTEC,p,201,227,7.9,4/2.2 i-DTEC diesel,d,150,212,9.6,4
Honda;Civic;2006-2011;hatch;4250 1765 1460 2635;1250;f;1.8 i-VTEC,p,140,205,8.6,4/2.2 i-CTDi diesel,d,140,205,8.6,4/2.0 Type R,p,201,235,6.6,4
Honda;CR-V;2007-2012;suv;4525 1820 1675 2620;1580;4;2.0 i-VTEC,p,150,190,10.2,4/2.2 i-CTDi diesel,d,140,187,10.3,4
Volkswagen;Golf 4;1997-2003;hatch,estate:4400:1475;4150 1735 1440 2510;1180;f;1.4 16V,p,75,171,13.9,4/1.6,p,105,192,10.9,4/1.9 TDI,d,100,188,11.3,4/1.8 T GTI,p,150,216,8.5,4
Volkswagen;Golf 5;2003-2008;hatch,estate:4555:1505;4205 1760 1485 2580;1250;f;1.6,p,102,184,11.4,4/1.9 TDI,d,105,187,11.3,4/2.0 TDI,d,140,203,9.3,4/2.0 GTI,p,200,235,7.2,4
Volkswagen;Golf 7;2012-2019;hatch,estate:4560:1480;4255 1800 1450 2635;1250;f;1.2 TSI,p,105,192,10.2,4/1.6 TDI,d,105,192,10.7,4/2.0 TDI,d,150,216,8.6,4/2.0 GTI,p,220,246,6.5,4
Volkswagen;Passat B6;2005-2010;saloon,estate:4775:1515;4765 1820 1470 2710;1450;f;1.6 FSI,p,115,200,11.4,4/1.9 TDI,d,105,188,12.1,4/2.0 TDI,d,140,209,9.8,4/2.0 TSI,p,200,235,7.8,4
Volkswagen;Polo;2009-2017;hatch;3970 1680 1460 2470;1070;f;1.2,p,70,165,14.1,3/1.4,p,85,177,11.9,4/1.6 TDI,d,90,180,11.5,4
Volkswagen;Transporter T5;2003-2015;van;4890 1900 1970 3000;1900;f;1.9 TDI,d,105,159,18.4,4/2.5 TDI,d,130,168,15.3,5/2.5 TDI,d,174,188,12.2,5
Volkswagen;Beetle;1960-1975;coupe,cabrio;4070 1550 1500 2400;800;r;1300,p,44,125,23,4/1600,p,50,130,18.5,4
Opel;Corsa D;2006-2014;hatch;4000 1735 1490 2510;1130;f;1.2,p,80,168,13.9,4/1.4,p,90,173,12.4,4/1.3 CDTI,d,75,163,14.5,4
Opel;Astra H;2004-2010;hatch,estate:4515:1500;4250 1755 1460 2615;1230;f;1.6,p,105,185,12.3,4/1.8,p,140,207,10.2,4/1.9 CDTI,d,120,194,10.5,4/2.0 OPC,p,240,244,6.4,4
Opel;Vectra C;2002-2008;saloon,estate:4840:1500;4600 1800 1460 2700;1400;f;1.8,p,122,203,11.2,4/2.2,p,155,216,9.6,4/1.9 CDTI,d,150,217,9.8,4
Opel;Insignia;2008-2017;saloon,estate:4910:1520;4830 1855 1500 2735;1550;f;1.8,p,140,207,11.5,4/2.0 CDTI,d,130,205,10.9,4/2.0 CDTI,d,160,218,9.5,4
Ford;Fiesta;2008-2017;hatch;3950 1720 1480 2490;1040;f;1.25,p,82,168,13.3,4/1.0 EcoBoost,p,100,180,11.2,3/1.4 TDCi,d,68,162,14.9,4/1.6 ST,p,182,220,6.9,4
Ford;Focus;2004-2011;hatch,estate:4470:1500;4340 1840 1490 2640;1280;f;1.6,p,100,180,11.9,4/1.6 TDCi,d,109,188,10.9,4/2.0 TDCi,d,136,203,9.3,4/2.5 ST,p,225,241,6.8,5
Ford;Mondeo;2007-2014;saloon,estate:4830:1510;4780 1885 1500 2850;1500;f;2.0,p,145,210,9.9,4/2.0 TDCi,d,140,210,9.5,4/2.5 Turbo,p,220,245,7.5,5
Ford;Mustang;2015-2022;coupe,cabrio;4785 1915 1380 2720;1720;r;2.3 EcoBoost,p,317,234,5.8,4/5.0 V8 GT,p,421,250,4.8,8
Ford;Ranger;2011-2022;pickup;5360 1850 1815 3220;2100;4;2.2 TDCi,d,150,175,12.2,4/3.2 TDCi,d,200,175,10.6,5
Ford;Transit;2006-2013;van;5680 1975 2400 3750;2000;f;2.2 TDCi,d,115,150,17,4/2.4 TDCi,d,140,160,15,4
BMW;3 Series E46;1998-2005;saloon,estate:4480:1410,coupe:4490:1370,cabrio:4490:1370;4470 1740 1415 2725;1450;r;318i,p,143,214,9.3,4/320d,d,150,221,8.9,4/330i,p,231,250,6.5,6/M3,p,343,250,5.2,6
BMW;3 Series E90;2005-2012;saloon,estate:4520:1420,coupe:4580:1395,cabrio:4580:1385;4520 1815 1420 2760;1500;r;320i,p,150,220,9,4/320d,d,177,230,7.9,4/330d,d,231,250,6.7,6/335i,p,306,250,5.6,6
BMW;5 Series E39;1996-2003;saloon,estate:4805:1440;4775 1800 1435 2830;1570;r;520i,p,170,220,9.1,6/530d,d,193,230,7.8,6/540i,p,286,250,6.2,8/M5,p,400,250,5.3,8
BMW;5 Series E60;2003-2010;saloon,estate:4845:1490;4840 1845 1470 2890;1600;r;520d,d,177,231,8.3,4/530d,d,235,250,6.8,6/530i,p,258,250,6.5,6/M5,p,507,250,4.7,10
BMW;X5 E70;2006-2013;suv;4855 1935 1765 2935;2150;4;3.0d,d,235,216,8.1,6/4.8i,p,355,240,6.5,8
Audi;A3;2003-2012;hatch;4240 1765 1420 2580;1300;f;1.6,p,102,185,11.9,4/1.9 TDI,d,105,187,11.4,4/2.0 TDI,d,140,207,9.2,4/2.0 TFSI,p,200,238,6.9,4
Audi;A4 B7;2004-2008;saloon,estate:4585:1430;4585 1770 1430 2650;1450;f;1.8 T,p,163,225,8.6,4/1.9 TDI,d,115,200,11.2,4/2.0 TDI,d,140,212,9.7,4/3.0 TDI quattro,d,204,235,7.2,6
Audi;A6 C6;2004-2011;saloon,estate:4930:1465;4915 1855 1460 2845;1650;f;2.0 TDI,d,140,208,10.3,4/2.7 TDI,d,180,228,8.3,6/3.0 TDI quattro,d,233,247,6.8,6
Audi;A5 Cabriolet;2009-2016;cabrio,coupe:4625:1372;4625 1855 1383 2750;1650;f;1.8 TFSI,p,160,215,8.9,4/2.0 TDI,d,170,215,8.8,4/3.0 TDI quattro,d,240,247,6.4,6
Audi;R8;2007-2015;super;4430 1905 1250 2650;1600;4;4.2 V8,p,420,301,4.6,8/5.2 V10,p,525,316,3.9,10
Audi;TT;1998-2006;coupe,cabrio;4040 1765 1345 2425;1300;f;1.8 T,p,180,228,7.4,4/1.8 T quattro,p,225,243,6.4,4
Audi;Q7;2006-2015;suv;5085 1985 1735 3000;2300;4;3.0 TDI,d,233,216,8.5,6/4.2 V8,p,350,248,7.4,8
Mercedes-Benz;C-Class W203;2000-2007;saloon,estate:4540:1465;4525 1730 1425 2715;1500;r;C 180 Kompressor,p,143,223,9.7,4/C 220 CDI,d,150,224,10.1,4/C 320,p,218,245,7.8,6
Mercedes-Benz;E-Class W211;2002-2009;saloon,estate:4850:1495;4820 1820 1450 2855;1650;r;E 200 Kompressor,p,163,230,9.7,4/E 220 CDI,d,150,216,10.1,4/E 320 CDI,d,224,250,6.8,6/E 500,p,306,250,6,8
Mercedes-Benz;190 E;1982-1993;saloon;4420 1680 1390 2665;1180;r;1.8,p,109,185,12.3,4/2.0,p,122,195,10.5,4/2.5-16,p,195,230,7.7,4
Mercedes-Benz;A-Class;2012-2018;hatch;4290 1780 1435 2700;1400;f;A 180,p,122,202,9.2,4/A 180 CDI,d,109,190,11.3,4/A 45 AMG,p,360,250,4.6,4
Mercedes-Benz;SLK R170;1996-2004;cabrio;3995 1715 1285 2400;1270;r;SLK 200,p,136,208,9.3,4/SLK 230 Kompressor,p,193,231,7.4,4/SLK 320,p,218,245,6.9,6
Mercedes-Benz;G-Class;1990-2018;suv;4660 1760 1930 2850;2400;4;G 350 CDI,d,211,175,9.1,6/G 500,p,296,190,8.1,8/G 55 AMG,p,507,210,5.5,8
Mercedes-Benz;Sprinter;2006-2018;van;5910 1990 2520 3665;2100;r;213 CDI,d,129,150,17,4/216 CDI,d,163,160,14,4/319 CDI,d,190,165,12,6
Mercedes-Benz;Citaro bus;2005-2020;bus;11950 2550 3120 5900;11200;r;OM 906 diesel,d,286,80,40,6/OM 457 diesel,d,354,85,34,6
Skoda;Octavia 2;2004-2013;saloon,estate:4570:1470;4570 1770 1460 2580;1300;f;1.6,p,102,190,12.3,4/1.9 TDI,d,105,192,11.8,4/2.0 TDI,d,140,207,9.6,4/2.0 RS,p,200,240,7.3,4
Skoda;Fabia;2007-2014;hatch,estate:4240:1500;4000 1640 1500 2460;1080;f;1.2,p,70,163,14.9,3/1.4,p,86,174,12.3,4/1.4 TDI,d,80,170,13.3,3
Skoda;Superb;2008-2015;saloon,estate:4840:1510;4840 1820 1460 2760;1450;f;1.8 TSI,p,160,220,8.6,4/2.0 TDI,d,140,210,10.1,4/3.6 V6 4x4,p,260,250,6.5,6
Seat;Leon;2005-2012;hatch;4315 1770 1455 2580;1300;f;1.6,p,102,184,11.7,4/1.9 TDI,d,105,187,11.7,4/2.0 Cupra,p,240,247,6.4,4
Seat;Ibiza;2008-2017;hatch;4050 1695 1445 2470;1050;f;1.2,p,70,163,13.9,3/1.4,p,85,177,11.8,4/1.6 TDI,d,105,188,10.5,4
Renault;Clio 3;2005-2014;hatch;4030 1720 1495 2590;1150;f;1.2 16V,p,75,167,13.4,4/1.5 dCi,d,85,174,12.7,4/2.0 RS,p,197,215,6.9,4
Renault;Megane 2;2002-2008;hatch,estate:4500:1505;4210 1780 1460 2625;1200;f;1.6 16V,p,112,192,10.9,4/1.5 dCi,d,105,185,11.1,4/2.0 RS,p,225,236,6.5,4
Renault;Twingo;1993-2007;hatch;3430 1630 1420 2345;820;f;1.2,p,58,151,14,4/1.2 16V,p,75,168,11.7,4
Peugeot;206;1998-2009;hatch,estate:4030:1460;3835 1650 1430 2440;1000;f;1.1,p,60,158,15.2,4/1.4,p,75,170,13.1,4/2.0 HDi,d,90,180,12,4/2.0 RC,p,177,220,7.4,4
Peugeot;307;2001-2008;hatch,estate:4420:1545;4210 1760 1530 2610;1250;f;1.6 16V,p,109,190,10.8,4/2.0 HDi,d,107,185,11.6,4/2.0 16V,p,140,205,9.6,4
Citroen;C4;2004-2010;hatch;4260 1770 1460 2610;1250;f;1.6 16V,p,109,194,10.6,4/1.6 HDi,d,109,192,11.2,4/2.0 VTS,p,177,227,8.3,4
Citroen;2CV;1970-1990;saloon;3830 1480 1600 2400;585;f;2CV 6,p,29,115,33,2
Fiat;Punto;1999-2010;hatch;3840 1660 1480 2460;900;f;1.2,p,60,155,14.3,4/1.2 16V,p,80,172,11.4,4/1.9 JTD,d,80,170,12.2,4
Fiat;500;2007-2020;hatch,cabrio;3550 1630 1490 2300;900;f;1.2,p,69,160,12.9,4/1.3 MultiJet,d,75,165,12.5,4/1.4 Abarth,p,135,205,7.9,4
Fiat;Panda;2003-2012;hatch;3540 1580 1540 2300;860;f;1.1,p,54,150,15,4/1.2,p,60,155,14,4/1.3 MultiJet,d,70,160,13,4
Fiat;Ducato;2006-2020;van;5410 2050 2520 3450;1950;f;2.3 MultiJet,d,130,155,16,4/3.0 MultiJet,d,177,165,12.5,4
Alfa Romeo;156;1997-2005;saloon,estate:4430:1420;4430 1745 1415 2595;1270;f;1.8 Twin Spark,p,140,208,9.3,4/1.9 JTD,d,140,209,9.4,4/2.5 V6,p,190,230,7.3,6
Alfa Romeo;Giulia;2016-2024;saloon;4640 1860 1435 2820;1450;r;2.0 Turbo,p,200,235,6.6,4/2.2 diesel,d,180,230,7.1,4/2.9 Quadrifoglio,p,510,307,3.9,6
Volvo;V70;2000-2007;estate;4710 1805 1490 2755;1550;f;2.4,p,140,205,10.4,5/D5,d,163,210,9.9,5/2.5 T,p,210,235,7.5,5
Volvo;XC90;2002-2014;suv;4800 1900 1785 2855;2050;4;2.4 D5,d,185,190,11.5,5/4.4 V8,p,315,210,7.3,8
Toyota;Corolla;2002-2007;hatch,saloon:4380:1470,estate:4410:1520;4180 1710 1475 2600;1200;f;1.4 VVT-i,p,97,185,12,4/1.6 VVT-i,p,110,190,10.2,4/2.0 D-4D,d,116,195,10.3,4
Toyota;Yaris;2005-2011;hatch;3750 1695 1530 2460;1000;f;1.0,p,69,155,15.7,3/1.3,p,87,170,11.5,4/1.4 D-4D,d,90,175,10.7,4
Toyota;Prius;2009-2015;hatch;4460 1745 1490 2700;1400;f;1.8 Hybrid,h,136,180,10.4,4
Toyota;Hilux;2005-2015;pickup;5255 1835 1810 3085;1950;4;2.5 D-4D,d,144,170,12.5,4/3.0 D-4D,d,171,175,11.9,4
Toyota;Land Cruiser;2009-2021;suv;4780 1885 1880 2790;2250;4;3.0 D-4D,d,190,175,11,4/4.0 V6,p,282,180,9.2,6
Toyota;Supra;1993-2002;coupe;4515 1810 1275 2550;1550;r;3.0,p,225,240,6.8,6/3.0 Twin Turbo,p,330,250,5.1,6
Nissan;Qashqai;2007-2013;suv;4315 1785 1615 2630;1350;f;1.6,p,114,175,12,4/1.5 dCi,d,106,174,12.2,4/2.0 dCi 4x4,d,150,190,10.5,4
Nissan;Skyline GT-R R34;1999-2002;coupe;4600 1785 1360 2665;1560;4;2.6 Twin Turbo,p,280,250,5.2,6
Mazda;MX-5;1998-2005;cabrio;3975 1680 1230 2265;1060;r;1.6,p,110,191,9.7,4/1.8,p,146,208,8.4,4
Mazda;6;2002-2007;saloon,estate:4700:1480;4680 1780 1435 2675;1400;f;1.8,p,120,197,10.7,4/2.0 diesel,d,136,204,10,4/2.3,p,166,214,8.9,4
Subaru;Impreza WRX STI;2001-2007;saloon;4415 1740 1440 2540;1480;4;2.0 Turbo,p,265,244,5.5,4/2.5 Turbo,p,280,255,5.4,4
Mitsubishi;Lancer Evolution;2001-2007;saloon;4490 1770 1450 2625;1410;4;Evo IX,p,280,250,5.7,4
Mitsubishi;Pajero;2006-2021;suv;4900 1875 1870 2780;2250;4;3.2 DI-D,d,170,180,12.1,4/3.8 V6,p,250,200,10.8,6
Suzuki;Jimny;1998-2018;suv;3645 1600 1705 2250;1070;4;1.3,p,85,140,14.1,4
Suzuki;Swift;2005-2010;hatch;3695 1690 1500 2380;1030;f;1.3,p,92,175,11,4/1.6 Sport,p,125,200,8.9,4
Hyundai;i30;2007-2012;hatch,estate:4475:1520;4245 1775 1480 2650;1270;f;1.4,p,109,187,12.6,4/1.6 CRDi,d,116,188,11.5,4
Kia;Ceed;2006-2012;hatch,estate:4470:1490;4235 1790 1480 2650;1280;f;1.4,p,109,187,11.6,4/1.6 CRDi,d,115,188,11.5,4
Dacia;Duster;2010-2017;suv;4315 1820 1625 2675;1250;f;1.6,p,105,165,11.8,4/1.5 dCi 4x4,d,109,168,12.5,4
Dacia;Logan;2004-2012;saloon,estate:4450:1640;4250 1740 1535 2630;1000;f;1.4,p,75,162,13,4/1.6,p,87,175,11.5,4/1.5 dCi,d,70,158,14.6,4
Lada;Niva;1977-2020;suv;3740 1680 1640 2200;1210;4;1.7,p,80,137,19,4
Zastava;101;1971-2008;hatch;3830 1590 1345 2450;835;f;1.1,p,55,135,17,4
Porsche;911 (996);1997-2005;coupe,cabrio;4430 1770 1305 2350;1320;r;Carrera 3.4,p,300,280,5.2,6/Turbo,p,420,305,4.2,6/GT3,p,360,302,4.8,6
Porsche;Cayenne;2002-2010;suv;4785 1930 1700 2855;2250;4;S 4.5 V8,p,340,242,7.2,8/Turbo,p,450,266,5.6,8/3.0 Diesel,d,240,214,8.3,6
Ferrari;458 Italia;2009-2015;super;4525 1935 1215 2650;1485;r;4.5 V8,p,570,325,3.4,8
Lamborghini;Gallardo;2003-2013;super;4300 1900 1165 2560;1500;4;5.0 V10,p,520,315,4,10
Lamborghini;Huracan;2014-2024;super;4460 1925 1165 2620;1530;4;5.2 V10,p,610,325,3.2,10
Lamborghini;Aventador;2011-2022;super;4780 2030 1135 2700;1575;4;6.5 V12,p,700,350,2.9,12
Bugatti;Veyron;2005-2015;super;4460 2000 1205 2710;1890;4;8.0 W16,p,1001,407,2.5,16
Jaguar;XF;2008-2015;saloon,estate:4960:1480;4960 1875 1460 2910;1700;r;2.2 D,d,200,225,8.5,4/3.0 V6 D,d,275,250,6.4,6/5.0 V8 R,p,510,250,4.9,8
Land Rover;Defender 110;1990-2016;suv;4600 1790 2020 2794;2000;4;2.5 Td5,d,122,130,17,5/2.4 TDCi,d,122,132,15.8,4
Land Rover;Range Rover;2002-2012;suv;4970 1955 1880 2880;2500;4;3.0 Td6,d,177,179,13.6,6/4.4 V8,p,306,208,8.7,8
Mini;Cooper;2001-2006;hatch,cabrio;3625 1690 1415 2470;1100;f;1.6 Cooper,p,115,200,9.2,4/1.6 Cooper S,p,163,218,7.4,4
Smart;Fortwo;1998-2007;hatch;2500 1515 1550 1810;730;r;0.7,p,61,135,15.5,3
Tesla;Model 3;2017-2023;saloon;4695 1850 1443 2875;1750;r;Standard Range,e,283,225,5.6,0/Performance,e,480,261,3.4,0
Tesla;Model S;2012-2020;saloon;4970 1965 1445 2960;2150;r;85,e,367,210,5.6,0/P100D,e,612,250,2.7,0
Tesla;Model Y;2020-2025;suv;4750 1920 1625 2890;1980;4;Long Range,e,440,217,5,0
Renault;Zoe;2013-2024;hatch;4085 1730 1560 2590;1500;f;R90,e,92,135,13.2,0/R135,e,136,140,9.5,0
Chevrolet;Corvette C6;2005-2013;coupe,cabrio;4435 1845 1245 2685;1460;r;6.0 V8,p,404,300,4.3,8/7.0 Z06,p,512,320,3.9,8
Chevrolet;Camaro;2010-2015;coupe,cabrio;4835 1915 1375 2850;1750;r;3.6 V6,p,328,250,6.2,6/6.2 V8 SS,p,432,250,4.7,8
Dodge;Challenger;2008-2023;coupe;5020 1925 1450 2945;1850;r;5.7 HEMI,p,375,240,5.5,8/6.2 Hellcat,p,717,320,3.9,8
Dodge;Ram 1500;2009-2018;pickup;5815 2015 1890 3570;2450;4;5.7 HEMI,p,395,175,7.2,8/3.0 EcoDiesel,d,240,175,9.2,6
Jeep;Wrangler;2007-2018;suv;4225 1875 1800 2425;1800;4;3.6 V6,p,284,180,8.1,6/2.8 CRD,d,200,172,10.6,4
Setra;S 415;2005-2018;bus;12200 2550 3560 6080;13500;r;Touring coach diesel,d,428,100,35,6
MAN;Lion's Coach;2006-2020;bus;12000 2550 3810 6060;13800;r;D20 diesel,d,440,100,34,6
Caterpillar;M318 excavator;2010-2022;digger;6300 2550 3150 2750;18000;4;C7 diesel,d,168,37,60,6
Liebherr;A 918 excavator;2014-2024;digger;6200 2550 3150 2600;18500;4;D924 diesel,d,163,37,60,4
Volvo;EW160 excavator;2010-2024;digger;6000 2540 3150 2650;17000;4;D6 diesel,d,154,35,60,6
Volkswagen;Touareg;2002-2010;suv;4754 1928 1726 2855;2250;4;2.5 TDI,d,174,183,12.4,5/3.0 V6 TDI,d,225,205,9.2,6/3.2 V6,p,220,197,9.9,6/4.2 V8,p,310,218,8.1,8/5.0 V10 TDI,d,313,225,7.8,10
Volkswagen;Touareg II;2010-2018;suv;4795 1940 1709 2893;2150;4;3.0 V6 TDI,d,204,206,8.5,6/3.0 V6 TDI,d,245,220,7.6,6/3.6 V6,p,280,228,7.8,6/4.2 V8 TDI,d,340,242,5.8,8
Volkswagen;Passat B5;1996-2005;saloon,estate:4682:1498;4703 1746 1462 2703;1400;f;1.6,p,102,192,12.3,4/1.8 T,p,150,223,8.7,4/1.9 TDI,d,130,205,9.9,4/2.5 V6 TDI,d,150,214,9.5,6
Volkswagen;Tiguan;2007-2016;suv;4427 1809 1683 2604;1560;4;1.4 TSI,p,150,192,9.6,4/2.0 TDI,d,140,186,10.5,4/2.0 TSI,p,200,207,8.5,4
Volkswagen;Touran;2003-2015;mpv;4391 1794 1635 2678;1500;f;1.6,p,102,178,13.4,4/1.9 TDI,d,105,177,13.5,4/2.0 TDI,d,140,197,10.6,4
Volkswagen;Sharan;1995-2010;mpv;4634 1810 1730 2835;1700;f;1.9 TDI,d,115,181,14.7,4/2.0,p,115,177,15.4,4/2.8 VR6,p,204,217,9.9,6
Volkswagen;Polo 9N;2001-2009;hatch;3897 1650 1467 2460;1050;f;1.2,p,64,164,14.9,3/1.4,p,75,172,13.4,4/1.4 TDI,d,75,170,13.3,3/1.9 TDI,d,100,188,10.7,4
Audi;A4 B6;2000-2004;saloon,estate:4544:1428,cabrio:4573:1391;4547 1766 1428 2650;1420;f;1.8 T,p,163,225,8.8,4/1.9 TDI,d,130,212,10.1,4/2.5 V6 TDI,d,163,227,8.8,6/3.0 V6,p,220,243,7.1,6
Audi;A6 C5;1997-2004;saloon,estate:4796:1478;4796 1810 1453 2760;1520;f;1.9 TDI,d,130,203,10.5,4/2.5 V6 TDI,d,180,223,8.9,6/2.7 T,p,250,248,6.7,6/4.2 V8,p,300,250,6.9,8
Audi;A3 8L;1996-2003;hatch;4152 1735 1423 2513;1180;f;1.6,p,101,188,11,4/1.8 T,p,180,228,7.5,4/1.9 TDI,d,130,205,9.2,4
BMW;X5 E53;1999-2006;suv;4666 1872 1715 2820;2100;4;3.0i,p,231,202,8.8,6/3.0d,d,184,200,10.5,6/3.0d,d,218,210,8.3,6/4.4i V8,p,286,206,7.5,8
BMW;X3 E83;2003-2010;suv;4565 1853 1674 2795;1800;4;2.0d,d,150,198,10.2,4/3.0d,d,204,210,7.9,6/3.0i,p,231,210,7.9,6
BMW;1 Series E87;2004-2011;hatch;4227 1751 1430 2660;1370;r;116i,p,115,200,10.8,4/118d,d,122,201,10,4/120d,d,163,220,7.9,4/130i,p,265,250,6.1,6
BMW;7 Series E38;1994-2001;saloon;4984 1862 1435 2930;1850;r;728i,p,193,227,8.6,6/730d,d,193,220,9.2,6/740i,p,286,250,7,8/750i V12,p,326,250,6.6,12
Mercedes-Benz;M-Class W163;1997-2005;suv;4587 1833 1776 2820;2150;4;ML 270 CDI,d,163,185,11.7,5/ML 320,p,218,195,9.5,6/ML 400 CDI,d,250,215,8.1,8/ML 430,p,272,210,8.5,8/ML 55 AMG,p,347,235,6.8,8
Mercedes-Benz;A-Class W168;1997-2004;hatch;3606 1719 1575 2423;1070;f;A 140,p,82,170,12.9,4/A 160,p,102,182,10.8,4/A 170 CDI,d,95,175,12.5,4
Mercedes-Benz;E-Class W210;1995-2002;saloon,estate:4839:1506;4818 1799 1440 2833;1500;r;E 200,p,136,205,11.4,4/E 220 CDI,d,143,213,10.4,4/E 320,p,224,238,7.7,6/E 55 AMG,p,354,250,5.7,8
Mercedes-Benz;S-Class W220;1998-2005;saloon;5038 1855 1444 2965;1780;r;S 320,p,224,240,8.2,6/S 320 CDI,d,204,230,8.8,6/S 500,p,306,250,6.5,8/S 600 V12,p,500,250,4.8,12
Toyota;RAV4 II;2000-2005;suv;4245 1735 1695 2490;1370;4;1.8,p,125,175,12.2,4/2.0,p,150,185,10.6,4/2.0 D-4D,d,116,170,12.1,4
Toyota;Avensis T25;2003-2008;saloon,estate:4700:1525;4645 1760 1480 2700;1350;f;1.8,p,129,200,10.3,4/2.0 D-4D,d,116,195,11.2,4/2.2 D-4D,d,177,220,8.6,4
Ford;Focus Mk1;1998-2004;hatch,estate:4455:1481,saloon:4369:1430;4150 1700 1430 2615;1150;f;1.4,p,75,171,14.1,4/1.6,p,100,185,10.9,4/1.8 TDCi,d,115,193,10.8,4/2.0 RS,p,215,232,6.4,4
Ford;Mondeo Mk3;2000-2007;saloon,estate:4804:1441;4731 1812 1429 2754;1400;f;1.8,p,125,205,10.8,4/2.0 TDCi,d,130,206,9.9,4/3.0 ST220,p,226,243,7.4,6
Opel;Corsa C;2000-2006;hatch;3817 1646 1440 2491;980;f;1.0,p,58,150,18,3/1.2,p,75,170,13.5,4/1.7 DTI,d,75,165,14.5,4
Opel;Vectra B;1995-2002;saloon,estate:4490:1490;4495 1707 1425 2637;1300;f;1.8,p,125,205,10.5,4/2.0 DTI,d,100,190,13,4/2.5 V6,p,170,230,8.5,6
Skoda;Octavia 1;1996-2010;saloon,estate:4513:1457;4507 1731 1431 2512;1250;f;1.6,p,102,190,11.8,4/1.9 TDI,d,90,181,13.2,4/1.9 TDI,d,130,208,9.7,4/1.8 T RS,p,180,235,7.9,4
Seat;Leon 1M;1999-2006;hatch;4184 1742 1439 2513;1250;f;1.6,p,105,191,10.9,4/1.9 TDI,d,110,193,10.5,4/1.8 T Cupra R,p,210,237,7.2,4
Seat;Ibiza 6L;2002-2008;hatch;3953 1698 1441 2460;1080;f;1.2,p,64,162,15.3,3/1.4,p,75,174,13,4/1.9 TDI,d,130,206,9.3,4
Citroen;C5;2001-2008;saloon,estate:4756:1511;4618 1770 1476 2750;1400;f;1.8,p,117,197,12,4/2.0 HDi,d,109,191,12.6,4/3.0 V6,p,207,240,8.2,6
Alfa Romeo;147;2000-2010;hatch;4170 1730 1442 2546;1250;f;1.6,p,120,195,10.6,4/1.9 JTD,d,115,191,9.9,4/3.2 GTA,p,250,246,6.3,6
Hyundai;Santa Fe 1;2000-2006;suv;4500 1845 1675 2620;1700;4;2.0 CRDi,d,113,166,14.9,4/2.4,p,146,177,11.9,4/2.7 V6,p,173,182,11.6,6
Kia;Sorento 1;2002-2009;suv;4567 1863 1730 2710;2050;4;2.5 CRDi,d,140,171,14.6,4/2.5 CRDi,d,170,182,12.5,4/3.5 V6,p,194,190,10.5,6
Nissan;X-Trail T30;2001-2007;suv;4510 1765 1675 2625;1500;4;2.0,p,140,177,11.3,4/2.2 dCi,d,136,180,11.5,4/2.5,p,165,185,10.3,4
Subaru;Forester SG;2002-2008;suv;4450 1735 1590 2525;1420;4;2.0 X,p,158,185,9.7,4/2.5 XT,p,230,215,6,4
Honda;CR-V 2;2001-2006;suv;4575 1780 1710 2630;1500;4;2.0 i-VTEC,p,150,177,10.8,4/2.2 i-CTDi,d,140,183,10.6,4
Land Rover;Freelander;1997-2006;suv;4447 1809 1757 2557;1500;4;1.8,p,117,166,12.7,4/2.0 Td4,d,112,164,14.3,4/2.5 V6,p,177,182,10.1,6
Jeep;Grand Cherokee WJ;1999-2004;suv;4613 1857 1762 2690;1850;4;2.7 CRD,d,163,185,11.9,5/4.0,p,190,186,10.9,6/4.7 V8,p,220,196,8.3,8
`;
const FU = { p: 'petrol', d: 'diesel', h: 'hybrid', e: 'electric' };
export const MODELS = RAW.trim().split('\n').map(r => { const [brand, name, ys, bs, dim, kg, d, en] = r.split(';'), [l, w, h, wb] = dim.split(' ').map(Number), [from, to] = ys.split('-').map(Number); return { brand, name, from, to, w, wb, kg: +kg, d,
  bodies: bs.split(',').map(b => { const [k, L, H] = b.split(':'); return { b: k, l: +L || l, h: +H || h }; }), engines: en.split('/').map(e => { const [n, f, hp, top, acc, cyl] = e.split(','); return { n, f: FU[f], hp: +hp, top: +top, acc: +acc, cyl: +cyl }; }) }; });
const flat = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// the measured cars join the list wherever it has no better entry of its own; their power is a typical figure
for (const c of CARS) {
  if (MODELS.some(m => !m.cat && m.brand === c.brand && (flat(m.name) + ' ').startsWith(flat(c.name) + ' ') && Math.min(m.to, c.to) - Math.max(m.from, c.from) + 1 >= (c.to - c.from + 1) / 2 && m.bodies.some(b => b.b === c.b || b.b === 'coupe' && c.b === 'super' || b.b === 'super' && c.b === 'coupe'))) continue;
  const body = { b: c.b, l: c.l, w: c.w, h: c.h, wb: c.wb, kg: c.kg }, m = MODELS.find(m => m.cat && m.brand === c.brand && m.name === c.name && Math.abs(m.from - c.from) < 4 && Math.abs(m.to - c.to) < 4 && !m.bodies.some(b => b.b === c.b)); if (m) { m.bodies.push(body); m.from = Math.min(m.from, c.from); m.to = Math.max(m.to, c.to); continue; }
  const e = { n: c.f[0].toUpperCase() + c.f.slice(1), f: c.f, hp: c.hp, cyl: c.cyl, guess: true }, two = c.f === 'petrol' && c.cyl < 7 && c.hp < 400 && !['super', 'coupe', 'cabrio'].includes(c.b);
  MODELS.push({ cat: 1, brand: c.brand, name: c.name, from: c.from, to: c.to, w: c.w, wb: c.wb, kg: c.kg, d: c.d, bodies: [body], engines: two ? [e, { n: 'Diesel', f: 'diesel', hp: Math.round(c.hp * .15) * 5, cyl: c.cyl, guess: true }] : [e] });
}
const NICK = [[/\bt(?:u|oua|oue|ua)r[ae]g\b/, 'touareg'], [/\bml ?\d{2,3}\b/, 'm class'], [/\bbmw m(\d)\b/, 'bmw $1 series'], [/\baudi (?:rs|s)(\d)\b/, 'audi a$1'], [/\baudi (?:rs ?|s)q(\d)\b/, 'audi q$1'], [/\bbmw (\d)\d\d ?[a-z]*\b/, 'bmw $1 series'], [/\b(mercedes(?: benz)?) ([abcegs]) ?\d{2,3}\b/, '$1 $2 class'], [/\bvw\b/, 'volkswagen'], [/\bmercedes\b(?! benz)/, 'mercedes benz'], [/\bgolf (mk|vi*|iv)\b ?/, 'golf '], [/\bbagger\b/, 'excavator'], [/\bmk ?(\d)/, '$1'], [/\b(tourer|touring|variant|avant|kombi|karavan|break|sw|wagon|estate|diesel|petrol|sedan|saloon|coupe|car)\b/g, ' '], [/\bmonster\b/, '']];
export function find(text) { // the cars that fit what was typed, best first. A year narrows it down
  let q = ' ' + flat(text) + ' '; for (const [a, b] of NICK) q = q.replace(a, b); const year = +(q.match(/\b(19[3-9]\d|20[0-3]\d)\b/) || [])[0] || 0, W = q.replace(/\b(19[3-9]\d|20[0-3]\d)\b/, ' ').split(' ').filter(Boolean); if (!W.length) return { year, list: [] };
  const list = []; for (const m of MODELS) { const t = flat(m.brand + ' ' + m.name).split(' '), all = t.join(''); let s = 0; for (const w of W) { if (t.includes(w)) s += 3; else if (t.some(x => x.startsWith(w)) || w.length > 2 && all.includes(w)) s += 2; else s -= 4; } if (s > 0) list.push([s + (year ? year >= m.from && year <= m.to ? 2 : -Math.min(1.9, Math.min(Math.abs(year - m.from), Math.abs(year - m.to)) * .3) : 0), m]); }
  return { year, list: list.sort((a, b) => b[0] - a[0]).slice(0, 8).map(q => q[1]) };
}
