import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { chargerComptesV4 } from "@/lib/accueil-v4";
import { chargerAjoutV4 } from "@/lib/ajout-v4";

// Client Supabase utilisé côté serveur (Server Components, Server Actions,
// Route Handlers). Lit/écrit la session via les cookies de la requête Next.js.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Appelé depuis un Server Component : sans effet, sans danger,
            // car le middleware se charge déjà de rafraîchir la session.
          }
        },
      },
    },
  );
}

/**
 * L'utilisateur connecté, vérifié par Supabase Auth (`getUser()`), demandé
 * une seule fois par affichage : la mise en page de l'app et la page qui en
 * ont besoin toutes les deux partagent la même réponse.
 */
export const utilisateurConnecte = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * Comptes et soldes de la V4, lus une seule fois par affichage : le menu de
 * gauche (mise en page) et l'accueil partagent la même réponse.
 */
export const comptesV4 = cache(async (today: string) => chargerComptesV4(await createClient(), today));

/**
 * Catégories et libellés rapides de la V4, lus une seule fois par affichage :
 * la feuille d'ajout (mise en page) et le détail d'une opération.
 */
export const donneesAjoutV4 = cache(async () => chargerAjoutV4(await createClient()));
