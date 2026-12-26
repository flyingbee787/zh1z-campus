"""Ephemeral, consent-based conversations. Never send text to the roster or chat archive."""
import secrets
import unicodedata
from dataclasses import dataclass, field

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def clean(value, limit):
    return "".join(c for c in value if not unicodedata.category(c).startswith("C")).strip()[:limit]


@dataclass
class Guest:
    name: str
    ws: object
    ticket: str
    allow: bool
    until: float = 0
    blocked: set = field(default_factory=set)
    cooldown: dict = field(default_factory=dict)
    sent: list = field(default_factory=list)


@dataclass
class Room:
    title: str  # empty for direct conversations
    members: list
    code: str = ""


@dataclass
class Request:
    sender: str
    target: str
    room: str  # empty for a DM request
    apply: bool
    until: float


class Conversations:
    def __init__(self, players, emit, encode, blocked):
        self.players, self.emit, self.encode, self.filtered = players, emit, encode, blocked
        self.guests, self.online, self.rooms, self.requests = {}, {}, {}, {}

    def send(self, who, *data):
        guest = self.guests.get(who)
        if guest and guest.ws in self.online:
            self.emit(self.encode("private", *data), [guest.ws])

    def directory(self):
        # Public handles never double as resume credentials or reusable room UIDs.
        mapping = {self.players[w].uid: key for w, key in self.online.items()}
        self.emit(self.encode("private", "peers", mapping), list(self.online))

    def snapshot(self, who):
        guest = self.guests[who]
        rooms, requests = [], []
        for rid, r in self.rooms.items():
            if who in r.members:
                members = [[k, self.guests[k].name, self.guests[k].ws is not None] for k in r.members]
                rooms.append(dict(id=rid, title=r.title, members=members,
                                  code=r.code if who == r.members[0] else ""))
        for token, q in self.requests.items():
            if who == q.target:
                requests.append(dict(id=token, sender=q.sender, name=self.guests[q.sender].name,
                                     title=self.rooms[q.room].title if q.room else "", apply=q.apply))
        self.send(who, "state", rooms, requests, guest.allow, list(guest.blocked))

    def update(self, keys):
        for k in set(keys):
            if k in self.guests and self.guests[k].ws is not None:
                self.snapshot(k)

    def cancel(self, predicate):
        changed = set()
        for key, q in list(self.requests.items()):
            if predicate(q):
                del self.requests[key]
                changed.add(q.target)
        return changed

    def close(self, rid):
        r = self.rooms.pop(rid)
        changed = self.cancel(lambda q: q.room == rid)
        for k in r.members:
            self.send(k, "closed", rid)
        self.update(changed | set(r.members))

    def leave(self, rid, who):
        r = self.rooms[rid]
        if not r.title or not any(self.guests[k].ws for k in r.members if k != who):
            return self.close(rid)
        r.members.remove(who)
        if not self.guests[r.members[0]].ws:
            owner = next(k for k in r.members if self.guests[k].ws)
            r.members.remove(owner)
            r.members.insert(0, owner)
        self.send(who, "closed", rid)
        self.update([who, *r.members])

    def disconnect(self, ws, now):
        who = self.online.pop(ws, None)
        if not who:
            return
        g = self.guests[who]
        g.ws, g.until = None, now + 300
        changed = self.cancel(lambda q: who in (q.sender, q.target))
        for rid, r in list(self.rooms.items()):
            if who not in r.members:
                continue
            active = [k for k in r.members if self.guests[k].ws]
            if not active:
                self.close(rid)
                continue
            if r.title and r.members[0] == who:
                r.members.remove(active[0])
                r.members.insert(0, active[0])
                r.code = ""
            changed.update(active)
        self.directory()
        self.update(changed)

    def expire(self, now):
        self.update(self.cancel(lambda q: q.until <= now))
        for who, g in list(self.guests.items()):
            if g.ws is None and g.until <= now:
                for rid, r in list(self.rooms.items()):
                    if who in r.members:
                        self.leave(rid, who)
                del self.guests[who]
                for other in self.guests.values():
                    other.blocked.discard(who)
                    other.cooldown.pop(who, None)

    def rename(self, ws):
        who = self.online.get(ws)
        if who:
            self.guests[who].name = self.players[ws].name
            keys = {k for r in self.rooms.values() if who in r.members for k in r.members}
            self.update(keys | {q.target for q in self.requests.values() if q.sender == who})

    def incompatible(self, a, b):
        return b in self.guests[a].blocked or a in self.guests[b].blocked

    def groups(self, who):
        return sum(1 for r in self.rooms.values() if r.title and who in r.members)

    def direct(self, who, peer):
        return next((k for k, r in self.rooms.items()
                     if not r.title and who in r.members and peer in r.members), None)

    def invite(self, who, peer, rid, apply, now):
        g, target = self.guests[who], self.guests.get(peer)
        if not target or not target.ws or who == peer:
            return "对方不在线"
        if not target.allow or self.incompatible(who, peer):
            return "对方暂不接受邀请"
        if rid:
            room = self.rooms[rid]
            if (who if apply else peer) in room.members:
                return "已经在群里了"
            if len(room.members) >= 12:
                return "小群已满"
        if any(q.sender == who and q.target == peer and q.room == rid for q in self.requests.values()):
            return "已发送，请等待对方回应"
        if g.cooldown.get(peer, 0) > now:
            return "请稍后再邀请这位同学"
        g.sent = [t for t in g.sent if t > now - 60]
        if len(g.sent) >= 16 or sum(q.target == peer for q in self.requests.values()) >= 16:
            return "邀请太多，请稍后再试"
        g.sent.append(now)
        g.cooldown[peer] = now + 10
        self.requests[secrets.token_hex(10)] = Request(who, peer, rid, apply, now+120)
        self.snapshot(peer)
        return ""

    def handle(self, ws, args, now):
        if not args or not all(isinstance(v, str) for v in args):
            return
        op, *args = args
        if op == "hello" and len(args) == 2 and ws not in self.online:
            ticket, allow = args
            who = next((k for k, g in self.guests.items()
                        if not g.ws and g.until > now and ticket == g.ticket), None)
            secret = secrets.token_urlsafe(24)
            if who:
                g = self.guests[who]
                g.ws, g.ticket = ws, secret
            else:
                who = secrets.token_hex(8)
                self.guests[who] = Guest(self.players[ws].name, ws, secret, allow == "yes")
            self.online[ws] = who
            self.send(who, "ready", who, secret)
            self.directory()
            self.rename(ws)
            self.snapshot(who)
            return
        who = self.online.get(ws)
        if not who:
            return
        g = self.guests[who]
        def note(text):
            self.send(who, "note", text)
        if op == "allow" and len(args) == 1:
            g.allow = args[0] == "yes"
            if not g.allow:
                self.cancel(lambda q: q.target == who)
            return self.snapshot(who)
        if op == "block" and len(args) == 2:
            peer, flag = args
            if peer not in self.guests or who == peer:
                return
            if flag == "yes":
                g.blocked.add(peer)
                changed = self.cancel(lambda q: {q.target, q.sender} == {who, peer})
                rid = self.direct(who, peer)
                if rid:
                    self.close(rid)
                self.update(changed)
            else:
                g.blocked.discard(peer)
            return self.snapshot(who)
        if op == "dm" and len(args) == 1:
            peer = args[0]
            rid = self.direct(who, peer)
            if rid:
                return self.send(who, "open", rid)
            return note(self.invite(who, peer, "", False, now) or "私聊邀请已发出，等待同意")
        if op == "apply" and len(args) == 1:
            code = args[0].strip().upper()
            for rid, r in self.rooms.items():
                if code and code == r.code:
                    return note(self.invite(who, r.members[0], rid, True, now) or "申请已发送给群主")
            return note("邀请码无效或已失效")
        if op == "answer" and len(args) == 2:
            token, decision = args
            q = self.requests.get(token)
            if not q or q.target != who:
                return note("邀请已失效")
            del self.requests[token]
            self.snapshot(who)
            if decision != "yes" or now >= q.until or self.incompatible(who, q.sender):
                self.guests[q.sender].cooldown[who] = now + 90
                return
            if q.room:
                rid = q.room
                room = self.rooms[rid]
                owner, joiner = (who, q.sender) if q.apply else (q.sender, who)
                if room.members[0] != owner or joiner in room.members:
                    return note("邀请已失效")
                if len(room.members) >= 12 or self.groups(joiner) >= 5:
                    self.send(joiner, "note", "小群已满或已加入 5 个小群")
                    return note("已达到人数或群数上限")
                room.members.append(joiner)
                changed = self.cancel(lambda a: a.room == rid and joiner in (a.target, a.sender))
            else:
                rid = secrets.token_hex(10)
                self.guests[q.sender].cooldown.pop(who, None)
                room = self.rooms[rid] = Room("", [who, q.sender])
                changed = self.cancel(lambda a: not a.room and {a.sender,a.target} == {who,q.sender})
            self.update(changed | set(room.members))
            self.send(who, "open", rid)
            self.send(q.sender, "joined", rid)
            return
        if op == "create" and 1 <= len(args) <= 12:
            title = clean(args[0], 12) or "校园小队"
            if self.filtered(title):
                return note("请换一个群名")
            if self.groups(who) >= 5:
                return note("最多加入 5 个小群")
            rid = secrets.token_hex(10)
            self.rooms[rid] = Room(title, [who], self.new_code() if len(args) == 1 else "")
            self.snapshot(who)
            self.send(who, "open", rid, "info" if len(args) == 1 else "room")
            sent = sum(not self.invite(who, k, rid, False, now) for k in set(args[1:]))
            if args[1:]:
                note(f"已发出 {sent} 个邀请，等待同学加入")
            return
        if not args:
            return
        rid, *args = args
        r = self.rooms.get(rid)
        if not r or who not in r.members:
            return note("会话已结束")
        if op == "leave":
            if r.title and r.members[0] == who:
                self.cancel_owner(rid)
            return self.leave(rid, who)
        if op == "send" and len(args) == 1:
            p = self.players[ws]
            if now - p.chatted < 2:
                return note("发送太快，请稍等两秒")
            if not any(self.guests[k].ws for k in r.members if k != who):
                return note("对方或群友暂时不在线")
            msg = clean(args[0], 80)
            if not msg or self.filtered(msg):
                return note("消息为空或含屏蔽词，未发送")
            p.chatted = now
            for k in r.members:
                if not self.incompatible(who,k):
                    self.send(k, "message", rid, who, g.name, msg)
            return
        if not r.title or r.members[0] != who:
            return note("只有群主可以操作")
        if op == "close":
            return self.close(rid)
        if op == "invite" and 1 <= len(args) <= 11:
            count = sum(not self.invite(who, k, rid, False, now) for k in set(args))
            return note(f"已发出 {count} 个邀请")
        if op == "kick" and len(args) == 1 and args[0] in r.members[1:]:
            return self.leave(rid, args[0])
        if op == "title" and len(args) == 1:
            title = clean(args[0], 12)
            if not title or self.filtered(title):
                return note("请换一个群名")
            r.title = title
            return self.update(r.members)
        if op == "code":
            r.code = self.new_code()
            return self.snapshot(who)
        if op == "revoke":
            r.code = ""
            self.cancel(lambda q: q.room == rid and q.apply)
            return self.snapshot(who)

    def new_code(self):
        codes = {x.code for x in self.rooms.values()}
        while True:
            code = "".join(secrets.choice(ALPHABET) for _ in range(6))
            if code not in codes:
                return code

    def cancel_owner(self, rid):
        self.rooms[rid].code = ""
        self.update(self.cancel(lambda q: q.room == rid))
