import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

// Image d'aperçu affichée quand on partage le lien de l'app (WhatsApp,
// Messages, Slack...). Placée à la racine de `app/`, elle vaut pour toutes les
// pages : Next ajoute lui-même les balises `og:image` dans le <head>.
//
// Générée une fois, au build. Elle ne montre AUCUNE donnée réelle : n'importe
// qui ayant le lien la voit, les montants sont fictifs.
//
// Doit rester accessible sans être connecté, sinon WhatsApp tomberait sur la
// page de connexion : voir la liste des exceptions dans src/proxy.ts.

export const alt =
  "TCIF - une carte de compte avec 372 jours de trésorerie devant toi, sur fond crème";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Couleurs de la V4, en Clair (mêmes valeurs que globals.css).
const FOND = "#f6f4ef";
const ENCRE = "#141414";
const DISCRET = "#6a6862";
const CARTE = "#ffffff";
const SUR_NOIR = "#f6f4ef";
const DISCRET_SUR_NOIR = "#a5a39b";
const ENTREE = "#1f6e40";

// Les polices sont dans le dépôt (src/assets/polices, licence libre OFL) :
// le générateur d'images a besoin des fichiers eux-mêmes, et les télécharger
// au build ferait dépendre chaque déploiement de Google Fonts. Archivo
// condensé (chiffres et marque) et Geist (texte), comme l'app.
async function police(fichier: string) {
  return readFile(path.join(process.cwd(), "src/assets/polices", fichier));
}

// Le générateur d'images élargit l'espace après certaines lettres de Geist
// (« avant  ton ») : chaque mot est posé à part, l'écart donné par `columnGap`.
function Mots({ texte, taille }: { texte: string; taille: number }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: Math.round(taille * 0.22) }}>
      {texte.split(" ").map((mot, i) => (
        <span key={i}>{mot}</span>
      ))}
    </div>
  );
}

export default async function ImageApercu() {
  const [chiffres, titre, texte] = await Promise.all([
    police("Archivo-CondensedBlack.ttf"),
    police("Geist-SemiBold.ttf"),
    police("Geist-Medium.ttf"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 80px",
          background: FOND,
          fontFamily: "Geist",
          color: ENCRE,
        }}
      >
        {/* Gauche : la marque et la promesse. */}
        <div style={{ display: "flex", flexDirection: "column", width: 580 }}>
          <div style={{ display: "flex", fontFamily: "Archivo", fontSize: 72, lineHeight: 0.85 }}>TCIF</div>
          <div
            style={{
              display: "flex",
              marginTop: 36,
              fontSize: 64,
              fontWeight: 600,
              lineHeight: 1.04,
              letterSpacing: -2.5,
            }}
          >
            <Mots texte="Vois où tu en es, avant ton banquier." taille={64} />
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 28, color: DISCRET }}>
            <Mots texte="Comptes, abonnements et factures au même endroit." taille={28} />
          </div>
        </div>

        {/* Droite : une carte de compte fictive, comme sur l'accueil de l'app. */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 430,
            padding: 16,
            borderRadius: 40,
            background: CARTE,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", padding: "18px 20px 26px" }}>
            <div style={{ display: "flex", fontSize: 24, color: DISCRET }}>
              <Mots texte="Solde disponible · Perso" taille={24} />
            </div>
            {/* Le « € » en petit et en gris, comme les montants de l'app. */}
            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 10, fontFamily: "Archivo", fontSize: 84, lineHeight: 1 }}>
              <span>{"2\u00a0480,00"}</span>
              <span style={{ fontSize: 40, color: DISCRET }}>€</span>
            </div>
            {/* Le générateur d'images ignore les espaces entre deux éléments :
                l'écart est donné par `gap`. */}
            <div style={{ display: "flex", gap: 12, marginTop: 12, fontSize: 24, color: DISCRET }}>
              <span style={{ fontFamily: "Archivo", color: ENTREE }}>+ 1 395,35 €</span>
              <Mots texte="ce mois-ci" taille={24} />
            </div>
          </div>
          {/* Les jours restants, sur la carte noire de l'accueil. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              padding: "22px 24px 26px",
              borderRadius: 28,
              background: ENCRE,
              color: SUR_NOIR,
            }}
          >
            <div style={{ display: "flex", fontFamily: "Archivo", fontSize: 88, lineHeight: 1 }}>372 jours</div>
            <div style={{ display: "flex", marginTop: 6, fontSize: 24, color: DISCRET_SUR_NOIR }}>
              <Mots texte="de trésorerie devant toi" taille={24} />
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Archivo", data: chiffres, weight: 900, style: "normal" },
        { name: "Geist", data: titre, weight: 600, style: "normal" },
        { name: "Geist", data: texte, weight: 500, style: "normal" },
      ],
    },
  );
}
