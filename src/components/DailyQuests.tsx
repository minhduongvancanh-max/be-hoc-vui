import { useEffect, useRef, useState } from 'react';
import { api, type DailyQuestState } from '../api';

interface DailyQuestsProps {
  profileId: number;
  totalStars: number;
  onWalletChange: (profileId: number, totalStars: number) => void;
}

export function DailyQuests({ profileId, totalStars, onWalletChange }: DailyQuestsProps) {
  const [state, setState] = useState<DailyQuestState | null>(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [buying, setBuying] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setState(null);
    setError('');
    api.dailyQuests(profileId, controller.signal).then(setState).catch(err => {
      if (!controller.signal.aborted) setError(err.message || 'Chưa tải được nhiệm vụ hôm nay.');
    });
    return () => controller.abort();
  }, [profileId, reloadKey]);

  async function buyFreeze() {
    if (!state || state.freezeOwned || totalStars < state.freezeCost || pending.current) return;
    pending.current = true;
    setBuying(true);
    setError('');
    try {
      const updated = await api.buyStreakFreeze(profileId);
      setState(updated);
      onWalletChange(profileId, updated.totalStars);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa đổi được lượt bảo vệ chuỗi.');
    } finally {
      pending.current = false;
      setBuying(false);
    }
  }

  return (
    <section className="mb-5 rounded-3xl border border-teal-200 bg-white p-4 text-slate-800 shadow-xs sm:p-6">
      <h2 className="text-xl font-black">Nhiệm vụ hôm nay</h2>
      {!state && !error && <p role="status">Đang tải nhiệm vụ…</p>}
      {state && (
        <>
          <ul className="my-3 grid gap-2 sm:grid-cols-3">
            {state.quests.map(quest => {
              const done = quest.progress >= quest.target;
              return (
                <li key={quest.id} className="rounded-xl bg-teal-50 p-3">
                  <p className="font-bold">{quest.title}</p>
                  <p className="text-sm text-teal-800">{done ? '✓ Đã hoàn thành' : `${quest.progress}/${quest.target}`}</p>
                </li>
              );
            })}
          </ul>
          <div className="rounded-xl bg-sky-50 p-3">
            <h3 className="font-extrabold">❄️ Đóng băng chuỗi</h3>
            <p className="my-1 text-sm">Một lượt tự bảo vệ chuỗi khi bé nghỉ một ngày.</p>
            {state.freezeOwned
              ? <p role="status" className="font-bold text-teal-800">Đã có 1 lượt bảo vệ</p>
              : <button type="button" onClick={buyFreeze} disabled={buying || totalStars < state.freezeCost}
                  className="mt-2 min-h-11 rounded-xl bg-sky-700 px-4 font-bold text-white disabled:bg-slate-500">
                  {buying ? 'Đang đổi…' : totalStars < state.freezeCost
                    ? `Còn thiếu ${state.freezeCost - totalStars} sao`
                    : `Đổi ${state.freezeCost} sao lấy 1 lượt`}
                </button>}
          </div>
        </>
      )}
      {error && <div role="alert" className="mt-2 text-sm text-rose-800">{error}
        <button type="button" onClick={() => setReloadKey(k => k + 1)} className="ml-2 min-h-11 font-bold underline">Tải lại</button>
      </div>}
    </section>
  );
}
