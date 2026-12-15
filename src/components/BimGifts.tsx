import { createContext, useContext, useState, type ReactNode } from 'react';
import { Crown, Gift, Glasses, Ribbon } from 'lucide-react';
import { BimAccessoryContext, type BimAccessory } from './BimAccessoryContext';
import { BimMascot } from './InteractiveSliceVisuals';

const gifts = [
  { id: 'crown', name: 'Vương miện', icon: Crown, color: 'bg-amber-100 text-amber-800' },
  { id: 'glasses', name: 'Kính mát', icon: Glasses, color: 'bg-sky-100 text-sky-800' },
  { id: 'bow', name: 'Nơ hồng', icon: Ribbon, color: 'bg-pink-100 text-pink-800' },
] as const;

interface Wardrobe {
  equipped: BimAccessory | null;
  owned: BimAccessory[];
}

function isAccessory(value: unknown): value is BimAccessory {
  return gifts.some(gift => gift.id === value);
}

function readWardrobe(key: string): Wardrobe {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if (isAccessory(data?.equipped) && Array.isArray(data.owned)) {
      return { equipped: data.equipped, owned: data.owned.filter(isAccessory) };
    }
  } catch { /* Storage can be unavailable in private browsing. */ }
  return { equipped: null, owned: [] };
}

const EquipBimContext = createContext<((gift: BimAccessory) => void) | null>(null);

export function BimWardrobe({ profileId, children }: { profileId: number; children: ReactNode }) {
  const key = `behocvui:bim-gifts:${profileId}`;
  const [wardrobe, setWardrobe] = useState(() => readWardrobe(key));

  function equip(gift: BimAccessory) {
    const next = { equipped: gift, owned: Array.from(new Set([...wardrobe.owned, gift])) };
    setWardrobe(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { /* The gift stays equipped for this session. */ }
  }

  return (
    <EquipBimContext.Provider value={equip}>
      <BimAccessoryContext.Provider value={wardrobe.equipped}>{children}</BimAccessoryContext.Provider>
    </EquipBimContext.Provider>
  );
}

export function BimGiftChest() {
  const equip = useContext(EquipBimContext);
  const [chosen, setChosen] = useState<BimAccessory | null>(null);
  const giftName = gifts.find(gift => gift.id === chosen)?.name;

  return (
    <section aria-label="Rương quà của Bim" className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-4">
      <h3 className="flex justify-center items-center gap-2 font-black text-amber-950">
        <Gift size={20} aria-hidden="true" /> Rương quà của Bim
      </h3>
      <div className="my-3 text-left" aria-live="polite">
        <BimMascot mood={chosen ? 'clap' : 'wave'} size="md"
          line={chosen ? `Bim đeo ${giftName?.toLocaleLowerCase('vi')} rồi nè!` : 'Chọn một món quà cho Bim nhé!'} />
      </div>
      {!chosen && <div className="grid grid-cols-3 gap-2">
        {gifts.map(({ id, name, icon: Icon, color }) => (
          <button key={id} type="button" className={`btn-3d rounded-2xl py-3 px-1 flex flex-col items-center gap-1 font-bold text-sm ${color}`}
            onClick={() => { equip?.(id); setChosen(id); }}>
            <Icon size={28} aria-hidden="true" />{name}
          </button>
        ))}
      </div>}
    </section>
  );
}
