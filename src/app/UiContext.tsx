import { createContext, useContext, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';

/** Screen-only state that should not be saved: which overlay is open. */
export type Overlay = 'none' | 'panel' | 'scoreboard';

type Ui = { overlay: Overlay; setOverlay: Dispatch<SetStateAction<Overlay>> };

const Ctx = createContext<Ui>({ overlay: 'none', setOverlay: () => {} });

export function UiProvider({ children }: { children: ReactNode }) {
  const [overlay, setOverlay] = useState<Overlay>('none');
  const value = useMemo(() => ({ overlay, setOverlay }), [overlay]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useUi = () => useContext(Ctx);
