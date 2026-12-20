/** Admin pages that are light only. A redesigned page moves to (themed). */
export default function PlainAdminLayout({ children }: LayoutProps<"/admin">) {
  return <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">{children}</main>;
}
