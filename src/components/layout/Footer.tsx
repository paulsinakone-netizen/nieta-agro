export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-3 mt-1 px-6">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
          {/* Colonne 1 : Branding */}
          <div>
            <h3 className="text-lg font-extrabold text-agro-green-dark">Nièta Agro</h3>
            <p className="mt-1 text-sm text-slate-500">
              Cultiver, Élever, Réussir
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Plateforme agricole & élevage au Mali
            </p>
          </div>

          {/* Colonne 2 : Navigation */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Navigation
            </h4>
            <ul className="mt-3 space-y-2">
              <li>
                <a
                  href="/"
                  className="text-sm text-slate-500 transition-colors hover:text-agro-green-dark"
                >
                  Marché
                </a>
              </li>
              <li>
                <a
                  href="/paiement?type=pro"
                  className="text-sm text-slate-500 transition-colors hover:text-agro-green-dark"
                >
                  Tarifs Pro
                </a>
              </li>
              <li>
                <a
                  href="mailto:contact.agrotechmali@gmail.com"
                  className="text-sm text-slate-500 transition-colors hover:text-agro-green-dark"
                >
                  Aide & Support
                </a>
              </li>
            </ul>
          </div>

          {/* Colonne 3 : Légal */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Légal
            </h4>
            <ul className="mt-3 space-y-2">
              <li>
                <a
                  href="/cgu"
                  className="text-sm text-slate-500 transition-colors hover:text-agro-green-dark"
                >
                  CGU
                </a>
              </li>
              <li>
                <a
                  href="/privacy"
                  className="text-sm text-slate-500 transition-colors hover:text-agro-green-dark"
                >
                  Politique de confidentialité
                </a>
              </li>
              <li>
                <a
                  href="mailto:contact.agrotechmali@gmail.com"
                  className="text-sm text-slate-500 transition-colors hover:text-agro-green-dark"
                >
                  Contact
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bas de footer : copyright */}
        <div className="mt-4 border-t border-slate-100 pt-2 text-center">
          <p className="text-xs text-slate-400">
            © 2026 Nièta Agro — Tous droits réservés.
          </p>
        </div>
      </div>
    </footer>
  );
}
