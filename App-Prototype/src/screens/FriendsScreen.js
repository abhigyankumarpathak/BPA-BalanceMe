// Friends: your code, requests, and the people you've added. Opened from Profile.
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { cheerText, cleanCode, CODE_LENGTH, ROOM_STALE_MS } from '../../convex/options';
import { useTheme } from '../state';
import { FONTS } from '../themes';
import { Button, Card, Divider, ErrorNote, ErrorText, Field, focusRing, Header, HeaderButton, Icon, Loading, QuietRow, Row, Screen, SectionHeader, Sheet, T, TextButton, Toast } from '../ui';
import { useCheers, useCircleWeek, useFriendActions, useFriends } from '../data';
import { CheerSheet } from '../cheers';
import { dateKey, dayShort, todayKey } from '../dates';
import { roomName, useNow } from '../focus';

const PREVIEW = 5;
const FULL = 'You or your friend already has 50 friends, which is the most you can have.';

const day = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const spaced = (code) => `${code.slice(0, 3)} ${code.slice(3)}`;
const badgeLine = (badges) => (badges?.length ? `\nNew badge${badges.length > 1 ? 's' : ''}: ${badges.join(', ')}` : '');

function Initial({ name }) {
  const t = useTheme();
  return (
    <View aria-hidden style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.mint, borderWidth: 1.5, borderColor: t.pop }}>
      <Text style={{ fontFamily: FONTS.head, fontSize: 16, color: t.text }}>{name.charAt(0).toUpperCase()}</Text>
    </View>
  );
}

function CodeCard({ code, onCopied, onNew }) {
  const t = useTheme();
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(spaced(code));
      onCopied('Code copied.');
    } catch {
      onCopied("Couldn't copy it. You can read it out instead.");
    }
  };
  return (
    <Card>
      <T variant="h2" accessibilityRole="header">Your friend code</T>
      <View style={{ alignItems: 'center', paddingVertical: 14, borderRadius: 16, backgroundColor: t.mint, borderWidth: 1.5, borderColor: t.pop }}>
        <Text
          selectable
          aria-label={code ? `Your friend code: ${code.split('').join(' ')}` : 'Making your code'}
          style={{ fontFamily: FONTS.head, fontSize: 28, lineHeight: 36, letterSpacing: 3, color: t.text }}
        >
          {code ? spaced(code) : '··· ···'}
        </Text>
      </View>
      <T variant="muted">Share it with people you know in real life. Anyone with your code can send you a request, and you choose who to accept.</T>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button title="Copy code" icon="copy-outline" variant="secondary" small disabled={!code} onPress={copy} />
        <TextButton title="Get a new code" onPress={onNew} />
      </Row>
    </Card>
  );
}

// What to say after trying a code. Only the first two are good news.
const REPLIES = {
  sent: (n) => `Request sent to ${n}.`,
  accepted: (n) => `${n} already sent you a request. You're friends now.`,
  notFound: () => "We couldn't find that code. Check it and try again.",
  already: (n) => `You and ${n} are already friends.`,
  pending: (n) => `You already sent ${n} a request.`,
  own: () => "That's your own code.",
  blocked: (n) => `You blocked ${n}. Unblock them first to send a request.`,
  full: () => FULL,
  tooMany: () => 'Too many tries today. Try again tomorrow.',
};

function AddCard({ actions, onDone }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (busy) return;
    if (cleanCode(code).length !== CODE_LENGTH) {
      setError('Friend codes are 6 letters and numbers.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { result, name, badges } = await actions.sendRequest(code);
      const reply = REPLIES[result](name);
      if (result === 'sent' || result === 'accepted') {
        setCode('');
        onDone(reply + badgeLine(badges));
      } else setError(reply);
    } catch {
      setError("Couldn't send it. Check your connection and try again.");
    }
    setBusy(false);
  };
  return (
    <Card>
      <T variant="h2" accessibilityRole="header">Add a friend</T>
      <Field
        label="Friend code"
        placeholder="6 letters and numbers"
        value={code}
        onChangeText={(v) => {
          setCode(v.toUpperCase());
          setError(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={9}
        returnKeyType="send"
        onSubmitEditing={send}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button title={busy ? 'Sending...' : 'Send request'} disabled={busy || !code.trim()} onPress={send} />
    </Card>
  );
}

function RequestsCard({ incoming, outgoing, onAnswer, onCancel }) {
  return (
    <Card>
      <SectionHeader title={incoming.length ? `Requests (${incoming.length})` : 'Requests'} />
      {incoming.map((p) => (
        <View key={p.id} style={{ gap: 10 }}>
          <Row>
            <Initial name={p.name} />
            <T style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bold }}>{p.name}</Text> wants to be friends
            </T>
          </Row>
          <Row gap={8}>
            <Button title="Accept" small label={`Accept ${p.name}'s request`} onPress={() => onAnswer(p, 'accept')} />
            <Button title="Decline" variant="secondary" small label={`Decline ${p.name}'s request`} onPress={() => onAnswer(p, 'decline')} />
            <TextButton title="Block" label={`Block ${p.name}`} style={{ marginLeft: 'auto' }} onPress={() => onAnswer(p, 'block')} />
          </Row>
        </View>
      ))}
      {incoming.length > 0 && outgoing.length > 0 && <Divider />}
      {outgoing.map((p) => (
        <Row key={p.id}>
          <T variant="muted" style={{ flex: 1 }}>Waiting on {p.name}</T>
          <TextButton title="Cancel" label={`Cancel your request to ${p.name}`} onPress={() => onCancel(p)} />
        </Row>
      ))}
    </Card>
  );
}

function FriendsCard({ list, onOpen }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  const now = useNow(list.some((p) => p.room), 15000);
  const inRoom = (p) => p.room && now - p.room.lastSeen < ROOM_STALE_MS;
  const shown = all ? list : list.slice(0, PREVIEW);
  return (
    <Card>
      <SectionHeader title={list.length ? `Your friends (${list.length})` : 'Your friends'} />
      {!list.length && <T variant="muted">No friends here yet. Swap codes with someone you know to get started.</T>}
      {shown.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => onOpen(p)}
          accessibilityRole="button"
          aria-label={`${p.name}${p.level ? `, level ${p.level}` : ''}${inRoom(p) ? `, in ${roomName(p.room.name)}` : ''}`}
          style={({ focused, pressed }) => [{ minHeight: 48, borderRadius: 14, opacity: pressed ? 0.7 : 1 }, focusRing(t, focused)]}
        >
          <Row style={{ minHeight: 48 }}>
            <Initial name={p.name} />
            <T weight="semibold" numberOfLines={1} style={{ flex: 1 }}>{p.name}</T>
            {(inRoom(p) || p.level) && (
              <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: t.mint }}>
                <Text style={{ fontFamily: FONTS.semibold, fontSize: 13, color: t.text }}>{inRoom(p) ? `In ${roomName(p.room.name)}` : `Level ${p.level}`}</Text>
              </View>
            )}
            <Icon name="chevron-forward" size={18} color={t.muted} />
          </Row>
        </Pressable>
      ))}
      {list.length > PREVIEW && <TextButton title={all ? 'Show less' : 'See all'} expanded={all} onPress={() => setAll(!all)} />}
    </Card>
  );
}

// One shared number for the week. No rankings, and nobody's own number is ever shown.
function CircleCard() {
  const t = useTheme();
  const total = useCircleWeek();
  if (typeof total !== 'number') return null;
  const days = total === 1 ? 'day' : 'days';
  return (
    <Card>
      <T variant="label">This week together</T>
      <View accessible aria-label={`This week you and your friends showed up ${total} ${days}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Text style={{ fontFamily: FONTS.head, fontSize: 40, lineHeight: 48, color: t.text }}>{total}</Text>
        <View style={{ width: 3, height: 36, borderRadius: 2, backgroundColor: t.pop }} />
        <T style={{ flex: 1 }}>{days} you and your friends showed up</T>
      </View>
      <T variant="small">No rankings, just the total.</T>
    </Card>
  );
}

// The last cheers you got
function CheersCard() {
  const cheers = useCheers();
  const [all, setAll] = useState(false);
  if (!cheers?.length) return null;
  const when = (ms) => {
    const key = dateKey(new Date(ms));
    if (key === todayKey()) return 'Today';
    return Date.now() - ms < 6 * 86400000 ? dayShort(key) : day(ms);
  };
  return (
    <Card>
      <SectionHeader title="Cheers" />
      {(all ? cheers : cheers.slice(0, PREVIEW)).map((c) => (
        <Row key={c.id}>
          <T style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONTS.bold }}>{c.name}</Text> · {cheerText(c.message)}
          </T>
          <T variant="small">{when(c.at)}</T>
        </Row>
      ))}
      {cheers.length > PREVIEW && <TextButton title={all ? 'Show less' : 'See all'} expanded={all} onPress={() => setAll(!all)} />}
    </Card>
  );
}

// The questions asked before anything that can't simply be tapped back
const ASK = {
  newCode: () => ({ title: 'Get a new code?', text: 'Your old code will stop working. Friends you already have stay.', yes: 'Get new code', no: 'Keep this one' }),
  remove: (n) => ({ title: `Remove ${n}?`, text: 'You can add each other again later with a friend code.', yes: 'Remove', no: 'Keep' }),
  block: (n) => ({ title: `Block ${n}?`, text: "They can't be your friend, send you requests or see your rooms. We won't tell them.", yes: 'Block', no: 'Cancel' }),
};

export default function FriendsScreen({ onClose }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const friends = useFriends();
  const actions = useFriendActions();
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);
  // { kind: 'friend' | 'cheer' | 'newCode' | 'remove' | 'block' | 'blocked', person }
  const [sheet, setSheet] = useState(null);
  const close = () => setSheet(null);

  // The first visit makes the account's code
  const asked = useRef(false);
  useEffect(() => {
    if (!friends || friends.code || asked.current) return;
    asked.current = true;
    actions.makeCode().catch(() => {
      asked.current = false;
      setError("Couldn't make your code. Check your connection and try again.");
    });
  }, [friends, actions]);

  const run = async (action, done) => {
    setError(null);
    close();
    try {
      const reply = await action();
      if (reply?.result === 'full') setError(FULL);
      else if (reply?.result === 'gone') setToast('That request was taken back.');
      else if (done) setToast(done + badgeLine(reply?.badges));
    } catch {
      setError("Couldn't save. Check your connection and try again.");
    }
  };

  const answer = (p, how) => {
    if (how === 'block') setSheet({ kind: 'block', person: p, request: true });
    else run(() => actions.respond(p.id, how), how === 'accept' ? `You and ${p.name} are friends now.` : 'Request declined.');
  };

  const confirm = () => {
    const { kind, person, request } = sheet;
    if (kind === 'newCode') run(actions.newCode, 'You have a new code.');
    if (kind === 'remove') run(() => actions.remove(person.id), `${person.name} was removed.`);
    if (kind === 'block') run(() => (request ? actions.respond(person.id, 'block') : actions.block(person.id)), `${person.name} is blocked.`);
  };

  const person = sheet?.person;
  const ask = ASK[sheet?.kind]?.(person?.name);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <Header title="Friends" left={<HeaderButton icon="chevron-back" label="Back" onPress={onClose} />} />
      <Screen style={{ paddingBottom: insets.bottom + 32 }}>
        {friends === undefined ? (
          <Loading heights={[230, 190, 200]} />
        ) : (
          <>
            {error && <ErrorNote>{error}</ErrorNote>}
            {(friends.incoming.length > 0 || friends.outgoing.length > 0) && (
              <RequestsCard
                incoming={friends.incoming}
                outgoing={friends.outgoing}
                onAnswer={answer}
                onCancel={(p) => run(() => actions.cancel(p.id), 'Request canceled.')}
              />
            )}
            <CircleCard />
            <FriendsCard list={friends.list} onOpen={(p) => setSheet({ kind: 'friend', person: p })} />
            <CheersCard />
            <CodeCard code={friends.code} onCopied={setToast} onNew={() => setSheet({ kind: 'newCode' })} />
            <AddCard actions={actions} onDone={setToast} />
            <QuietRow icon="lock-closed-outline">
              Friends see your first name, study rooms and cheers, and your level if you turn that on. Your moods, notes and screen time always stay private.
            </QuietRow>
            {friends.blocked.length > 0 && <TextButton title="Blocked people" onPress={() => setSheet({ kind: 'blocked' })} />}
          </>
        )}
      </Screen>

      <Sheet visible={sheet?.kind === 'friend'} title={person?.name} onClose={close}>
        {person?.since && <T variant="muted">Friends since {day(person.since)}</T>}
        <Button title="Send a cheer" icon="megaphone-outline" onPress={() => setSheet({ kind: 'cheer', person })} />
        <Button title="Remove friend" variant="secondary" onPress={() => setSheet({ kind: 'remove', person })} />
        <Button title="Block" variant="ghost" onPress={() => setSheet({ kind: 'block', person })} />
      </Sheet>

      <CheerSheet
        friend={sheet?.kind === 'cheer' ? person : null}
        onClose={close}
        onSent={(badges) => {
          close();
          setToast(`Cheer sent to ${person.name}.` + badgeLine(badges));
        }}
      />

      <Sheet visible={!!ask} title={ask?.title} onClose={close}>
        <T>{ask?.text}</T>
        <Button title={ask?.yes} onPress={confirm} />
        <Button title={ask?.no} variant="ghost" onPress={close} />
      </Sheet>

      <Sheet visible={sheet?.kind === 'blocked'} title="Blocked people" onClose={close}>
        {(friends?.blocked || []).map((p) => (
          <Row key={p.id}>
            <T style={{ flex: 1 }}>{p.name}</T>
            <TextButton title="Unblock" label={`Unblock ${p.name}`} onPress={() => run(() => actions.unblock(p.id), `${p.name} is unblocked.`)} />
          </Row>
        ))}
        <Button title="Close" variant="secondary" onPress={close} />
      </Sheet>

      <Toast message={toast} onDone={() => setToast(null)} />
    </View>
  );
}
