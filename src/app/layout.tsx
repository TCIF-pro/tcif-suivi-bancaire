import type { Metadata, Viewport } from "next";
import { Archivo, Bricolage_Grotesque, Figtree, Geist, Geist_Mono, IBM_Plex_Mono } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { nuancesAccent } from "@/lib/accent-colors";
import { voitInterfaceV4 } from "@/lib/auth/roles";
import { couleurV4, styleAccentV4, type CouleurV4Id } from "@/lib/accent-v4";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

// Trois rôles, trois polices (cf. globals.css) :
// - Bricolage Grotesque : les gros chiffres et les titres, c'est elle qui
//   porte le caractère de l'app ;
// - Figtree : tout le texte courant ;
// - IBM Plex Mono : tous les montants — chiffres de largeur fixe, donc
//   alignés d'une ligne à l'autre comme sur un relevé bancaire.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

// Polices de la V4 : Archivo condensé (chiffres), Geist (texte), Geist Mono
// (petites étiquettes). Sans préchargement, et branchées sur <html> pour les
// seuls comptes V4 : un navigateur ne télécharge une police que si un texte
// l'utilise, l'ancienne interface n'en charge donc aucune.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  preload: false,
});

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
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
    { media: "(prefers-color-scheme: light)", color: "#F4F6FA" },
    { media: "(prefers-color-scheme: dark)", color: "#10141C" },
  ],
};

// Le thème et la couleur d'accentuation sont stockés en base (user_settings),
// pas en cookie, pour se synchroniser entre appareils. Ce layout étant déjà
// rendu dynamiquement (vérification de session), on peut les lire et poser la
// classe `dark` + les variables --accent-* sur <html> avant l'envoi du HTML :
// pas de flash de mauvais thème/couleur au chargement.
async function getAppearance(): Promise<{
  theme: "light" | "dark";
  accent: { light: string; dark: string };
  /** Couleur V4, seulement pour les comptes qui voient la V4. */
  v4: CouleurV4Id | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // Page /login : aucune préférence rattachée à un compte, puisqu'il n'y a
    // pas encore de compte. On sert le thème sombre plutôt que le clair —
    // c'est celui d'un compte neuf (valeur par défaut posée par la migration
    // 0019), la première connexion s'enchaîne donc sans à-coup, et un écran
    // sombre est plus confortable de nuit sur téléphone.
    return { theme: "dark", accent: nuancesAccent("brass", null), v4: null };
  }

  // La teinte (couleur personnalisée, migration 0031) est lue À PART : si la
  // colonne manque, seule cette lecture échoue, et le thème comme la couleur
  // restent ceux de la personne au lieu de retomber sur les valeurs par défaut.
  const [{ data: settings }, { data: personnalisee }] = await Promise.all([
    supabase.from("user_settings").select("theme, accent_color").single(),
    supabase.from("user_settings").select("accent_teinte").maybeSingle(),
  ]);

  const theme = settings?.theme === "dark" ? "dark" : "light";
  return {
    theme,
    accent: nuancesAccent(settings?.accent_color, personnalisee?.accent_teinte),
    v4: voitInterfaceV4(user) ? couleurV4(settings?.accent_color, personnalisee?.accent_teinte) : null,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { theme, accent, v4 } = await getAppearance();

  return (
    <html
      lang="fr"
      // Nouvelle interface (V4) : ses couleurs et polices ne s'appliquent que
      // sous cet attribut. Sans le marqueur, l'attribut est absent et la page
      // reste identique à l'actuelle. En V4 le thème est Auto (globals.css) :
      // jamais de classe `dark`, le téléphone décide.
      data-interface={v4 ? "v4" : undefined}
      className={`${bricolage.variable} ${figtree.variable} ${plexMono.variable} ${v4 ? `${archivo.variable} ${geist.variable} ${geistMono.variable}` : ""} h-full antialiased ${theme === "dark" && !v4 ? "dark" : ""}`}
      style={
        {
          "--accent-light": accent.light,
          "--accent-dark": accent.dark,
          ...(v4 ? styleAccentV4(v4) : {}),
        } as React.CSSProperties
      }
    >
      <body className="flex min-h-full flex-col font-sans">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
