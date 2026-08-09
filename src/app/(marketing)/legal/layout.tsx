// Envoltura común de los documentos legales. Van dentro de `(marketing)` para heredar cabecera y
// pie, y sobre todo para que sean **públicas**: App Store Connect pide la URL de la política de
// privacidad y el revisor la abre sin sesión. Una política detrás de un login es motivo de rechazo.
export default function LegalLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-12 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_li]:text-muted-foreground [&_p]:text-muted-foreground [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
      {children}
    </article>
  );
}
