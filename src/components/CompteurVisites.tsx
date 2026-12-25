import Script from "next/script";

// Comptage des visites des pages publiques (accueil, inscription, pages
// légales) : Cloudflare Web Analytics, sans cookie.
export function CompteurVisites() {
  return (
    <Script
      defer
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon='{"token": "b64c121f0b0a407aa57a82819da02e34"}'
    />
  );
}
