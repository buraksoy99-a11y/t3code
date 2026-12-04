# Kota halkası fork'u

Upstream: `pingdotgg/t3code`. Bu fork tek bir şey ekler: mesaj kutusunda model seçicinin sağında kota halkası.

## Nasıl güncel kalıyor

1. `.github/workflows/kota-sync.yml` her sabah upstream'in son release'ine bakar.
2. Yeni sürüm varsa `.fork/patch-commits` içindeki commit'leri o tag'in üstüne cherry-pick eder, imzasız arm64 macOS uygulamasını derler, `<tag>-kota` release'i olarak yayınlar. Uygulamada güncelleme kaynağı yok; upstream'den kendini güncelleyip halkayı silemez.
3. Laptop'ta `~/scripts/t3-kota-guncelle.sh` (LaunchAgent `com.burak.t3-kota-guncelle`, 10 dakikada bir) yeni release'i görür, T3 kapalıysa `/Applications/T3 Code (Beta).app`'i değiştirir; açıksa bir kez bildirim atar, kapandıktan sonra 10 dk içinde kurar.
4. Cherry-pick çakışırsa workflow fork'ta issue açar (GitHub e-postası gelir); eski sürüm çalışmaya devam eder.

## Çakışma çıkınca

`build/<tag>-<run>` dalında çakışmayı çöz, yeni commit'i `kota` dalına ekle, `.fork/patch-commits` listesini yeni SHA'larla güncelle, workflow'u `force: true` ile elle çalıştır.

## Elle derleme

```sh
cp .env.example .env
node scripts/update-release-package-versions.ts 0.1.13
env -u GITHUB_REPOSITORY vp run dist:desktop:dmg:arm64
```
