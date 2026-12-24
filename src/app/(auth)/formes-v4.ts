// Formes des écrans V4 sans menu (connexion, premier lancement, abonnement),
// posés dans le layout (auth) : 1,5 rem de marge en haut et en bas.

/** Toute la hauteur visible, sans plus : le milieu défile, le bas reste visible. */
export const ECRAN_PLEIN = "v4-texte flex h-[calc(100dvh-3rem)] max-h-[54rem] w-full max-w-md flex-col text-v4-encre";

/** Le bas en bas de l'écran sur téléphone, mais la page défile en entier s'il manque de place (clavier ouvert). */
export const ECRAN_LIBRE = "v4-texte flex min-h-[calc(100dvh-3rem)] w-full max-w-md flex-col text-v4-encre sm:min-h-0";

/** Le milieu d'un écran plein, qui défile seul. */
export const MILIEU_ECRAN = "-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 pb-4 [&>*]:shrink-0";

/** Champ des maquettes : l'étiquette à gauche, la saisie à droite, dans une case blanche. */
export const CHAMP_LIGNE =
  "squircle-sm flex h-14 items-center gap-3 bg-v4-carte px-4 outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-v4-accent";
export const ETIQUETTE_CHAMP = "v4-etiquette w-[92px] shrink-0 text-[10px] tracking-[0.12em] text-v4-discret";
// 16 px au moins : en dessous, l'iPhone zoome sur le champ.
export const SAISIE_LIGNE = "h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-v4-discret/70";
/** L'œil du champ mot de passe (components/ChampMotDePasse.tsx). */
export const OEIL = "text-v4-discret hover:text-v4-encre focus-visible:text-v4-encre";

// Le même que BOUTON_BAS (components/v4/Enregistrement.tsx), recopié : une
// constante d'un module « use client » n'arrive pas dans un composant serveur.
const BOUTON_BAS =
  "v4-appui squircle inline-flex h-[62px] w-full shrink-0 items-center justify-center gap-2 px-5 text-[17px] font-semibold disabled:opacity-40 ecran-bas:h-[52px]";
export const BOUTON_NOIR = `${BOUTON_BAS} bg-v4-inverse text-v4-sur-inverse`;
export const BOUTON_ACCENT = `${BOUTON_BAS} bg-v4-accent text-v4-sur-accent`;
/** Le lien discret sous le bouton du bas (« Je le ferai plus tard »). */
export const LIEN_BAS = "v4-appui flex min-h-11 items-center justify-center text-sm text-v4-discret";

export const ERREUR = "text-sm font-semibold text-v4-depense-petit";

export const rang = (n: number) => ({ "--rang": n }) as React.CSSProperties;
