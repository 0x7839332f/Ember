// Interface text by key, in Turkish and English. {name} marks a value.
const STRINGS={
 tr:{
  'app.name':'Ember',
  'nav.main':'Ana menü','nav.clips':'Klipler','nav.editor':'Editör','nav.settings':'Ayarlar','nav.games':'Oyunlar','nav.trash':'Çöp kutusu',
  'nav.gamesEmpty':'Klip aldıkça oyunların burada sıralanır.',
  'window.minimize':'Küçült','window.maximize':'Ekranı kapla','window.close':'Kapat',
  'rec.title.desktop':'Masaüstü','rec.recording':'Kaydediliyor','rec.waiting':'Oyun açılınca ona geçer','rec.starting':'Kayıt başlıyor…',
  'rec.stopped':'Kayıt kapalı','rec.stoppedHint':'Başlatınca son {time} tutulur','rec.problem':'Görüntü gelmiyor','rec.held':'Son {time}',
  'rec.heldLabel':'Son {time} tutuluyor','rec.clip':'Klip al','rec.start':'Kaydı başlat','rec.stop':'Kaydı durdur','rec.retry':'Yeniden dene',
  'rec.saving':'Klip hazırlanıyor…','rec.recovering':'Kayıt toparlanıyor',
  'stop.title':'Kayıt durdurulsun mu?','stop.body':'Durdurunca tutulan son {time} silinir. İstersen önce klip al.','stop.clipFirst':'Önce klip al','stop.confirm':'Durdur','common.cancel':'Vazgeç',
  'clips.all':'Tüm klipler','clips.favorites':'Favoriler','clips.count':'{count} klip, {size}','clips.search':'Kliplerde ara','clips.onlyFavorites':'Yalnız favoriler',
  'clips.filter':'Filtrele','clips.density':'Kart boyutu','clips.noMatch':'Aramana uyan klip yok','clips.noMatchHint':'Başka bir kelime dene ya da filtreleri kaldır.','clips.clearFilters':'Filtreleri kaldır',
  'clips.loading':'Klipler yükleniyor…',
  'day.today':'Bugün','day.yesterday':'Dün','day.week':'Bu hafta',
  'density.small':'Küçük','density.medium':'Orta','density.large':'Büyük',
  'sort.title':'Sırala','sort.newest':'En yeni önce','sort.oldest':'En eski önce','filter.tags':'Etiketler','filter.noTags':'Henüz etiket yok','filter.allTags':'Tüm etiketler',
  'card.new':'Yeni','card.favorite':'Favori','card.addFavorite':'Favorilere ekle','card.removeFavorite':'Favorilerden çıkar','card.more':'Diğer işlemler','card.select':'Seç','card.label':'{name}, {duration}',
  'menu.watch':'İzle','menu.edit':'Düzenle','menu.share':'Discord için hazırla','menu.rename':'Adını değiştir','menu.tag':'Etiket ekle','menu.folder':'Klasörde göster','menu.delete':'Sil','menu.soon':'Sonraki aşamada',
  'select.count':'{count} klip seçili','select.bar':'Seçilen klipler','select.favorite':'Favori','select.tag':'Etiketle','select.delete':'Sil','select.clear':'Seçimi bırak',
  'rename.title':'Klibin adı','rename.save':'Kaydet','tag.title':'Etiket ekle','tag.placeholder':'Etiket yaz, Enter’a bas','tag.add':'Ekle',
  'empty.title':'Son {time} hazır, seni bekliyor','empty.body':'Oyunda güzel bir şey olunca {key}’e bas. Az önce yaşadığın an burada klip olur.','empty.stoppedTitle':'Kayıt kapalı','empty.stoppedBody':'Kaydı başlat; sonra güzel bir an olunca {key}’e bas.','empty.try':'Şimdi dene','empty.changeKey':'Tuşu değiştir',
  'trash.title':'Çöp kutusu','trash.count':'{count} klip, {size}','trash.note':'Klipler Windows Geri Dönüşüm Kutusu’nda durur. Sen boşaltana kadar geri alabilirsin.',
  'trash.restoreAll':'Hepsini geri al','trash.open':'Geri Dönüşüm Kutusu’nu aç','trash.restore':'Geri al','trash.empty':'Çöp kutusu boş','trash.emptyHint':'Sildiğin klipler burada görünür.','trash.deleted':'{game}, {when}','trash.today':'bugün silindi','trash.yesterday':'dün silindi','trash.on':'{date} silindi',
  'toast.deleted':'Klip silindi','toast.deletedMany':'{count} klip silindi','toast.deletedBody':'“{name}” çöp kutusunda.','toast.deletedManyBody':'Çöp kutusundan geri alabilirsin.','toast.undo':'Geri al',
  'toast.restored':'Geri alındı','toast.saved':'Klip kaydedildi','toast.error':'Olmadı','toast.dismiss':'Kapat',
  'soon.title':'Bu ekran yolda','soon.body':'{screen} yeni arayüze sonraki aşamada gelecek. O zamana kadar eski arayüzde.',
  'player.back':'Kliplere dön','player.edit':'Düzenle','player.share':'Paylaş','player.play':'Oynat','player.pause':'Duraklat','player.back5':'5 saniye geri','player.forward5':'5 saniye ileri',
  'player.mute':'Sesi kapat','player.unmute':'Sesi aç','player.volume':'Ses düzeyi','player.speed':'Oynatma hızı {speed}','player.fullscreen':'Tam ekran','player.position':'Konum',
  'player.nav':'Önceki ve sonraki klip','player.prev':'Önceki klip','player.next':'Sonraki klip','player.tracks':'{count} ses izi','player.format':'{resolution}, {fps} FPS',
  'player.today':'bugün {time}','player.yesterday':'dün {time}','player.audioLoading':'Ayrı ses izleri hazırlanıyor…','player.undo':'Geri al','player.redo':'Yinele','player.missing':'Klip bulunamadı',
  'editor.in':'Başı burası','editor.out':'Sonu burası','editor.seconds':'{seconds} saniye','editor.start':'Kesim başlangıcı','editor.end':'Kesim bitişi','editor.timeline':'Zaman çizelgesi',
  'editor.sounds':'Sesler','editor.off':'Kapalı','editor.level':'{name} ses düzeyi','editor.remember':'Yeni kliplerde hep böyle olsun','editor.noClip':'Düzenlenecek klip yok','editor.noClipBody':'Bir klip aldığında burada kesip paylaşabilirsin.',
  'share.title':'Paylaş','share.close':'Paylaş panelini kapat','share.kind':'Paylaşma biçimi','share.discord':'Discord','share.discordHint':'Küçük dosya, hızlı gider','share.discord50':'Discord, daha net','share.discord50Hint':'Daha yüksek sınır gerekir',
  'share.discord500':'Discord, en net','share.discord500Hint':'En yüksek sınır gerekir','share.file':'Dosya olarak kaydet','share.fileHint':'Özgün kalite, küçültülmez',
  'share.note':'Seçtiğin {seconds} saniye yeni dosya olur. Özgün klip olduğu gibi kalır.','share.prepare':'Hazırla ve kopyala','share.save':'Kaydet','share.working':'Hazırlanıyor…',
  'share.ready':'Discord için hazır','share.saved':'Kaydedildi','share.copied':'Panoya kopyalandı','share.paste':'Discord’a geç, {keys} ile yapıştır. Dosya {size}, sınırın altında.','share.savedBody':'“{name}” kütüphanende. Dosya {size}.',
  'share.copyAgain':'Yeniden kopyala','share.copy':'Panoya kopyala','share.folder':'Klasörde göster',
  'time.now':'az önce'
 },
 en:{
  'app.name':'Ember',
  'nav.main':'Main menu','nav.clips':'Clips','nav.editor':'Editor','nav.settings':'Settings','nav.games':'Games','nav.trash':'Trash',
  'nav.gamesEmpty':'Your games appear here as you take clips.',
  'window.minimize':'Minimise','window.maximize':'Maximise','window.close':'Close',
  'rec.title.desktop':'Desktop','rec.recording':'Recording','rec.waiting':'Switches to your game when it opens','rec.starting':'Starting…',
  'rec.stopped':'Recording is off','rec.stoppedHint':'Once started, the last {time} is kept','rec.problem':'No picture','rec.held':'Last {time}',
  'rec.heldLabel':'Keeping the last {time}','rec.clip':'Take clip','rec.start':'Start recording','rec.stop':'Stop recording','rec.retry':'Try again',
  'rec.saving':'Preparing clip…','rec.recovering':'Recovering recording',
  'stop.title':'Stop recording?','stop.body':'Stopping discards the last {time}. You can take a clip first.','stop.clipFirst':'Take clip first','stop.confirm':'Stop','common.cancel':'Cancel',
  'clips.all':'All clips','clips.favorites':'Favourites','clips.count':'{count} clips, {size}','clips.search':'Search clips','clips.onlyFavorites':'Favourites only',
  'clips.filter':'Filter','clips.density':'Card size','clips.noMatch':'No clips match','clips.noMatchHint':'Try another word or clear the filters.','clips.clearFilters':'Clear filters',
  'clips.loading':'Loading clips…',
  'day.today':'Today','day.yesterday':'Yesterday','day.week':'This week',
  'density.small':'Small','density.medium':'Medium','density.large':'Large',
  'sort.title':'Sort','sort.newest':'Newest first','sort.oldest':'Oldest first','filter.tags':'Tags','filter.noTags':'No tags yet','filter.allTags':'All tags',
  'card.new':'New','card.favorite':'Favourite','card.addFavorite':'Add to favourites','card.removeFavorite':'Remove from favourites','card.more':'More actions','card.select':'Select','card.label':'{name}, {duration}',
  'menu.watch':'Watch','menu.edit':'Edit','menu.share':'Prepare for Discord','menu.rename':'Rename','menu.tag':'Add tag','menu.folder':'Show in folder','menu.delete':'Delete','menu.soon':'Coming next',
  'select.count':'{count} clips selected','select.bar':'Selected clips','select.favorite':'Favourite','select.tag':'Tag','select.delete':'Delete','select.clear':'Clear selection',
  'rename.title':'Clip name','rename.save':'Save','tag.title':'Add tag','tag.placeholder':'Type a tag, press Enter','tag.add':'Add',
  'empty.title':'The last {time} is ready for you','empty.body':'When something good happens in a game, press {key}. The moment you just had becomes a clip here.','empty.stoppedTitle':'Recording is off','empty.stoppedBody':'Start recording, then press {key} when something good happens.','empty.try':'Try it now','empty.changeKey':'Change key',
  'trash.title':'Trash','trash.count':'{count} clips, {size}','trash.note':'Clips stay in the Windows Recycle Bin. You can bring them back until you empty it.',
  'trash.restoreAll':'Restore all','trash.open':'Open Recycle Bin','trash.restore':'Restore','trash.empty':'Trash is empty','trash.emptyHint':'Clips you delete show up here.','trash.deleted':'{game}, {when}','trash.today':'deleted today','trash.yesterday':'deleted yesterday','trash.on':'deleted {date}',
  'toast.deleted':'Clip deleted','toast.deletedMany':'{count} clips deleted','toast.deletedBody':'“{name}” is in the trash.','toast.deletedManyBody':'You can restore them from the trash.','toast.undo':'Undo',
  'toast.restored':'Restored','toast.saved':'Clip saved','toast.error':'That did not work','toast.dismiss':'Dismiss',
  'soon.title':'This screen is on its way','soon.body':'{screen} comes to the new interface in a later stage. Until then it is in the old one.',
  'player.back':'Back to clips','player.edit':'Edit','player.share':'Share','player.play':'Play','player.pause':'Pause','player.back5':'Back 5 seconds','player.forward5':'Forward 5 seconds',
  'player.mute':'Mute','player.unmute':'Unmute','player.volume':'Volume','player.speed':'Playback speed {speed}','player.fullscreen':'Full screen','player.position':'Position',
  'player.nav':'Previous and next clip','player.prev':'Previous clip','player.next':'Next clip','player.tracks':'{count} audio tracks','player.format':'{resolution}, {fps} FPS',
  'player.today':'today {time}','player.yesterday':'yesterday {time}','player.audioLoading':'Preparing separate audio tracks…','player.undo':'Undo','player.redo':'Redo','player.missing':'Clip not found',
  'editor.in':'Start here','editor.out':'End here','editor.seconds':'{seconds} seconds','editor.start':'Cut start','editor.end':'Cut end','editor.timeline':'Timeline',
  'editor.sounds':'Audio','editor.off':'Off','editor.level':'{name} level','editor.remember':'Use this for new clips too','editor.noClip':'No clip to edit','editor.noClipBody':'Once you take a clip, you can trim and share it here.',
  'share.title':'Share','share.close':'Close the share panel','share.kind':'How to share','share.discord':'Discord','share.discordHint':'Small file, sends fast','share.discord50':'Discord, sharper','share.discord50Hint':'Needs a higher upload limit',
  'share.discord500':'Discord, sharpest','share.discord500Hint':'Needs the highest upload limit','share.file':'Save as a file','share.fileHint':'Original quality, not shrunk',
  'share.note':'The {seconds} seconds you picked become a new file. The original clip stays as it is.','share.prepare':'Prepare and copy','share.save':'Save','share.working':'Preparing…',
  'share.ready':'Ready for Discord','share.saved':'Saved','share.copied':'Copied to the clipboard','share.paste':'Switch to Discord and paste with {keys}. The file is {size}, under the limit.','share.savedBody':'“{name}” is in your library. The file is {size}.',
  'share.copyAgain':'Copy again','share.copy':'Copy to clipboard','share.folder':'Show in folder',
  'time.now':'just now'
 }
};

let language='tr';
export function setLanguage(value){language=STRINGS[value]?value:'tr';if(typeof document!=='undefined')document.documentElement.lang=language;}
export function currentLanguage(){return language;}
export function t(key,values={}){
 const text=STRINGS[language][key]??STRINGS.tr[key]??key;
 return text.replace(/\{(\w+)\}/g,(match,name)=>name in values?String(values[name]):match);
}
export const KEYS=Object.freeze(Object.keys(STRINGS.tr));
export function keysOf(lang){return Object.keys(STRINGS[lang]||{});}
