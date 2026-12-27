"""Local room only. 30 clients by default, one outside the pitch area."""
import asyncio
import json
import math
import os
from pathlib import Path
import struct
import subprocess
import sys
import time
try:
    import psutil
except ImportError:
    psutil = None
from websockets.asyncio.client import connect

ORIGIN = "http://127.0.0.1:18784"
URL = "ws://127.0.0.1:18786/campus/live"


async def simulate(enabled, render=False):
    proc = subprocess.Popen([sys.executable, '-B', str(Path(__file__).with_name('server.py'))],
                            env=dict(os.environ, CAMPUS_ORIGINS=ORIGIN, CAMPUS_PORT="18786",
                                     CAMPUS_FOOTBALL=str(int(enabled))))
    sockets, readers, received, stamps, lag = [], [], [0, 0], {}, []
    n = 30
    moving = n if render else n - 1
    if '--capacity' in sys.argv:
        n, moving = (100, 100) if render else (256, 100)
    snapshots = [0]*n
    async def read(i, ws):
        async for msg in ws:
            if isinstance(msg, bytes):
                ball = msg[:2] == b'\0\0'
                received[int(ball)] += len(msg)
                if ball:
                    snapshots[i] += 1
                elif i == 9:
                    for uid, x, y, z, yaw, flags in struct.iter_unpack('<HhhhhB',msg):
                        if uid == 4 and yaw in stamps:
                            lag.append(time.perf_counter()-stamps.pop(yaw))

    try:
        await asyncio.sleep(.7)
        for i in range(n):
            ws = await connect(URL,origin=ORIGIN,compression=None,proxy=None)
            sockets.append(ws)
            readers.append(asyncio.create_task(read(i,ws)))
            await ws.send(json.dumps(['join','player_%03d'%i,i%8]))
            if enabled:
                await ws.send('["football"]')
            if i%3:
                await ws.send(json.dumps(['look','player_%03d'%i,i%8,7+i%3]))
            if i>=moving:
                await ws.send(json.dumps(['pose',0,15,-10000,0,0]))
        await asyncio.sleep(.5)
        print('ready',n,enabled,flush=True)
        ps=psutil.Process(proc.pid) if psutil else None
        cpu=sum(ps.cpu_times()[:2]) if ps else None
        begin=time.perf_counter()
        for t in range(520 if render else 100):
            for i,ws in enumerate(sockets[:moving]):
                x=46+(i%10-4.5)*(1+i//10*.28)+math.sin(i+t*.22)*1.55
                z=195-(i//10)*3.8+math.sin(t*.25+i*.5)
                if not render and i<3:
                    x,z=[(46,201.4),(18,236),(74,164)][i]
                if i==3:
                    stamps[t]=time.perf_counter()
                await ws.send(json.dumps(['pose',round(x*50),15,round(z*50),t if i==3 else int(2800*math.sin(i+t*.1)),0]))
                if not render and enabled and i<3 and t%9==1:
                    await ws.send(json.dumps(['kick',i,0 if i!=2 else 3141,100,0]))
            await asyncio.sleep(max(0,begin+(t+1)*.1-time.perf_counter()))
        elapsed=time.perf_counter()-begin
        print('CPU cores',round((sum(ps.cpu_times()[:2])-cpu)/elapsed,3) if ps else 'n/a','RSS MB',round(ps.memory_info().rss/1e6,2) if ps else 'n/a',
              'Mbps players/balls',*[round(x*8/elapsed/1e6,3) for x in received],
              'pose p95ms', round(sorted(lag)[int(len(lag)*.95)]*1000,1),'snapshots',snapshots[0],
              'connections',len(sockets),flush=True)
        assert not any(r.done() for r in readers)
        assert not any(snapshots[moving:])
        if enabled and not render:
            assert min(snapshots[:moving])>=45
    finally:
        await asyncio.gather(*(s.close() for s in sockets))
        await asyncio.gather(*readers,return_exceptions=True)
        proc.terminate()
        proc.wait()


if __name__ == '__main__':
    if 'render' in sys.argv:
        asyncio.run(simulate(True,True))
    else:
        for switch in (False,True):
            asyncio.run(simulate(switch))
