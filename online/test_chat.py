"""Local WebSocket integration test. No traffic to the public room."""
import asyncio
import json
import os
import re
import tempfile
from pathlib import Path

os.environ["CAMPUS_ORIGINS"] = "http://localhost"
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
import server


async def receive(ws, op):
    while True:
        packet = await asyncio.wait_for(ws.recv(), 2)
        if isinstance(packet, str) and json.loads(packet)[0] == op:
            return json.loads(packet)


async def check():
    with tempfile.TemporaryDirectory() as directory:
        server.WORDS_PATH = Path(directory) / "words"
        server.reload_words()
        for text in ["示例禁词", "示。例_禁词", "ＴＥＳＴ phrase"]:
            assert server.blocked_chat(text)
        for text in ["高一六班四人", "珠海一中", "test"]:
            assert not server.blocked_chat(text)
        server.WORDS_PATH.write_text("# test\n测试词\n", encoding="utf-8")
        server.reload_words()
        assert server.blocked_chat("测 试词")
        server.WORDS_PATH.write_bytes(b"\xff")
        server.reload_words()
        assert server.blocked_chat("测试词")
        server.WORDS_PATH.unlink()
        server.reload_words()
    async with serve(server.handle, "127.0.0.1", 0) as relay:
        url = f"ws://127.0.0.1:{relay.sockets[0].getsockname()[1]}/campus/live"
        async with connect(url, proxy=None) as a, connect(url, proxy=None) as b:
            for i, ws in enumerate([a, b]):
                await ws.send(server.encode("join", f"tester{i}", i))
                await receive(ws, "self")
                await ws.send(server.encode("move", 0, 0, 0, 0, 0))
                await ws.send(server.encode("look", f"tester{i}", i))
                await receive(ws, "list")
            for scope, ws, other in [("near", a, b), ("all", b, a)]:
                await ws.send(server.encode("say", scope, "示_例。禁词"))
                reply = await receive(ws, "say")
                assert "未发送" in reply[-1] and "示例" not in reply[-1]
                await asyncio.sleep(2.02)
                await ws.send(server.encode("say", scope, "操场见！"))
                for target in (ws, other):
                    assert (await receive(target, "say"))[2:] == [scope, "操场见！"]
    print("PASS chat: near, all, private rejection, normal delivery, reload")


async def check_names():
    with tempfile.TemporaryDirectory() as directory:
        server.WORDS_PATH = Path(directory) / "words"
        server.reload_words()
        async with serve(server.handle, "127.0.0.1", 0) as relay:
            url = f"ws://127.0.0.1:{relay.sockets[0].getsockname()[1]}/campus/live"
            async with connect(url, proxy=None) as a, connect(url, proxy=None) as b:
                await a.send(server.encode("join", "校园路人", 3))
                await receive(a, "list")
                await b.send(server.encode("join", "示_例禁词", 6))
                for ws in (a, b):
                    rows = (await receive(ws, "list"))[1]
                    assert re.fullmatch(r"zh1z_\d{4}", rows[1][1]) and rows[1][2] == 6
                await b.send(server.encode("look", "TestPhrase", 5))
                for ws in (a, b):
                    rows = (await receive(ws, "list"))[1]
                    assert re.fullmatch(r"zh1z_\d{4}", rows[1][1]) and rows[1][2] == 5
                server.WORDS_PATH.write_text("路人\n示例禁词\n", encoding="utf-8")
                server.refresh_moderation()
                assert server.blocked_chat("校园路人")
                for ws in (a, b):
                    rows = (await receive(ws, "list"))[1]
                    assert re.fullmatch(r"zh1z_\d{4}", rows[0][1]) and rows[0][2] == 3
                    assert rows[0][1] != rows[1][1]
                await a.send(server.encode("look", "校友", 2))
                assert (await receive(b, "list"))[1][0][1:] == ["校友", 2]
    print("PASS nickname: join, rename, roster visibility, color, rule changes")


if __name__ == "__main__":
    asyncio.run(check())
    asyncio.run(check_names())
