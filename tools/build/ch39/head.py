# Chapter 39 header and the argument ladder. Italian quotes are copied from ~/.atlas-cache/src/machiavelli/1-9.txt.
# No Shalem Hebrew for this chapter: every Hebrew line is "(תרגום חופשי)". Pages come from pages.py when known.
from pages import P39A, P39B, CH   # build.py puts this folder on sys.path
H = {'n':39, 'eyebrow':'ספר ראשון, פרק 39' + (' · ' + CH if CH else ''), 'title':'אותם מקרים בעמים שונים',
 'full':'"בעמים שונים רואים לעתים קרובות אותם מאורעות" (תרגום חופשי)',
 'oneline':'פירנצה הפסיקה לבחור את "עשרת המלחמה", ורומא החליפה את הקונסולים בטריבונים. בשני המקרים, אומר מקיאוולי, העם האשים את הרופא ולא את החום, ובסוף החזיר אותו.',
 'intro':'שני סיפורים מהפרק. בחרו סיפור כדי ללכת בו צעד אחר צעד.',
 'question':'מקיאוולי אומר שהעם טעה: המחלה הייתה המלחמה, לא המשרה. אבל גויצ\'ארדיני כותב שלתלונה של הפלורנטינים הייתה סיבה, וליוויוס מספר שהאבות באמת שמחו על מלחמות. מתי החלפת שם של משרה היא רק תחפושת, ומתי היא שינוי אמיתי?',
 'next':'ממשיך בפרק 40: העשרה שכתבו את החוקים ברומא.',
 'overviewBounds':[[41.6,10.0],[44.0,12.6]]}
LADDER = [
 {'role':['הכלל','rule'], 'pg':P39A, 'h':'אותם רצונות', 'q':'"in tutte le città ed in tutti i popoli sono quegli medesimi desiderii e quelli medesimi omori, e come vi furono sempre": בכל הערים ובכל העמים יש אותם רצונות ואותם מצבי רוח, וכך היה תמיד', 'tr':True, 'at':[0,0]},
 {'role':['פירנצה','evid'], 'pg':P39A, 'h':'מלחמה בלי פרי', 'q':'"si spendeva assai nella guerra, sanza alcun frutto; dallo spendere assai, ne risultava assai gravezze; dalle gravezze, infinite querele del popolo": הוציאו הרבה על המלחמה, בלי שום פרי; מההוצאה הגדולה באו מסים כבדים, ומהמסים תלונות אין-סוף של העם', 'tr':True, 'at':[0,1]},
 {'role':['הטעות','cave'], 'pg':P39A, 'h':'בלי עשרה', 'q':'"tolto via quegli uomini che con prudenza l\'amministravano, ne seguì tanto disordine, che, oltre a Pisa, si perdé Arezzo": כשהוסרו האנשים שניהלו אותה בתבונה, בא אי-סדר כה גדול, שמלבד פיזה אבדה גם ארצו', 'tr':True, 'at':[0,2]},
 {'role':['התיקון','rule'], 'pg':P39A, 'h':'החום, לא הרופא', 'q':'"come la cagione del male era la febbre e non il medico, rifece il magistrato de\' Dieci": שסיבת המחלה הייתה החום ולא הרופא, והקים מחדש את מגיסטרט העשרה', 'tr':True, 'at':[0,3]},
 {'role':['רומא','evid'], 'pg':P39B, 'h':'להוציא אותם מהעיר', 'q':'"pensavano nascessi dall\'ambizione de\' nobili, che ... la volevon condurre fuora di Roma sotto i Consoli": חשבו שהיא נולדת משאפתנות האצילים, ש... רצו להוציא אותו מרומא תחת הקונסולים', 'tr':True, 'at':[1,1]},
 {'role':['השם','cave'], 'pg':P39B, 'h':'השם ולא הסמכות', 'q':'"tanto avevano più in odio il nome che l\'autorità loro": עד כדי כך שנאו את השם יותר מאשר את סמכותם', 'tr':True, 'at':[1,2]},
 {'role':['החזרה','rule'], 'pg':P39B, 'h':'כמו הפלורנטינים', 'q':'"come i Fiorentini ritornarono a\' Dieci, così loro ricreorno i Consoli": כמו שהפלורנטינים חזרו לעשרה, כך הם בחרו מחדש בקונסולים', 'tr':True, 'at':[1,3]},
]
