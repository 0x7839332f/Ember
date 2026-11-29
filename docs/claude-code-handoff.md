# Ember — Claude Code Devam Bağlamı

Bu belge yeni bir görev listesi değildir. Önce mevcut kodu ve kullanıcının sıradaki isteğini incele; tamamlanmış özellikleri yeniden geliştirme. Kullanıcıyla Türkçe ve sade konuş. Kapsamı genişletme, gereksiz onay isteme ve kullanıcının oyununu bölme.

## Ürün Ve Öncelikler

Ember, Windows x64 için kişisel oyun klibi / replay-buffer uygulaması. Public GitHub deposu `bynkrn/klip`. Arayüz Electron 44.10.1, Node.js ve HTML/CSS/JS; yakalama motoru C++17/libobs 33.0.1, D3D11 ve NVENC; Windows yardımcıları C#; FFmpeg medya paketleme/işleme için kullanılıyor. **Tauri değildir.** OBS GUI'si, OBS penceresi veya OBS tepsi simgesi açılmamalı. Paket gerekli libobs modüllerini ve oyun hook yardımcılarını kendi içinde taşır.

Öncelik kayıt kalitesi, sorunsuz oyun/Alt+Tab davranışı ve düşük gereksiz yük. Quake Live/OpenGL donuk kayıtları özellikle önemli. TF2 ve Minecraft açıkken gün boyu tepside çalışan Ember ile tüm masaüstünü/fareyi etkileyen takılmalar bildirildi. Kesin tetikleyici henüz kanıtlanmadı; tek kısa başarılı test uzun oturum sorununu çürütmez. HAGS, sürücü, oyun ayarları, monitör yenileme hızları veya kayıt kalitesi kullanıcı ayrıca istemeden değiştirilmemeli.

Kayıt modları: seçilen ekran, yalnız oyun, otomatik ekran + oyun. Yalnız oyun Alt+Tab sırasında masaüstüne geçmemeli. Otomatik mod oyun/masaüstü geçişlerini aynı videoda tutar. 4:3 oyun 16:9 çıktıya siyah çubuk bırakmadan esnetilebilmeli. Tampon süresi ayarlanabilir, üst sınır 5 dakika; kullanıcı genellikle 2–3 dakika kullanır. FPS standart değerler ve özel sayısal değer destekler. Kalite/bitrate ve RAM/disk tercihi kullanıcıya ait.

F8 veya atanmış tuş kabul edilir edilmez klip sesi çalar; dosyanın bitmesini beklemez. Otomatik kurtarma/güncelleme koruması manuel klip sesi çalmamalı. Bildirim sesi/seviyesi ayarlanabilir, ses klibe girmemeli. Medal sesi seçeneği mevcut; gereksiz yeniden değiştirme.

## Mevcut Deneyim

Koyu sunset/sarı-turuncu tema, Ember yazısı ve mevcut logo korunuyor. Pencere boyutu sekmelerde değişmemeli, yatay scroll olmamalı. Sol ikonlu gezinme, üstte tek satır kayıt kontrolleri, klip kart/liste geçişi. Kayıt ayarları Ayarlar içinde. Kullanıcı kapsamlı tasarımı daha önce onayladı; küçük düzeltmede düzeni yeniden tasarlama.

Klipler oyun klasörleriyle düzenlenir; izleme, tam ekran, editörde açma, Explorer'da gösterme, sağ tık ve çöp kutusu mevcut. Kartın normal tıklaması izlemeyi açar. Çoklu seçim yalnız kutucuklardan yapılır; ikinci/beyaz dış outline istenmiyor. Arama, favoriler, etiketler, görünen klip adı ve tarih/süre filtreleri mevcut; görünen ad değişimi dosya yolunu değiştirip harici projeleri bozmamalı. Çöp kutusunda thumbnail/izleme desteklenir. Türkçe/İngilizce metinler tutarlı olmalı.

Sesler yalnız dört uygulamayla sınırlanmıyor: kullanılabilir uygulama kaynakları bağımsız yakalanır. Sağlıklı düzenleme dosyaları uygulamalar ve mikrofon için ayrı stereo ses akışları taşır; Premiere'e sürükleyince ayrı izler görülebilmeli. Yinelenen birleşik ana iz eklenmez; yakalama eksikse ses kaybını önlemek için yedek davranış vardır. Uygulamada izlerken duyulan karışım asıl çok izli dosyayı değiştirmez. Dahili editörde ses aç/kapa, seviyeler, kalıcı ses düzenleri, dalgalar, kesme ve hızlı/yüksek hassasiyetli dışa aktarma mevcut. Yalnız ses değiştiğinde video gereksiz yeniden kodlanmamalı.

Kullanıcının ayrı bir video editörü var. Ember'daki “Yeni Projeye Aktar” gönderici akışı `kurgu-project-import` v1 JSON sözleşmesini kullanır. Ember doğrudan `.tuckproj` yazmaz. Editör EXE yolu ayarlanabilir; `--import-project <json>` argümanları shell birleştirilmeden geçirilir. Aynı requestId tekrarında idempotency, içerik değişiminde yeni kimlik, atomik istek dosyası ve yanındaki `.result.json` sonucu esastır. Süreç kapanması başarı sayılmaz; PROJECT_EXISTS ad değiştirme ister, seçimler korunur. Kopyalama varsayılan kapalı ve isteğe bağlı; proje adı düzenlenebilir. Editör medyayı yalnız havuza aktarır, timeline boş kalır. Alıcı başka çalışmada geliştirildiği için gerçek uçtan uca durumunu koddaki sözleşme ve güncel editör üzerinden doğrula.

## 0.8.11 İçin Yapılan Son Değişiklikler

İlk 0.8.10 yayını CI kontrolünde durdu ve dağıtılmadı. CI, Windows kısa (8.3) ve uzun yol farkından kaynaklanan kurtarma doğrulama hatasını ortaya çıkardı. 0.8.11, manifest ve tampon kökünü aynı gerçek yol biçimine çevirir; kök dışına çıkma, sembolik link, sahip kimliği ve kuyruk kapsamı denetimleri korunur. Steam keşfi testi de tam yol biçimine göre doğrulanır.

1. `src/obs.js`: beklenmedik `outputActive:false`, sıfır çıkış koduyla gelse bile hata olarak ayrılır. RAM sahibi süreç korunmadan kapatılmaz. İstenen normal durdurmalar hata tetiklemez. Sahip sürece özel terminate/deadline akışı vardır.
2. `src/engine-recovery.js`: başlangıç/uyku dönüşü toleranslı liveness; yaklaşık 8 saniye eski video veya sağlık verisi tek hata olarak kilitlenir. Koruma → eski sahibi kapatma → doğrulanmış klibi yayınlama → aynı ayarlarla tampon başlatma sırası kullanılır. Kaydetme/güncelleme/kapanış erteler; başarısız aşama yeniden denenebilir. Beş dakikada üç yeniden başlatma sınırı vardır.
3. `src/engine-checkpoint.js` ve `src/capture.js`: yalnız o motorun PID + oluşturulma kimliğine ait, sınırlar içinde, son gözlenen video sonunu kapsayan kurtarma kopyası kapatma izni verir. Doğrulama başarısızsa RAM sahibi zorla kapatılmaz.
4. `tools/native-capture/packet-ring.hpp` ve `replay-output.hpp`: RAM tercihi RAM olarak kalır; tamamlanan sıkıştırılmış GOP'lar mevcut arka plan işçisiyle bir kez diske aynalanır. Her iki saniyede bütün tampon yeniden yazılmaz, video yeniden kodlanmaz. Codec başlıkları motor sağlıklıyken önbelleğe alınır. Komut iş parçacığı kilitlense de sahibine bağlı atomik `.seal` dosyası işçiden son kuyruğu mühürlemesini isteyebilir. v2 kurtarma ayrı uygulama PCM verisini, adlarını ve zaman farklarını korur.
5. `src/engine-recovery-ui.js`, `main.js`, `i18n.js`, `tools/build-ui.js`: ilerleme/retry mevcut kontrollerle iki dilde gösterilir. Doğrulanmış yayın öncesi başarı bildirilmez. Eski süreçten gecikmiş temizlik yeni motoru kapatmamalı.
6. Daha önce yerelde uygulanmış oyun kataloğu/profilleri, ses yönlendirmesi önbelleği, birleştirilmiş pencere/sağlık istekleri ve sınırlı performans günlüğü de bu sürümün kaynak değişikliklerine dahildir. `src/game-catalog.js`, `game-profile-actions.js`, `game-profiles-ui.js`, `performance-journal.js`, `video-sources.js`, `tools/windows.cs`, `tools/native-capture/process-resources.hpp` ilgili dosyalardır.

Kurtarma kodlanmamış kareleri üretemez. Ani süreç/elektrik kaybında son tamamlanmamış parça kaybolabilir. Disk veya kurtarma işçisi başarısızsa doğrulanmamış RAM verisini atmak yerine bekleme/retry gerekir. “Bütün PC kasmasının kök nedeni çözüldü” iddiası yapılmamalı.

## Çalışma Ve Test

Önce `git status`, ilgili yönergeler ve mevcut dosyaları oku. Kullanıcının değişikliklerini silme/geri alma. Çalışan paketi koru, aktif tampon varken süreci öldürme. Gerçek uygulamaya dosya uygulamadan önce doğrulanmış yedek al. Ürün davranışını normal girişten doğrula; derleme sonucu tek başına yeterli değildir.

- UI kaynağı `src/ui-template.html` ve dönüşümler `tools/build-ui.js`; `src/index.html` üretilir. Sadece üretilmiş dosyayı değiştirip düzeltmeyi kaybetme.
- Yerelde `node_modules` bir bağlantı olabilir. Gereksiz `npm install`/kilit değişikliği yapma. Electron testlerinde gerekirse `ELECTRON_OVERRIDE_DIST_PATH` değişkenini `tools/build-deps/npm-lock/node_modules/electron/dist` tam yoluna ayarla.
- Genel kontrol: `node --test --test-concurrency=1 tests/*.test.js tools/native-capture/adapter.test.js`. Son sürüm öncesi 482 vaka: 480 geçti, 2 opt-in native hata testi varsayılan atlandı; bu iki test ayrıca çalıştırılıp geçti.
- Native temel kontroller: `tools/native-capture/test-packet-ring.ps1`, `test-audio-journal.ps1`, `test-source-health.ps1`; C++ derleme `build.ps1`.
- GPU'suz gerçek crash/ayrı PCM kontrolü: `build-recovery-test.ps1`, ardından `node --test tools/native-capture/durable-recovery.test.js`.
- Kaynak ekran açmadan sentetik native kayıt: `EMBER_NATIVE_REPLAY_TEST=1`, `EMBER_NATIVE_RUNTIME=<engine/obs tam yolu>` ile `replay-native.test.js` ve `periodic-recovery-native.test.js`. Bunlar gerçek kodlama, dosya çözme, düşük disk alanı ve kurtarma yayınını doğrular.
- İki arıza senaryosu için `build-recovery-test.ps1 -EngineFaults`, ardından `EMBER_ENGINE_RECOVERY_TEST=1` ile `tests/engine-recovery-native.test.js`. Ayrı test runtime'ı kullanılır; **production motoruna EMBER_CAPTURE_TEST_FAULTS tanımlama**.
- `node tests/update-startup-package-smoke.js <resources/app>` gerçek main/preload/renderer ile izole profil ve sahte yakalama başlangıç sonucu kullanır; kullanıcı ekranını kaydetmez.
- Son gerçek masaüstü kontrolünde görünmez tepsi uygulaması 1080p60 / 100 Mbps / 120 saniye RAM profiliyle ilerleyen paketler ve sıfır ek render-lag gösterdi. Bu yalnız kısa başlangıç gözlemidir.

Yerel makineye ait araştırma ve yedek bilgileri çalışma klasöründe ayrıca bulunabilir: `docs/performance-investigation.md`, `docs/capture-nvenc-audit-2026-11-29.json`, `docs/superpowers/plans/2026-11-29-safe-engine-recovery.md`. Bunlar tarihsel/yerel kanıtlardır; güncel donanımı varsayma ve kullanıcıya özel log/anahtar/ayar dosyalarını public depoya ekleme.

## Paketleme Ve Güncelleme

`package.json` ve `package-lock.json` sürümleri aynı olmalı. Public imzalı updater Ed25519 kullanır; private key kaynakta/ZIP'te bulunmamalı veya terminale basılmamalı. `src/update-config.json` genel anahtarını değiştirme. GitHub Secrets mevcut imzalama anahtarını sağlar.

`.github/workflows/release.yml`: main push yalnız derler/test eder. `vX.Y.Z` etiketi paket/NSIS Setup üretip kararlı GitHub Release yayımlar. `docs/releases/X.Y.Z.md` zorunludur. Gerekli varlıklar: `Ember-vX.Y.Z-win32-x64.zip`, `ember-update.json`, `ember-update.sig`; ayrıca Setup ve SHA256. Yalnız kaynak push güncelleme yayımlamaz.

`tools/package.ps1` varsayılan `dist/Ember-win32-x64` hedefi yerel kullanılan paketle aynı Windows yoluna denk gelebilir. Çalışan uygulamanın üstüne paketleme yapma; ayrı `-OutDirectory dist/<izole-hedef>` kullan veya CI'da üret. Windows'ta büyük/küçük harf farkı izolasyon sağlamaz.

Güncellemeler açılışta, açıkken 15 dakikada bir ve Ayarlar'dan elle denetlenir. GitHub hesabı arkadaş için gerekmez. Kullanıcı onayıyla kurulur; önce tampon ve dosya işlemleri korunur. Discord benzeri kompakt Ember güncelleme penceresi, ilerleme ve nihai açılış/tampon health ACK vardır. ACK gelmezse eski paket korunarak rollback yapılır. Ayrıntılar `docs/updater-integration.md` ve `docs/private-updates.md`.

Yayın sonrası eski istemciyle `node tests/verify-published-update.js <eski resources/app> <yeni sürüm> --download` kullan; sürüm algısı, Ed25519 imza, ZIP boyutu ve SHA256 doğrulamasını görmeden “uygulama içinden hazır” deme. Kullanıcının çalışan uygulamasına izinsiz güncelleme uygulamak bu doğrulamanın parçası değildir.

0.8.11'un gerçek yayın durumunu `git log`, `git status`, GitHub Release varlıkları ve Actions sonucundan yeniden doğrula; bu belgeyi tek başına yayın kanıtı kabul etme.

Yerelde kullanılan `dist/ember-win32-x64` daha önce 0.8.9 paketine uygulanmış yerel düzeltmeler içerebilir. Kaynak ağacının sürümü ile çalışan uygulamanın sürümünü ayrı doğrula. Yayın görevi mevcut kullanıcı tamponunu kesip bu paketin üstüne yeniden kurulum yapmayı gerektirmez; normal uygulama içi güncelleme akışı kullanılabilir.
