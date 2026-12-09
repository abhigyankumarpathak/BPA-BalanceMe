// Cheers from friends: the pop-up when one arrives, and the sheet for sending one
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { CHEERS, cheerText } from '../convex/options';
import { useCheerActions, useCheers } from './data';
import { Button, Chip, ErrorText, Sheet, T, Toast } from './ui';

// Shows new cheers once, a few seconds after the app opens or right when one comes in.
// Goes inside the PortalHost.
export function CheerHost() {
  const cheers = useCheers();
  const { markSeen } = useCheerActions();
  const [toast, setToast] = useState(null);
  const shown = useRef(new Set());
  const opened = useRef(Date.now());
  const fresh = (cheers || []).filter((c) => !c.seen && !shown.current.has(c.id));
  const ids = fresh.map((c) => c.id).join();

  useEffect(() => {
    if (!ids) return undefined;
    const wait = Math.max(300, opened.current + 3500 - Date.now());
    const id = setTimeout(() => {
      fresh.forEach((c) => shown.current.add(c.id));
      const [c] = fresh;
      setToast(fresh.length === 1 ? `${c.name} sent you a cheer: ${cheerText(c.message)}` : `${fresh.length} new cheers from your friends. They're on your Friends screen.`);
      markSeen(fresh.map((x) => x.id)).catch(() => {});
    }, wait);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  return <Toast message={toast} onDone={() => setToast(null)} />;
}

// Pick one of the six messages for a friend. onSent gets any new badges.
export function CheerSheet({ friend, onClose, onSent }) {
  const { send } = useCheerActions();
  const [message, setMessage] = useState(CHEERS[0].key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => setError(null), [friend]);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const { result, badges } = await send(friend.id, message);
      if (result === 'sent') onSent(badges);
      else if (result === 'already') setError(`You already cheered ${friend.name} today. Try again tomorrow.`);
      else setError(`You and ${friend.name} aren't friends anymore.`);
    } catch {
      setError("Couldn't send it. Check your connection and try again.");
    }
    setBusy(false);
  };
  return (
    <Sheet visible={!!friend} title={`Send ${friend?.name} a cheer`} onClose={onClose}>
      <View style={{ gap: 8 }}>
        {CHEERS.map((c) => (
          <Chip key={c.key} block label={c.text} selected={message === c.key} onPress={() => setMessage(c.key)} />
        ))}
      </View>
      {error && <ErrorText>{error}</ErrorText>}
      <Button title={busy ? 'Sending…' : 'Send'} disabled={busy} onPress={submit} />
      <T variant="small" style={{ textAlign: 'center' }}>One a day for each friend.</T>
    </Sheet>
  );
}
