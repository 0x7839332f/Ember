<div align="center">

<img src="docs/assets/ember-icon.svg" width="96" height="96" alt="Ember logosu">

# Ember

**Windows için hafif bir replay buffer ve klip kütüphanesi.**<br>
Bir tuşa bas, oyunun son dakikalarını sakla; uygulamadan çıkmadan kes, etiketle ve paylaş.

[![Son sürüm](https://img.shields.io/github/v/release/0x7839332f/ember?label=s%C3%BCr%C3%BCm&color=ff873d)](https://github.com/0x7839332f/ember/releases/latest)
[![Lisans: GPL v3](https://img.shields.io/badge/lisans-GPL--3.0--or--later-ffb32e)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011%20x64-2b2730)
![Kodlayıcı](https://img.shields.io/badge/kodlay%C4%B1c%C4%B1-NVIDIA%20NVENC-76b900)

[İndir](https://github.com/0x7839332f/ember/releases/latest) · [Özellikler](#özellikler) · [Derleme](#kaynaktan-derleme) · [Lisans](#lisans) · [English](README.md)

<img src="docs/assets/screenshot-library.png" alt="Ember klip kütüphanesi" width="900">

</div>

## Neden Ember

Ember arka planda pencere açmadan bir [libobs](https://github.com/obsproject/obs-studio) motoru çalıştırır ve ekranının ya da oyununun son dakikalarını RAM'de veya diskte tutar. Güzel bir an yakaladığında **F8**'e basman yeter: son 30 saniye ile 5 dakika arası MP4 olarak kaydedilir. OBS penceresi, profil kurulumu, hesap ya da veri toplama yoktur.

## Özellikler

**Kayıt**
- **RAM veya disk** üzerinde 30 sn – 5 dk tampon, **NVIDIA NVENC** ile (CQP veya 5–250 Mbps CBR).
- **Ekran + Oyun** modu masaüstü ile tam ekran oyun arasında kendiliğinden geçer; oyun kancası tutmazsa Windows yakalamasına düşer.
- **Her uygulama için ayrı ses izi** (oyun, Discord, tarayıcı, mikrofon…); sesli sohbeti sonradan kapatabilirsin.
- Çökmeye dayanıklı: disk oturumları birkaç saniyede bir kaydedilir; elektrik kesintisi veya Windows yeniden başlatmasından sonra kurtarılabilir.

**Kütüphane**
- Klipler **oyun klasörlerine** ayrılır; arama, favoriler, etiket, tarih ve süre filtreleri.
- **Üzerine gelince önizleme**: kartlar sessizce oynar, fareyle ileri geri sarılır.
- Toplam boyutu gösteren seçim modu, **Ctrl+A**, toplu etiketleme, Geri Dönüşüm Kutusu ile silme ve geri yükleme.
- Durum çubuğunda depolama özeti, disk azalınca uyarı ve eski, favori olmayan klipleri isteğe bağlı temizleme.

**Düzenleme ve paylaşım**
- Hız ayarı (0,25×–2×) ve kare kare ilerlemeli izleyici.
- Gerçek karelerden filmstrip, iz başına ses düzeyi ve dalga formu olan kesim editörü.
- **Hızlı** (anahtar kare kopyası) veya **hassas** (kareye kadar NVENC) dışa aktarma; 10, 50 veya 500 MB'a sığan **Discord** ayarları.
- Seçili klipleri kendi video editöründe yeni proje olarak açma.

**Uygulama**
- Türkçe ve İngilizce arayüz, tepside çalışma, Windows ile başlatma.
- GitHub Releases üzerinden imzalı ve doğrulanan otomatik güncellemeler; hesap veya token gerekmez.

## Gereksinimler

| | |
|---|---|
| İşletim sistemi | Windows 10 veya Windows 11, x64 (Ember'ın kendi seslerini kayıttan ayırmak için Windows 11 veya Windows 10 build 20348+) |
| Ekran kartı | NVENC destekli NVIDIA ekran kartı ve güncel sürücü |
| Disk | Uygulama için ~700 MB, artı klipler için yer |

AMD ve Intel kodlayıcıları henüz desteklenmiyor.

## Kurulum

1. [Son sürümden](https://github.com/0x7839332f/ember/releases/latest) **`Ember-x.y.z-Setup.exe`** dosyasını indir.
2. Çalıştır. Kurulum yalnız senin kullanıcın için yapılır, yönetici izni istemez.
3. Kurulum dosyası henüz kod imzalı olmadığı için Windows SmartScreen uyarabilir: **Ek bilgi → Yine de çalıştır** seç. Uygulama güncellemeleri ayrıca kriptografik imzayla doğrulanır.

Ayarlar `%APPDATA%\Ember`, klipler varsayılan olarak `Videolar\Ember` altında tutulur. Kaldırma işlemi uygulamayı siler; kliplerine ve ayarlarına dokunmaz.

## Kullanım

| İşlem | Varsayılan |
|---|---|
| Klip kaydet | **F8** (arka planda da çalışır) |
| Ayarları aç | **Ctrl + ,** |
| Görünen tüm klipleri seç | **Ctrl + A** |
| İzleyicide bir kare ilerle | **,** / **.** |
| Klavye kısayolları | **?** |

Pencereyi kapatmak Ember'ı tepsiye indirir; tamamen çıkmak için tepsi simgesinden **Çıkış**'ı kullan. Tamponun güvenle kapanması için doğru yol budur.

## Kaynaktan derleme

Ember bir Electron uygulaması (`src/`) ve yerel bir kayıt hizmetinden (`tools/native-capture/`) oluşur.

```powershell
npm install
node tools/build-ui.js      # arayüz şablonundan src/index.html üretir
npm start                   # geliştirme kopyasını açar
npm test                    # birim ve davranış testleri
```

- Yerel motor: [tools/native-capture/README.md](tools/native-capture/README.md) (Visual Studio C++ Build Tools ve Windows SDK gerekir).
- Kurulum dosyası: `tools/build-installer.ps1` kurulumu oluşturur (`tools/installer`, Windows’un kendi LZMS sıkıştırmasıyla C#).
- Kayıt hattı, kurtarma ve güncellemeler hakkında ayrıntılar: [docs/technical-notes.tr.md](docs/technical-notes.tr.md).

## Gizlilik

Ember, güncelleme denetimi için GitHub Releases'e bağlanmak dışında tamamen çevrimdışı çalışır. Veri toplamaz, klip yüklemez, hesap istemez. Tanılama kayıtları yalnız bilgisayarında, `%APPDATA%\Ember\diagnostics` altında kalır.

## Lisans

Telif hakkı © 2026 0x7839332f.

Ember özgür yazılımdır: **GNU Genel Kamu Lisansı'nın 3. sürümü veya (tercihine göre) daha sonraki bir sürümü** koşullarıyla yeniden dağıtabilir ve değiştirebilirsin. Ayrıntılar [LICENSE](LICENSE) dosyasında.

Ember, [OBS Studio'nun libobs kitaplığını](https://github.com/obsproject/obs-studio) (GPL-2.0-or-later) ve FFmpeg'i içerdiği için GPL ile yayımlanır. Ember bağımsız bir projedir; OBS Project, NVIDIA veya herhangi bir oyun yayıncısıyla bağlantılı değildir ve onlar tarafından onaylanmamıştır. Tüm üçüncü taraf bileşenler ve lisansları [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) dosyasında listelenir.
