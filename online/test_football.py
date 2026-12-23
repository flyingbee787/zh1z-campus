"""Deterministic local football rules. No sockets required."""
import unittest
from types import SimpleNamespace
from football import Pitch, BASE, CX, CZ, HEADER


def player(x=46,z=201.5):
    return SimpleNamespace(name='球员', pose=(round(x*50),15,round(z*50),0,0),
                           kicked=-1., football=True)


class FootballTests(unittest.TestCase):
    def setUp(self):
        self.field = Pitch()
        self.ball = self.field.balls[0]
        self.me = player()

    def run_steps(self, count):
        for _ in range(count):
            self.field.step()

    def test_goals(self):
        for direction in (0, 1):
            self.assertTrue(self.field.kick(self.me,[0,direction*3142,100,0],direction+1))
            self.run_steps(90)
            self.assertEqual(self.field.events[-1], (0, direction, '球员'))
            self.assertFalse(self.field.kick(self.me,[0,0,100,0],4))
            self.run_steps(90)
            self.assertEqual((self.ball.x,self.ball.y,self.ball.z),(CX,BASE,CZ))
        self.assertEqual(self.field.scores,[1,1])

    def test_practice(self):
        b=self.field.balls[1]
        b.x,b.z=46,149
        b.vz=-15
        self.run_steps(10)
        self.assertEqual(self.field.events,[(1,0,'')])
        self.assertEqual(self.field.scores,[0,0])
        self.run_steps(80)
        self.assertEqual((b.x,b.z),b.home)

    def test_bounds_and_idle(self):
        self.field.kick(self.me,[0,1571,100,0],1)
        self.run_steps(60)
        self.assertTrue(self.ball.wait)
        self.run_steps(40)
        self.assertEqual(self.ball.x,46)
        self.ball.x=43
        self.run_steps(1080)
        self.assertEqual(self.ball.x,46)

    def test_control(self):
        self.assertFalse(self.field.kick(player(9,200),[0,0,90,0],1))
        for args in [[-1,0,2,1],[3,0,0,0],[0,3143,100,0],[0,0,101,0],[True,0,20,50],[0,0,1.5,0],[0,0,100,101]]:
            self.assertFalse(self.field.kick(self.me,args,3))
        self.assertTrue(self.field.kick(self.me,[0,0,100,75],4))
        self.assertFalse(self.field.kick(self.me,[0,0,100,75],4.25))
        self.assertFalse(self.field.kick(player(),[0,0,100,75],4))
        self.run_steps(12)
        self.assertGreater(self.ball.y,2)
        falling = bounced = False
        for _ in range(60):
            self.field.step()
            falling |= self.ball.vy < 0
            bounced |= falling and self.ball.vy > 0
        self.assertTrue(bounced)

    def test_woodwork(self):
        b=self.ball
        b.x,b.z,b.vz=42.34,148.4,-28
        self.run_steps(2)
        self.assertGreater(b.vz,0)
        b.x,b.z,b.y,b.vz=46,251.7,2.70,28
        self.run_steps(2)
        self.assertLess(b.vz,0)
        self.assertFalse(self.field.events)

    def test_dribble(self):
        p=player(46,200.55)
        self.field.push(p,player(6,210).pose,.1)
        self.assertEqual(self.ball.vz,0)
        self.field.push(p,player(46,201).pose,.1)
        self.assertLess(self.ball.vz,-4)
        self.run_steps(9)
        self.assertLess(self.ball.z,199)

    def test_defender(self):
        self.ball.vz=-27
        self.field.step([player(46,199)])
        self.assertGreater(self.ball.vz,0)
        self.ball.y=2.2
        self.ball.free=0
        self.ball.vz=-27
        self.field.step([player(46,199)])
        self.assertLess(self.ball.vz,0)

    def test_interest(self):
        audience={1:self.me,2:player(-90,100),3:player()}
        audience[3].football=False
        frames=[]
        def send(data,targets):
            frames.append((data,set(targets)))
        self.field.publish(audience,send,str)
        self.assertEqual(len(frames[0][0]),48)
        self.assertEqual(frames[0][1],{1})
        self.field.publish(audience,send,str)
        self.assertEqual(len(frames),1)
        audience[2]=player()
        self.field.publish(audience,send,str)
        self.assertEqual(frames[-1][1],{2})

    def test_hour_rollover_publishes_once_even_at_rest(self):
        now = 16*3600 - .05  # 23:59:59.95 in Beijing
        field = Pitch(clock=lambda: now)
        field.scores[:] = [44, 31]
        field.balls[0].x = 37
        field.balls[1].z = 220
        audience = {1:self.me, 2:player(), 3:player(-90,100)}
        packets = []
        def tick():
            field.step()
            field.publish(audience, lambda data, users: packets.append((data, set(users))), str)
        tick()
        self.assertEqual(HEADER.unpack_from(packets[0][0]), (0,44,31))
        now += .05
        tick()
        self.assertEqual(HEADER.unpack_from(packets[1][0]), (0,0,0))
        self.assertEqual(packets[1][1], {1,2})
        self.assertEqual(packets[1][0][HEADER.size:], packets[0][0][HEADER.size:])
        tick()
        self.assertEqual(len(packets), 2)

    def test_goal_at_boundary_and_skipped_hour(self):
        now = 3599.98
        field = Pitch(clock=lambda: now)
        field.scores[:] = [3, 4]
        main, practice, other = field.balls
        main.z, main.vz, main.last = 147.30, -12, '球员'
        practice.vx = 5
        other.stop(1)
        now = 3600
        field.step()
        self.assertEqual(field.scores, [1,0])
        self.assertEqual(field.events, [(0,0,'球员')])
        self.assertGreater(practice.x, practice.home[0])
        self.assertTrue(0 < other.wait < 1)
        for now in (3600.1, 3599, 3601, 7199.99):
            field.step()
            self.assertEqual(field.scores, [1,0])
        now = 3*3600 + .1
        field.step()
        self.assertEqual(field.scores, [0,0])


if __name__=='__main__':
    unittest.main()
