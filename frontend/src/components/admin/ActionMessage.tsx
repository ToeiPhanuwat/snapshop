import type { ActionState } from "@/app/admin/actions";

/** @param themed for a dark or light surface; without it the colours are for a white card */
export function ActionMessage({ state, themed = false }: { state: ActionState; themed?: boolean }) {
  if (!state) {
    return null;
  }
  const white = state.ok ? "text-emerald-700" : "text-rose-700";
  const both = state.ok ? "text-emerald-400 light:text-emerald-700" : "text-rose-400 light:text-rose-700";
  return (
    <div className={`text-xs ${themed ? both : white}`} role="status">
      <p>{state.message}</p>
      {state.errors?.length ? (
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {state.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
