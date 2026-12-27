import { describe, expect, it } from "vitest";
import { afficherBandeau, estInstallee, navigateurIntegre, systemeMobile } from "./installation";

const UA = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  android:
    "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
};

describe("systemeMobile", () => {
  it("iPhone (Safari et Chrome) : ios", () => {
    expect(systemeMobile(UA.iphone, 5)).toBe("ios");
    expect(systemeMobile(UA.iphoneChrome, 5)).toBe("ios");
  });
  it("iPad, qui se présente comme un Mac mais est tactile : ios", () => {
    expect(systemeMobile(UA.ipad, 5)).toBe("ios");
  });
  it("Android : android", () => {
    expect(systemeMobile(UA.android, 5)).toBe("android");
  });
  it("ordinateur (Mac, Windows) : rien", () => {
    expect(systemeMobile(UA.mac, 0)).toBeNull();
    expect(systemeMobile(UA.windows, 0)).toBeNull();
  });
});

describe("estInstallee", () => {
  it("lancée depuis l'écran d'accueil : oui", () => {
    expect(estInstallee({ modeStandalone: true })).toBe(true);
    expect(estInstallee({ modeStandalone: false, navigatorStandalone: true })).toBe(true);
  });
  it("dans le navigateur : non", () => {
    expect(estInstallee({ modeStandalone: false, navigatorStandalone: false })).toBe(false);
    expect(estInstallee({ modeStandalone: false })).toBe(false);
  });
});

describe("afficherBandeau", () => {
  const base = { systeme: "ios" as const, installee: false, ferme: false, chemin: "/dashboard" };

  it("téléphone, pas installée, pas fermé : oui", () => {
    expect(afficherBandeau(base)).toBe(true);
    expect(afficherBandeau({ ...base, systeme: "android" })).toBe(true);
    expect(afficherBandeau({ ...base, chemin: "/transactions/new" })).toBe(true);
  });
  it("ordinateur : jamais", () => {
    expect(afficherBandeau({ ...base, systeme: null })).toBe(false);
  });
  it("déjà installée : jamais", () => {
    expect(afficherBandeau({ ...base, installee: true })).toBe(false);
  });
  it("fermé une fois : plus jamais", () => {
    expect(afficherBandeau({ ...base, ferme: true })).toBe(false);
  });
  it("pages exclues : connexion, abonnement, légales, accueil public", () => {
    for (const chemin of [
      "/",
      "/login",
      "/inscription",
      "/abonnement",
      "/abonnement/retour",
      "/abonnement-impaye",
      "/conditions",
      "/confidentialite",
      "/mentions-legales",
      "/changer-mot-de-passe",
    ]) {
      expect(afficherBandeau({ ...base, chemin }), chemin).toBe(false);
    }
  });
});

// Noms de navigateur relevés dans ces apps (iPhone et Android).
const INTEGRES = {
  tiktokIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_40.2.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/fr Region/FR isDarkMode/0 WKWebView/1 RevealType/Dialog BytedanceWebview/d8a21c6",
  tiktokAndroid:
    "Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A.250105.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36 trill_400204 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/40.2.4 ByteLocale/fr ByteFullLocale/fr Region/FR",
  tiktokNomSeul: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 TikTok 40.2.0",
  instagramIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 380.0.0.30.97 (iPhone15,2; iOS 18_5; fr_FR; fr; scale=3.00; 1179x2556; 712345678)",
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A.250105.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36 Instagram 380.0.0.40.86 Android (35/15; 420dpi; 1080x2400; Google; Pixel 8; shiba; shiba; fr_FR; 712345678)",
  facebookIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/510.0.0.42.105;FBBV/712345678;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBID/phone;FBLC/fr_FR;FBOP/5;FBRV/0]",
  facebookAndroid:
    "Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A.250105.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/510.0.0.42.105;]",
  messenger:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerLiteForiOS;FBAV/500.0.0.40.110;FBBV/712345678;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBCR/;FBID/phone;FBLC/fr_FR;FBOP/0]",
  snapchatIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/13.50.0.40 (like Safari/8621.2.5.10.8, panda)",
  snapchatAndroid:
    "Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A.250105.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36 Snapchat/13.50.0.38 (Pixel 8; Android 15#12345678#35; gzip; )",
};

describe("navigateurIntegre", () => {
  it("TikTok, Instagram, Facebook (et Messenger), Snapchat, sur iPhone et Android : oui", () => {
    for (const [nom, ua] of Object.entries(INTEGRES)) expect(navigateurIntegre(ua), nom).toBe(true);
  });
  it("Safari, Chrome, Firefox, Samsung Internet, ordinateurs : non", () => {
    const autres = [
      ...Object.values(UA),
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/140.0 Mobile/15E148 Safari/605.1.15",
      "Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0",
      "",
    ];
    for (const ua of autres) expect(navigateurIntegre(ua), ua).toBe(false);
  });
});
