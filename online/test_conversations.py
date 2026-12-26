"""Exercise privacy boundaries without a public connection or persistent storage."""
from types import SimpleNamespace
from conversations import Conversations

players, packets = {}, []
now = 5000
service = Conversations(players, lambda msg, users: packets.append((list(users), msg)),
                        lambda *a: a, lambda s: '屏蔽测试' in s)


def join(uid, name, ticket=''):
    sock = object()
    players[sock] = SimpleNamespace(uid=uid, name=name, chatted=0)
    act(sock, 'hello', ticket, 'yes')
    return sock, service.online[sock]


def act(w, *args):
    packets.clear()
    service.handle(w, list(args), now)


def depart(w):
    del players[w]
    service.disconnect(w, now)


def last(kind):
    return next((p for _, p in packets[::-1] if p[1] == kind), None)


def check_text(text, expected):
    got = []
    for users, p in packets:
        if text in str(p):
            assert p[1] == 'message'
            got.extend(users)
    assert set(got) == set(expected), (got, expected)


a, ka = join(1, '阿柠')
b, kb = join(2, '小树')
c, kc = join(3, '泡泡')
act(a, 'dm', kb)
req = next(iter(service.requests))
assert not service.rooms
act(c, 'answer', req, 'yes')
assert not service.rooms
act(a, 'send', req, '私聊前')
check_text('私聊前', [])
act(b, 'answer', req, 'yes')
rid = next(iter(service.rooms))
act(a, 'send', rid, '私聊正文')
check_text('私聊正文', [a,b])
act(c, 'send', rid, '冒名')
check_text('冒名', [])
act(a, 'send', rid, '超频')
check_text('超频', [])
now += 3
act(a, 'send', rid, '屏蔽测试')
check_text('屏蔽测试', [])
act(a, 'create', '小群', kb)
group = last('open')[2]
assert service.rooms[group].members == [ka]
req = next(iter(service.requests))
act(b, 'answer', req, 'yes')
act(b, 'code', group)
assert not service.rooms[group].code
act(a, 'code', group)
code = service.rooms[group].code
act(c, 'apply', code)
assert kc not in service.rooms[group].members
act(b, 'send', group, '群聊正文')
check_text('群聊正文', [a,b])
act(a, 'answer', next(iter(service.requests)), 'yes')
assert kc in service.rooms[group].members
act(c, 'block', kb, 'yes')
now += 3
act(b, 'send', group, '成员屏蔽')
check_text('成员屏蔽', [a,b])
act(c, 'allow', 'no')
act(a, 'dm', kc)
assert not service.requests
act(b, 'block', ka, 'yes')
assert rid not in service.rooms
act(a, 'dm', kb)
assert not service.requests
ticket = service.guests[ka].ticket
depart(a)
assert service.rooms[group].members[0] == kb
assert not service.rooms[group].code
d, kd = join(1, '阿柠')
assert kd != ka and kd not in service.rooms[group].members
a, restored = join(4, '重连', ticket)
assert restored == ka and service.guests[ka].ticket != ticket
now += 3
act(a, 'send', group, '重连后')
check_text('重连后', [a,c])
depart(a)
depart(b)
assert service.rooms[group].members[0] == kc
depart(c)
assert not service.rooms and not service.requests and d in service.online
act(d, 'apply', code)
assert not service.requests
now += 310
service.expire(now)
assert list(service.guests) == [kd]
print('PASS consent, private recipients, moderation, code approval, blocking, resume, UID reuse, ownership, last member offline')
