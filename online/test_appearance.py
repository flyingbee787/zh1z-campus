"""Exercise character, outfit, and legacy appearance messages on a private room."""
import asyncio
import json
import os

os.environ["CAMPUS_ORIGINS"] = "http://localhost"
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
import server


async def read(ws):
    return json.loads(await asyncio.wait_for(ws.recv(), 3))


async def check():
    for color in range(8):
        for kit in (0, 8, 9):
            assert server.appearance("test", color, kit) == ("test", color, kit)
    for invalid in [(10,), (-1,), (8, 9), (True, 0), (4, 1), (2, False)]:
        try:
            server.appearance("test", *invalid)
        except ValueError:
            continue
        raise AssertionError(invalid)
    async with serve(server.handle, "127.0.0.1", 0) as relay:
        url = f"ws://127.0.0.1:{relay.sockets[0].getsockname()[1]}/campus/live"
        async with connect(url) as old, connect(url) as new:
            await old.send(server.encode("join", "older", 8))
            assert (await read(old))[3] == "uniform-v1"
            await read(old)
            await new.send(server.encode("join", "newer", 6))
            features = await read(new)
            assert features[4] == "outfit-v2" and "characters-v1" in features[5:]
            assert await read(old) == await read(new)
            for sender, look, colors, kits, characters in [
                (new, ("newer", 6, 9), (0, 6), {"1": 8, "2": 9}, {}),
                (old, ("older", 9), (0, 6), {"1": 9, "2": 9}, {}),
                (new, ("newer", 2, 9), (0, 2), {"1": 9, "2": 9}, {}),
                (new, ("newer", 2, 0), (0, 2), {"1": 9}, {}),
                (new, ("newer", 2, 0, "niulai"), (0, 2), {"1": 9}, {"2": "niulai"}),
                (old, ("older", 1), (1, 2), {}, {"2": "niulai"}),
                (new, ("newer", 4, 8), (1, 4), {"2": 8}, {"2": "niulai"}),
                (new, ("newer", 1, 8, "niulai"), (1, 1), {"2": 8}, {"2": "niulai"}),
                (new, ("newer", 4, 8, "frog"), (1, 4), {"2": 8}, {}),
            ]:
                await asyncio.sleep(.18)
                await sender.send(server.encode("look", *look))
                packet = await read(old)
                assert packet == await read(new)
                expected = ["list", [[1, "older", colors[0]], [2, "newer", colors[1]]], server.LIMIT]
                if kits or characters:
                    expected.append(kits)
                if characters:
                    expected.append(characters)
                assert packet == expected
            await asyncio.sleep(.18)
            await new.send(server.encode("look", "newer", 4, 8, "unregistered"))
            await asyncio.wait_for(new.wait_closed(), 3)
            assert new.close_code == 1008
    print("PASS: character switching and validation, 24 outfits, legacy clients")


if __name__ == "__main__":
    asyncio.run(check())
