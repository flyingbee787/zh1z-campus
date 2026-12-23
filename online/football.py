"""Authoritative football simulation. Coordinates match the WebGL pitch in src/geometry.py."""
import math
import struct
import time
from dataclasses import dataclass

CX, CZ = 46., 200.
WIDTH, LENGTH = 34., 52.5
R, FLOOR = .24, .29
BASE = FLOOR + R
POST, BAR = 3.66, 2.70
STEP = 1 / 30
# UID 0 is reserved. Each snapshot includes both scores and all three balls.
# x,y,z and velocities are signed centimetres, x/z relative to the centre spot.
HEADER = struct.Struct("<HHH")
STATE = struct.Struct("<BB6h")


@dataclass
class Ball:
    home: tuple
    x: float = 0
    y: float = BASE
    z: float = 0
    vx: float = 0
    vy: float = 0
    vz: float = 0
    wait: float = 0
    still: float = 0
    free: float = 0
    dribbling: bool = False
    epoch: int = 0
    last: str = ""

    def reset(self):
        self.x, self.z = self.home
        self.y = BASE
        self.vx = self.vy = self.vz = self.wait = self.still = self.free = 0
        self.last = ""
        self.dribbling = False
        self.epoch = (self.epoch + 1) % 256

    def pack(self):
        return STATE.pack(self.epoch, int(self.wait > 0), *(
            round(v * 100) for v in (self.x-CX, self.y, self.z-CZ, self.vx, self.vy, self.vz)))

    def stop(self, seconds):
        self.vx = self.vy = self.vz = 0
        self.wait = seconds

    def reflect(self, a, b, axis, radius):
        # Cylinder normal in x/z for posts and y/z for the crossbar.
        d = math.hypot(a, b)
        if d >= radius or d < 1e-8:
            return
        nx, nz = a/d, b/d
        v = getattr(self, axis)
        impulse = 1.72 * min(0, v*nx + self.vz*nz)
        setattr(self, axis, v - impulse*nx)
        self.vz -= impulse*nz
        self.z += (radius-d)*nz
        if axis == 'vx':
            self.x += (radius-d)*nx
        else:
            self.y += (radius-d)*nx

    def advance(self, dt):
        self.vy -= 15*dt
        self.y += self.vy*dt
        ground = self.y <= BASE
        if ground:
            self.y = BASE
            self.vy = -self.vy*.53 if self.vy < -1.1 else 0
        speed = math.hypot(self.vx, self.vz)
        if speed:
            # A short touch stays within reach for the following shot.
            friction = (9. if self.dribbling else 3.8) if ground else 0
            factor = max(0, 1 - dt*(.13 + friction/speed))
            self.vx *= factor
            self.vz *= factor
        self.x += self.vx*dt
        self.z += self.vz*dt
        end = abs(self.z-CZ)-LENGTH
        if end > -.5:
            dz = self.z - (CZ + math.copysign(LENGTH, self.z-CZ))
            if self.y < BAR+.12:
                for post in (CX-POST, CX+POST):
                    self.reflect(self.x-post, dz, 'vx', R+.085)
            if abs(self.x-CX) < POST+.1:
                self.reflect(self.y-BAR, dz, 'vy', R+.10)
        if abs(self.z-CZ) > LENGTH+R:
            if abs(self.x-CX) < POST-R and self.y < BAR-R:
                self.stop(2.4)
                return int(self.z > CZ)
            self.stop(1.35)
        elif abs(self.x-CX) > WIDTH+R:
            self.stop(1.35)


class Pitch:
    def __init__(self, clock=time.time):
        self.clock = clock
        self.reset()

    def reset(self):
        self.balls = [Ball(p) for p in [(CX, CZ), (18., 235.), (74., 165.)]]
        for ball in self.balls:
            ball.reset()
        self.scores = [0, 0]
        self.score_hour = int(self.clock() // 3600)
        self.events = []
        self.previous = None
        self.watchers = set()

    @staticmethod
    def nearby(p):
        if not p.pose:
            return False
        x, y, z = p.pose[:3]
        return (x/50-CX)**2 + (z/50-CZ)**2 < 100**2 and -2 <= y/50 <= 25

    def kick(self, p, args, now):
        if len(args) != 4 or not all(type(v) is int for v in args):
            return False
        index, yaw, power, loft = args
        if not (0 <= index < 3 and abs(yaw) <= 3142 and 0 <= power <= 100 and 0 <= loft <= 100):
            return False
        if not p.pose or now-p.kicked < .35 or p.pose[4] == 2:
            return False
        b = self.balls[index]
        x, y, z = (v/50 for v in p.pose[:3])
        if b.wait or b.free > .14 or not y-.25 <= b.y <= y+1.55 or math.hypot(x-b.x, z-b.z) > 2.15:
            return False
        p.kicked = now
        speed = 8 + .20*power
        b.vx, b.vz = -math.sin(yaw/1000)*speed, -math.cos(yaw/1000)*speed
        b.vy = .55 + power*.012 + loft*(.045+.00065*power)
        b.last, b.free, b.still = p.name, .25, 0
        b.dribbling = False
        return True

    def push(self, p, old, dt):
        # Only an actual stride may dribble. Spawns and warps must not move balls.
        if not old or not p.pose or p.pose[4] & 3 or not .015 <= dt <= .55:
            return
        x, y, z = (v/50 for v in p.pose[:3])
        if not 11 <= x <= 81 or not 146 <= z <= 254:
            return
        dx, dz = x-old[0]/50, z-old[2]/50
        length = math.hypot(dx, dz)
        if not .02 <= length <= min(4, 23*dt+.35):
            return
        nx, nz = dx/length, dz/length
        for b in self.balls:
            if b.wait or b.free or abs(b.y-y-.25) > .55:
                continue
            rx, rz = b.x-x, b.z-z
            ahead = rx*nx + rz*nz
            if not -length-.1 < ahead < .76 or abs(rx*nz-rz*nx) > .52:
                continue
            speed = min(19.5, length/dt + .78)
            if b.vx*nx + b.vz*nz >= speed:
                continue
            b.vx, b.vz = nx*speed, nz*speed
            if ahead < .42:
                b.x += nx*(.45-ahead)
                b.z += nz*(.45-ahead)
            b.free, b.last, b.still = .06, p.name, 0
            b.dribbling = True

    def block(self, b, bodies):
        # Sweep against nearby players, including a stationary keeper.
        speed = math.hypot(b.vx, b.vz)
        if b.free or speed < 1 or b.y > 3.6:
            return
        ux, uz = b.vx/speed, b.vz/speed
        first, normal = speed*STEP, None
        for p in bodies:
            x, y, z = p.pose[:3]
            dx, dz = x/50-b.x, z/50-b.z
            if abs(dx)>1.7 or abs(dz)>1.7 or not y/50-.15 < b.y < y/50+1.5:
                continue
            along = dx*ux + dz*uz
            across = dx*uz - dz*ux
            if along <= 0 or abs(across) >= .50:
                continue
            hit = along - math.sqrt(.25-across*across)
            if hit < first:
                first, normal = hit, ((dx-ux*hit)*2, (dz-uz*hit)*2)
        if normal:
            nx, nz = normal
            bounce = 1.6*(nx*b.vx+nz*b.vz)
            b.vx, b.vz = b.vx-nx*bounce, b.vz-nz*bounce
            b.free = .12

    def step(self, bodies=()):
        # UTC+8 and Unix time share the same hour boundaries. Check before
        # physics so a ball crossing the line on this tick earns the new point.
        hour = int(self.clock() // 3600)
        if hour > self.score_hour:
            print(f"football hourly reset north={self.scores[0]} south={self.scores[1]}", flush=True)
            self.score_hour = hour
            self.scores[:] = [0, 0]
            self.previous = None
        for i, b in enumerate(self.balls):
            if b.wait:
                b.wait -= STEP
                if b.wait <= 0:
                    b.reset()
                continue
            b.free = max(0, b.free-STEP)
            if not (b.vx or b.vy or b.vz) and b.y == BASE:
                if (b.x, b.z) != b.home:
                    b.still += STEP
                    if b.still > 35:
                        b.reset()
                continue
            b.still = 0
            self.block(b,bodies)
            # Substeps keep the fastest shot from tunnelling through a post.
            for _ in range(4):
                goal = b.advance(STEP/4)
                if b.wait:
                    if goal is not None and i == 0:
                        self.scores[goal] = (self.scores[goal]+1) % 65536
                    self.events.append((i, goal, b.last))
                    break

    def snapshot(self):
        return HEADER.pack(0, *self.scores) + b''.join(b.pack() for b in self.balls)

    def publish(self, players, emit, encode):
        audience = {ws for ws, p in players.items() if p.football and self.nearby(p)}
        for ws in self.watchers - audience:
            if ws in players:
                emit(encode("fieldExit"), [ws])
        if audience:
            packet = self.snapshot()
            targets = audience if self.previous != packet else audience - self.watchers
            if targets:
                emit(packet, targets)
            for event in self.events:
                emit(encode("ballEvent", *event), audience)
            self.previous = packet
        self.events.clear()
        self.watchers = audience
