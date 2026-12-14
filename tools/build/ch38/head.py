# Chapter 38 header and the argument ladder. Italian quotes are copied from ~/.atlas-cache/src/machiavelli/1-9.txt.
# No Shalem Hebrew for this chapter: every Hebrew line is "(תרגום חופשי)". Pages come from pages.py when known.
from pages import P38A, P38B, P38C, CH   # build.py puts this folder on sys.path
H = {'n':38, 'eyebrow':'ספר ראשון, פרק 38' + (' · ' + CH if CH else ''), 'title':'רפובליקות חלשות',
 'full':'"רפובליקות חלשות מחליטות רע ואינן יודעות להחליט; ואם הן מקבלות החלטה כלשהי, היא נולדת יותר מכורח מאשר מבחירה" (תרגום חופשי)',
 'oneline':'רומא, בשנת מגפה, נתנה לבעלי בריתה רשות לעשות את מה שהיו עושים בכל מקרה. פירנצה, מול ולנטינו ומול פיזה, לא ידעה להחליט, ושילמה בבושה.',
 'intro':'שלושה סיפורים מהפרק. בחרו סיפור כדי ללכת בו צעד אחר צעד.',
 'question':'מקיאוולי אומר שעדיף לתת ברצון את מה שייקחו ממך בכוח. אבל אצל ליוויוס בעלי הברית של רומא הובסו, ולפי כמה מקורות פירנצה דווקא נתנה לוולנטינו מעבר, בתנאים. האם מה שחסר לפירנצה היה החלטה, או צבא?',
 'next':'ממשיך בפרק 39: למה העם האשים את הרופא ולא את החום.',
 'overviewBounds':[[41.6,10.0],[44.6,12.9]], 'hideOther':True}
LADDER = [
 {'role':['הכלל','rule'], 'pg':P38A, 'h':'כורח ולא בחירה', 'q':'"Le republiche deboli sono male risolute e non si sanno diliberare; e se le pigliano mai alcun partito, nasce più da necessità che da elezione": רפובליקות חלשות מחליטות רע ואינן יודעות להחליט; ואם הן מקבלות החלטה כלשהי, היא נולדת יותר מכורח מאשר מבחירה', 'tr':True, 'at':[0,0]},
 {'role':['רומא','evid'], 'pg':P38A, 'h':'תגנו על עצמכם', 'q':'"risposero che pigliassero partito di difendersi da loro medesimi e con le loro armi, perché essi non gli potevano difendere": ענו להם שיחליטו להגן על עצמם בעצמם, ובנשק שלהם, כי הם עצמם אינם יכולים להגן עליהם', 'tr':True, 'at':[0,0]},
 {'role':['הסתייגות','cave'], 'pg':P38A, 'h':'"בפעמים אחרות"', 'q':'"altre volte il medesimo Senato aveva vietato ai detti popoli l\'armarsi e difendersi": בפעמים אחרות אותו סנאט אסר על העמים האלה להתחמש ולהגן על עצמם', 'tr':True, 'at':[0,0]},
 {'role':['העיקרון','rule'], 'pg':P38A, 'h':'הרע הפחות', 'q':'"sempre prese il meno reo partito per migliore": תמיד בחר בדרך הפחות רעה כטובה ביותר', 'tr':True, 'at':[0,1]},
 {'role':['ברשותו','rule'], 'pg':P38A, 'h':'לא להתרגל', 'q':'"volle che quello che gli aveano a fare, lo facessero con licenza sua, acciocché, avendo disubbidito per necessità, non si avvezzassero a disubbidire per elezione": רצה שאת מה שהיו צריכים לעשות יעשו ברשותו, כדי שאחרי שלא צייתו מכורח, לא יתרגלו לא לציית מבחירה', 'tr':True, 'at':[0,3]},
 {'role':['פירנצה','evid'], 'pg':P38B, 'h':'המעבר של ולנטינו', 'q':'"né fu mai consigliato per alcuno di concedergliene": ואף אחד לא יעץ לתת לו', 'tr':True, 'at':[1,1]},
 {'role':['מה היה נכון','rule'], 'pg':P38B, 'h':'ברצון ולא בכוח', 'q':'"era molto più onore loro, che paresse che passasse con volontà di quegli, che a forza": היה להם כבוד רב יותר שייראה שעבר ברצונם, ולא בכוח', 'tr':True, 'at':[1,2]},
 {'role':['פיזה','evid'], 'pg':P38C, 'h':'הסירוב', 'q':'"Il quale partito fu da\' Fiorentini al tutto rifiutato, in modo che si seguì nello andarvi a campo e partirsene con vergogna": את ההצעה הזו הפלורנטינים דחו לגמרי, וכך הלכו לחנות מול העיר, והסתלקו משם בבושה', 'tr':True, 'at':[2,2]},
 {'role':['ארצו','evid'], 'pg':P38C, 'h':'"משוגעים"', 'q':'"faccendo intendere ai Fiorentini come egli erano matti, e non s\'intendevano delle cose del mondo": והודיע לפלורנטינים שהם משוגעים, ואינם מבינים דבר בענייני העולם', 'tr':True, 'at':[2,3]},
 {'role':['הסיכום','rule'], 'pg':P38C, 'h':'רק בכוח', 'q':'"le republiche inresolute non pigliono mai partiti buoni, se non per forza": רפובליקות שאינן יודעות להחליט לעולם אינן מקבלות החלטות טובות, אלא בכוח', 'tr':True, 'at':[2,3]},
]
