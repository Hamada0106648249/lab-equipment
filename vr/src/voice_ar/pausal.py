# Written vowel marks -> the way a trained speaker reads them: before a pause the last short vowel is not spoken.
import re
V='\u064b\u064c\u064d\u064e\u064f\u0650\u0652'; SH='\u0651'
def order(t): return re.sub('(['+V+'])('+SH+')',r'\2\1',t)                            # shadda first, then the vowel
def pausal_word(w):
    if re.search('\u064b[\u0627\u0649]$',w): return re.sub('\u064b([\u0627\u0649])$','\u064e\\1',w)   # kabiran -> kabira
    b=re.sub('['+V+']+$','',w)
    if b.endswith(SH) or (b==w and b[-1:] in 'اىوي'): return b
    if b[-1:]=='\u0629': return b[:-1]+'\u0647'                                          # ta marbuta is spoken as h
    return b if b[-1:] in 'اى' else b+'\u0652'
def pausal(t): return re.sub(r'([\u0621-\u065f\u0670]+)(?=\s*[،.؟!:؛]|\s*$)',lambda m:pausal_word(m[1]),order(t))
if __name__=='__main__':
    for x in ['خُطْوَةً بِخُطْوَةٍ، حَتَّى النِّهَايَةِ.','مَاذَا نَفْعَلُ، وَلِمَاذَا نَفْعَلُهُ.','حَرَارَةٌ كَبِيرَةٌ جِدًّا.','عَلَى الْخَطِّ.','فِي الدَّوَّارِ، وَهُوَ مَحْمِيٌّ. مَعْنًى.','كَالُورِي لِكُلِّ مُولْ.']: print(pausal(x))
