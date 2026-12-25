import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { nuancesAccent } from "@/lib/accent-colors";
import { cookies } from "next/headers";
import { couleurChoisieV4, styleAccentV4, type CouleurV4Id } from "@/lib/accent-v4";
import { classeThemeV4, COOKIE_CACHE_MONTANTS, themeDuCompte, type ThemeV4 } from "@/lib/reglages-v4";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

// Polices de la V4, sur toutes les pages : Archivo condensé (chiffres),
// Geist (texte), Geist Mono (petites étiquettes) ; voir globals.css.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Texte de l'aperçu affiché quand on partage le lien (WhatsApp, Messages...),
// avec l'image de opengraph-image.tsx. La description sert aussi aux moteurs
// de recherche.
const TITRE_PARTAGE = "TCIF - Suivi financier · Vois où tu en es, avant ton banquier.";
const DESCRIPTION =
  "Tes comptes, tes abonnements et tes factures au même endroit. Combien de jours tu tiens, en un coup d'œil. Essaie la démo, sans inscription.";

export const metadata: Metadata = {
  // Adresse de base des liens de l'aperçu (image comprise). En prod, le
  // domaine de l'app ; ailleurs (Preview, local), Next prend l'adresse du
  // déploiement.
  metadataBase:
    process.env.VERCEL_ENV === "production" ? new URL("https://app.tcif-pro.fr") : undefined,
  title: "TCIF - Suivi financier",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "TCIF",
    locale: "fr_FR",
    title: TITRE_PARTAGE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITRE_PARTAGE,
    description: DESCRIPTION,
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TCIF",
  },
};

export const viewport: Viewport = {
  themeColor: [
    // Le fond de la V4, en Clair et en Sombre (globals.css, --color-v4-fond).
    { media: "(prefers-color-scheme: light)", color: "#F6F4EF" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0B" },
  ],
};

// Le thème et la couleur sont stockés en base (user_settings), pas en
// cookie, pour se synchroniser entre appareils. Ce layout étant déjà rendu
// dynamiquement (vérification de session), on peut les lire et poser la
// classe du thème + les variables de couleur sur <html> avant l'envoi du
// HTML : pas de flash de mauvais thème/couleur au chargement.
async function getAppearance(): Promise<{
  /** Couleur d'avant la V4 (--accent-*), lue par les anciennes couleurs de globals.css. */
  accent: { light: string; dark: string };
  v4: CouleurV4Id;
  themeV4: ThemeV4;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Sans compte (accueil public, connexion, inscription, pages légales) :
  // aucune préférence, la V4 en Clair avec la couleur par défaut.
  if (!user) {
    return { accent: nuancesAccent("brass", null), v4: couleurChoisieV4(null, null, null), themeV4: "clair" };
  }

  // La teinte (couleur personnalisée, migration 0031) est lue À PART : si la
  // colonne manque, seule cette lecture échoue, et la couleur reste celle de
  // la personne au lieu de retomber sur la valeur par défaut. Thème et couleur
  // de la V4 (migration 0036) : lus à part aussi. Sans choix V4, le thème
  // d'avant la V4 est repris (sombre → Sombre).
  const [{ data: settings }, { data: personnalisee }, { data: reglagesV4 }] = await Promise.all([
    supabase.from("user_settings").select("theme, accent_color").single(),
    supabase.from("user_settings").select("accent_teinte").maybeSingle(),
    supabase.from("user_settings").select("theme_v4, couleur_v4").maybeSingle(),
  ]);

  return {
    accent: nuancesAccent(settings?.accent_color, personnalisee?.accent_teinte),
    v4: couleurChoisieV4(reglagesV4?.couleur_v4, settings?.accent_color, personnalisee?.accent_teinte),
    themeV4: themeDuCompte(reglagesV4?.theme_v4, settings?.theme),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { accent, v4, themeV4 } = await getAppearance();
  // « Cacher les montants » : réglage de l'appareil (cookie).
  const cacheMontants = (await cookies()).get(COOKIE_CACHE_MONTANTS)?.value === "1";

  return (
    <html
      lang="fr"
      // Interface V4, partout : ses couleurs et polices s'appliquent sous cet
      // attribut. Jamais de classe `dark` : le thème V4 (Clair, Sombre ou
      // Auto) a ses propres classes (globals.css).
      data-interface="v4"
      className={`${archivo.variable} ${geist.variable} ${geistMono.variable} ${classeThemeV4(themeV4)} ${cacheMontants ? "v4-cache-montants" : ""} h-full antialiased`}
      style={
        {
          "--accent-light": accent.light,
          "--accent-dark": accent.dark,
          ...styleAccentV4(v4),
        } as React.CSSProperties
      }
    >
      <body className="flex min-h-full flex-col">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
